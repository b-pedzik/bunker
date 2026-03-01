import type { Config } from "../config/schema";

interface HealthResponse {
  status: "ok";
  uptime: number;
  routes: string[];
}

const startTime = Date.now();

/** Build health response */
export const healthResponse = (config: Config): Response => {
  const body: HealthResponse = {
    status: "ok",
    uptime: Math.floor((Date.now() - startTime) / 1000),
    routes: config.routes.map((r) => `${r.name} → ${r.match.path_prefix}`),
  };

  return Response.json(body);
};
