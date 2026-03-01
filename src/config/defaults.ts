import type { Config } from "./schema";

export const DEFAULT_CONFIG: Partial<Config> = {
  server: {
    host: "0.0.0.0",
    port: 8080,
    healthcheck: true,
  },
  logging: {
    level: "info",
    format: "json",
    file: null,
  },
  process: {
    pid_file: "/tmp/bunker.pid",
    graceful_timeout: 5000,
  },
};
