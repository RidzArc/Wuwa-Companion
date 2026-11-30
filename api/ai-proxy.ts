import type { IncomingMessage, ServerResponse } from "node:http";
import https from "node:https";

const RELAY_HOSTS = new Set(["api.z.ai"]);
const ALLOWED_PATH_PREFIXES = ["/api/paas/", "/api/coding/paas/"];
const ALLOWED_HEADERS = new Set(["content-type", "authorization", "accept"]);
const MAX_BODY_BYTES = 1024 * 1024;
const UPSTREAM_TIMEOUT_MS = 18000;

type VercelRequest = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
};

type VercelResponse = ServerResponse & {
  status?: (code: number) => VercelResponse;
  json?: (body: unknown) => void;
};

function sendJson(res: VercelResponse, status: number, body: unknown): void {
  res.setHeader("Cache-Control", "no-store");
  const payload = JSON.stringify(body);
  res.setHeader("Content-Type", "application/json");
  res.statusCode = status;
  res.end(payload);
}

function getOriginHost(origin: string | undefined): string | null {
  if (!origin) return null;
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

function readBody(req: VercelRequest): Promise<Buffer> {
  if (req.body !== undefined && req.body !== null) {
    const buffer = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(typeof req.body === "string" ? req.body : JSON.stringify(req.body));
    return buffer.length > MAX_BODY_BYTES ? Promise.reject(new Error("BODY_TOO_LARGE")) : Promise.resolve(buffer);
  }
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buf.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("BODY_TOO_LARGE"));
        return;
      }
      chunks.push(buf);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function resolveTarget(req: VercelRequest): URL | null {
  const url = new URL(req.url || "/", "http://localhost");
  const rawTarget = url.searchParams.get("target") || req.headers["x-ai-relay-target"];
  if (typeof rawTarget !== "string" || !rawTarget) return null;

  let target: URL;
  try {
    target = new URL(rawTarget);
  } catch {
    return null;
  }
  if (target.protocol !== "https:") return null;
  if (!RELAY_HOSTS.has(target.hostname.toLowerCase())) return null;
  if (target.username || target.password) return null;
  if (!ALLOWED_PATH_PREFIXES.some((prefix) => target.pathname.startsWith(prefix))) return null;
  return target;
}

function readHeaderValue(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value.join(", ");
  return typeof value === "string" ? value : undefined;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const method = (req.method || "GET").toUpperCase();
  if (method !== "POST") {
    sendJson(res, 405, { error: "Method not allowed" });
    return;
  }

  const originHost = getOriginHost(readHeaderValue(req.headers.origin));
  const requestHost = readHeaderValue(req.headers.host);
  const secFetchSite = readHeaderValue(req.headers["sec-fetch-site"]);
  if (
    (originHost && requestHost && originHost !== requestHost) ||
    (secFetchSite !== undefined && secFetchSite !== "same-origin")
  ) {
    sendJson(res, 403, { error: "Cross-origin request not allowed" });
    return;
  }

  const target = resolveTarget(req);
  if (!target) {
    sendJson(res, 400, { error: "Target is not allowed" });
    return;
  }

  let body: Buffer;
  try {
    body = await readBody(req);
  } catch {
    sendJson(res, 413, { error: "Request body too large" });
    return;
  }

  const headers: Record<string, string> = {};
  for (const key of ALLOWED_HEADERS) {
    const value = readHeaderValue(req.headers[key]);
    if (value !== undefined) headers[key] = value;
  }
  headers["content-length"] = String(body.length);

  res.setHeader("Cache-Control", "no-store");

  try {
    await new Promise<void>((resolve, reject) => {
      const upstreamReq = https.request(
        {
          protocol: target.protocol,
          hostname: target.hostname,
          port: target.port || 443,
          method: "POST",
          path: `${target.pathname}${target.search}`,
          headers,
        },
        (upstreamRes) => {
          res.statusCode = upstreamRes.statusCode || 502;
          const contentType = readHeaderValue(upstreamRes.headers["content-type"]);
          if (contentType) res.setHeader("Content-Type", contentType);
          upstreamRes.on("data", (chunk) => res.write(chunk));
          upstreamRes.on("end", () => {
            if (!res.writableEnded) res.end();
            resolve();
          });
          upstreamRes.on("error", reject);
        },
      );
      upstreamReq.on("error", reject);
      upstreamReq.setTimeout(UPSTREAM_TIMEOUT_MS, () => upstreamReq.destroy(new Error("Upstream timeout")));
      upstreamReq.write(body);
      upstreamReq.end();
    });
  } catch {
    if (!res.writableEnded) {
      if (res.headersSent || res.writableEnded) res.end();
      else sendJson(res, 502, { error: "Upstream request failed" });
    }
  }
}
