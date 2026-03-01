import type { Config } from "../config/schema";
import { resolveRouteSecurity } from "../config/loader";
import { checkAuth } from "../middleware/auth";
import { checkIpFilter } from "../middleware/ip-filter";
import { logRequest } from "../middleware/logger";
import { matchRoute } from "./router";
import { healthResponse } from "./health";
import { getClientIp } from "../utils/ip";
import type { Logger } from "../utils/log";

/** Forward request to upstream and return the response */
const forwardRequest = async (req: Request, upstreamUrl: string, timeout: number): Promise<Response> => {
  const url = new URL(req.url);
  const target = new URL(url.pathname + url.search, upstreamUrl);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const res = await fetch(target.toString(), {
      method: req.method,
      headers: req.headers,
      body: req.body,
      signal: controller.signal,
      // @ts-expect-error — Bun supports duplex streaming
      duplex: "half",
    });

    return new Response(res.body, {
      status: res.status,
      statusText: res.statusText,
      headers: res.headers,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return new Response("Gateway Timeout", { status: 504 });
    }
    return new Response("Bad Gateway", { status: 502 });
  } finally {
    clearTimeout(timer);
  }
};

export interface ProxyServer {
  server: ReturnType<typeof Bun.serve>;
  stop: () => Promise<void>;
}

/** Create and start the reverse proxy server */
export const createProxy = (config: Config, logger: Logger): ProxyServer => {
  const server = Bun.serve({
    hostname: config.server.host,
    port: config.server.port,
    fetch: async (req, bunServer) => {
      const start = performance.now();
      const clientIp = getClientIp(bunServer, req);
      const url = new URL(req.url);

      // Built-in healthcheck
      if (config.server.healthcheck && url.pathname === "/healthz") {
        logRequest(logger, req, clientIp, "healthz", 200, performance.now() - start);
        return healthResponse(config);
      }

      // Route matching
      const route = matchRoute(req, config.routes);
      if (!route) {
        logRequest(logger, req, clientIp, null, 404, performance.now() - start);
        return new Response(null, { status: 404 });
      }

      // Resolve security (route-level overrides global)
      const routeIndex = config.routes.indexOf(route);
      const security = resolveRouteSecurity(config, routeIndex);

      // IP filter
      if (security.ip_whitelist.length > 0) {
        const ipResult = checkIpFilter(clientIp, security.ip_whitelist);
        if (ipResult) {
          logRequest(logger, req, clientIp, route.name, 403, performance.now() - start);
          return ipResult;
        }
      }

      // Auth
      const authResult = checkAuth(req, security);
      if (authResult) {
        logRequest(logger, req, clientIp, route.name, 401, performance.now() - start);
        return authResult;
      }

      // Forward to upstream
      const response = await forwardRequest(req, route.upstream.url, route.upstream.timeout);
      logRequest(logger, req, clientIp, route.name, response.status, performance.now() - start);
      return response;
    },
  });

  logger.info("proxy started", {
    host: config.server.host,
    port: config.server.port,
    routes: config.routes.length,
  });

  const stop = async () => {
    logger.info("shutting down...");
    server.stop(true);
  };

  return { server, stop };
};
