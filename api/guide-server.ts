import type { IncomingMessage } from "node:http";
import https from "node:https";

const UPSTREAM = "https://guide-server.aki-game.net";
const ALLOWED_HEADERS = new Set(["content-type", "x-token", "x-language", "accept", "accept-language", "user-agent"]);
const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

type VercelRequest = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
};

type VercelResponse = {
  status: (code: number) => VercelResponse;
  setHeader: (name: string, value: string) => void;
  end: (body?: string | Buffer) => void;
  json: (body: unknown) => void;
};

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
    if (Buffer.isBuffer(req.body)) return Promise.resolve(req.body);
    if (typeof req.body === "string") return Promise.resolve(Buffer.from(req.body));
    return Promise.resolve(Buffer.from(JSON.stringify(req.body)));
  }
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function sendJson(res: VercelResponse, status: number, body: unknown): void {
  res.setHeader("Cache-Control", "no-store");
  res.status(status).json(body);
}

function getPath(req: VercelRequest): string {
  const url = new URL(req.url || "/", "http://localhost");
  let pathname = url.pathname.replace(/^\/api\/guide-server/, "");
  if (!pathname || pathname === "/") {
    const captured = url.searchParams.get("path");
    if (captured) pathname = `/${captured}`;
  }
  url.searchParams.delete("path");
  const qs = url.searchParams.toString();
  return `${pathname || "/"}${qs ? `?${qs}` : ""}`;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const method = (req.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "POST") {
    sendJson(res, 405, { error: "Method not allowed" });
    return;
  }

  const originHost = getOriginHost(req.headers.origin as string | undefined);
  const requestHost = req.headers.host;
  if (originHost && requestHost && originHost !== requestHost) {
    sendJson(res, 403, { error: "Origin not allowed" });
    return;
  }

  let target: URL;
  try {
    target = new URL(getPath(req), UPSTREAM);
  } catch {
    sendJson(res, 400, { error: "Invalid path" });
    return;
  }
  if (target.origin !== UPSTREAM) {
    sendJson(res, 400, { error: "Invalid upstream target" });
    return;
  }

  let body: Buffer;
  try {
    body = method === "POST" ? await readBody(req) : Buffer.alloc(0);
  } catch {
    sendJson(res, 400, { error: "Invalid request body" });
    return;
  }

  const headers: Record<string, string> = {
    origin: "https://wuwaguide.kurogames.com",
    referer: "https://wuwaguide.kurogames.com/",
  };
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    const lower = key.toLowerCase();
    if (!ALLOWED_HEADERS.has(lower)) continue;
    headers[lower] = Array.isArray(value) ? value.join(", ") : value;
  }
  if (body.length > 0) headers["content-length"] = String(body.length);

  try {
    const upstream = await new Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: Buffer }>((resolve, reject) => {
      const upstreamReq = https.request(
        {
          protocol: target.protocol,
          hostname: target.hostname,
          port: target.port || 443,
          method,
          path: `${target.pathname}${target.search}`,
          headers,
        },
        (upstreamRes) => {
          const chunks: Buffer[] = [];
          upstreamRes.on("data", (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
          upstreamRes.on("end", () => resolve({ status: upstreamRes.statusCode || 502, headers: upstreamRes.headers, body: Buffer.concat(chunks) }));
          upstreamRes.on("error", reject);
        },
      );
      upstreamReq.on("error", reject);
      upstreamReq.setTimeout(15000, () => upstreamReq.destroy(new Error("Upstream timeout")));
      if (body.length > 0) upstreamReq.write(body);
      upstreamReq.end();
    });

    res.setHeader("Cache-Control", "no-store");
    for (const [key, value] of Object.entries(upstream.headers)) {
      if (value === undefined) continue;
      const lower = key.toLowerCase();
      if (HOP_BY_HOP.has(lower) || lower === "set-cookie") continue;
      if (lower === "content-type") res.setHeader("Content-Type", Array.isArray(value) ? value[0] : value);
    }
    res.status(upstream.status).end(upstream.body);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upstream request failed";
    sendJson(res, 502, { error: message });
  }
}
