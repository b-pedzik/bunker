import type { Logger } from "../utils/log";

/** Log incoming request and response */
export const logRequest = (
  logger: Logger,
  req: Request,
  clientIp: string,
  routeName: string | null,
  status: number,
  durationMs: number,
) => {
  const data = {
    method: req.method,
    path: new URL(req.url).pathname,
    ip: clientIp,
    route: routeName ?? "unmatched",
    status,
    duration_ms: Math.round(durationMs),
  };

  if (status >= 500) {
    logger.error("request", data);
  } else if (status >= 400) {
    logger.warn("request", data);
  } else {
    logger.info("request", data);
  }
};
