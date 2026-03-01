import { readFileSync } from "node:fs";
import { parse as parseYaml } from "yaml";
import { type Config, ConfigSchema } from "./schema";

/** Interpolate ${ENV_VAR} patterns in a string */
const interpolateEnv = (value: string): string =>
  value.replace(/\$\{(\w+)\}/g, (_, name) => process.env[name] ?? "");

/** Deep-walk an object and interpolate env vars in all string values */
const interpolateDeep = <T>(obj: T): T => {
  if (typeof obj === "string") return interpolateEnv(obj) as T;
  if (Array.isArray(obj)) return obj.map(interpolateDeep) as T;
  if (obj !== null && typeof obj === "object") {
    return Object.fromEntries(
      Object.entries(obj as Record<string, unknown>).map(([k, v]) => [k, interpolateDeep(v)]),
    ) as T;
  }
  return obj;
};

/** Load and validate a bunker YAML config file */
export const loadConfig = (path: string): Config => {
  const raw = readFileSync(path, "utf-8");
  const parsed = parseYaml(raw);
  const interpolated = interpolateDeep(parsed);
  return ConfigSchema.parse(interpolated);
};

/**
 * Resolve security settings for a route.
 * Route-level security overrides global, with fallback to global defaults.
 */
export const resolveRouteSecurity = (config: Config, routeIndex: number) => {
  const route = config.routes[routeIndex];
  const global = config.security ?? {};
  const local = route.security ?? {};

  return {
    bearer_token: local.bearer_token !== undefined ? local.bearer_token : global.bearer_token ?? null,
    ip_whitelist: local.ip_whitelist ?? global.ip_whitelist ?? [],
    header_auth: local.header_auth ?? global.header_auth,
  };
};
