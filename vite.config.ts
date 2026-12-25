import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import https from "node:https";

const AI_PROXY_PATH = "/api/ai-proxy";

const proxyConfig = {
  "/api/kuro-sdk": {
    target: "https://sdkapi.kurogame-service.com",
    changeOrigin: true,
    rewrite: (p: string) => p.replace(/^\/api\/kuro-sdk/, "/sdkcom"),
    headers: {
      origin: "https://sdk-prod-cdn-aws.kurogame-service.com",
      referer: "https://sdk-prod-cdn-aws.kurogame-service.com/",
    },
  },
  "/api/guide-server": {
    target: "https://guide-server.aki-game.net",
    changeOrigin: true,
    rewrite: (p: string) => p.replace(/^\/api\/guide-server/, ""),
    headers: {
      origin: "https://wuwaguide.kurogames.com",
      referer: "https://wuwaguide.kurogames.com/",
    },
  },
};

const hopByHopHeaders = new Set([
  "connection",
  "host",
  "content-length",
  "transfer-encoding",
  "origin",
  "referer",
  "accept-encoding",
  "keep-alive",
  "proxy-connection",
  "upgrade",
]);

function isLoopbackHost(hostname: string): boolean {
  const normalized = hostname.replace(/^\[|\]$/g, "");
  return normalized === "localhost" || normalized === "127.0.0.1" || normalized === "::1";
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

/**
 * Same-origin relay for AI provider calls.
 *
 * Several OpenAI-compatible providers do not send CORS headers, which makes a
 * direct browser fetch impossible. The target URL is supplied by the client at
 * runtime (no provider is hardcoded here), so custom endpoints keep working.
 * Only https targets, or http loopback targets for local Ollama, are accepted.
 */
function aiProxyPlugin(): Plugin {
  const middleware = (req: IncomingMessage, res: ServerResponse, next: () => void): void => {
    // DEV/PREVIEW ONLY: local same-origin relay for CORS-blocked AI providers.
    // Do not deploy this as a public production relay; production uses direct browser calls.
    const requestUrl = new URL(req.url || "/", "http://localhost");

    if (!requestUrl.pathname.startsWith(AI_PROXY_PATH)) {
      next();
      return;
    }

    const origin = req.headers.origin;
    const secFetchSite = req.headers["sec-fetch-site"];
    if (typeof origin === "string") {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== req.headers.host) {
          sendJson(res, 403, { error: "Cross-origin request not allowed" });
          return;
        }
      } catch {
        sendJson(res, 403, { error: "Invalid origin" });
        return;
      }
    } else if (secFetchSite === "cross-site") {
      sendJson(res, 403, { error: "Cross-site request not allowed" });
      return;
    }

    if (requestUrl.pathname === `${AI_PROXY_PATH}/health`) {
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method !== "POST") {
      sendJson(res, 405, { error: "Method not allowed" });
      return;
    }

    const rawTarget = requestUrl.searchParams.get("target");
    if (!rawTarget) {
      sendJson(res, 400, { error: "Missing target URL" });
      return;
    }

    let target: URL;
    try {
      target = new URL(rawTarget);
    } catch {
      sendJson(res, 400, { error: "Invalid target URL" });
      return;
    }

    if (target.protocol !== "https:" && !(target.protocol === "http:" && isLoopbackHost(target.hostname))) {
      sendJson(res, 403, { error: "Target protocol or host is not allowed" });
      return;
    }

    const headers: Record<string, string | string[] | undefined> = {};
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined || hopByHopHeaders.has(key.toLowerCase())) continue;
      headers[key] = value;
    }

    const transport = target.protocol === "https:" ? https : http;
    const upstreamReq = transport.request(
      {
        hostname: target.hostname,
        port: target.port || undefined,
        method: "POST",
        path: `${target.pathname}${target.search}`,
        headers,
      },
      (upstreamRes) => {
        upstreamRes.on("error", () => {
          if (!res.writableEnded) res.end();
        });
        res.statusCode = upstreamRes.statusCode || 502;
        for (const [key, value] of Object.entries(upstreamRes.headers)) {
          if (value === undefined || hopByHopHeaders.has(key.toLowerCase())) continue;
          res.setHeader(key, value);
        }
        res.setHeader("Cache-Control", "no-store");
        upstreamRes.pipe(res);
      }
    );

    const abortUpstream = (): void => {
      if (!upstreamReq.destroyed) upstreamReq.destroy();
    };

    // Client disconnects and upstream resets are normal with streamed AI
    // responses. Handle them so a dropped socket cannot crash the dev server.
    req.on("error", abortUpstream);
    req.on("aborted", abortUpstream);
    res.on("error", abortUpstream);
    res.on("close", abortUpstream);
    upstreamReq.on("error", (err: Error) => {
      if (res.writableEnded) return;
      if (res.headersSent) {
        res.end();
        return;
      }
      sendJson(res, 502, { error: `Upstream request failed: ${err.message}` });
    });

    req.pipe(upstreamReq);
  };

  return {
    name: "wuwa-ai-proxy",
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), aiProxyPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: proxyConfig,
    // Allow temporary Cloudflare quick-tunnel hostnames during local testing.
    allowedHosts: [".trycloudflare.com", "localhost", "127.0.0.1", "sora-2.tail573cc7.ts.net"],
  },
  preview: {
    proxy: proxyConfig,
    allowedHosts: [".trycloudflare.com", "localhost", "127.0.0.1", "sora-2.tail573cc7.ts.net"],
  },
});
