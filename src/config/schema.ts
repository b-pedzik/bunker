import { z } from "zod/v4";

const SecuritySchema = z.object({
  bearer_token: z.string().nullable().optional(),
  ip_whitelist: z.array(z.string()).optional(),
  header_auth: z
    .object({
      name: z.string(),
      value: z.string(),
    })
    .optional(),
});

const RouteSchema = z.object({
  name: z.string(),
  match: z.object({
    path_prefix: z.string(),
    methods: z.array(z.string()).optional(),
  }),
  upstream: z.object({
    url: z.url(),
    timeout: z.number().default(30_000),
    rewrite: z.boolean().default(false),
  }),
  security: SecuritySchema.optional(),
});

const ServerSchema = z.object({
  host: z.string().default("0.0.0.0"),
  port: z.number().default(8080),
  healthcheck: z.boolean().default(true),
});

const LoggingSchema = z.object({
  level: z.enum(["debug", "info", "warn", "error"]).default("info"),
  format: z.enum(["json", "pretty"]).default("json"),
  file: z.string().nullable().default(null),
});

const ProcessSchema = z.object({
  pid_file: z.string().default("/tmp/bunker.pid"),
  graceful_timeout: z.number().default(5000),
});

export const ConfigSchema = z.object({
  server: ServerSchema.optional().transform((v) => ({
    host: v?.host ?? "0.0.0.0",
    port: v?.port ?? 8080,
    healthcheck: v?.healthcheck ?? true,
  })),
  security: SecuritySchema.optional(),
  logging: LoggingSchema.optional().transform((v) => ({
    level: v?.level ?? "info" as const,
    format: v?.format ?? "json" as const,
    file: v?.file ?? null,
  })),
  process: ProcessSchema.optional().transform((v) => ({
    pid_file: v?.pid_file ?? "/tmp/bunker.pid",
    graceful_timeout: v?.graceful_timeout ?? 5000,
  })),
  routes: z.array(RouteSchema).min(1),
});

export type Config = z.infer<typeof ConfigSchema>;
export type Route = z.infer<typeof RouteSchema>;
export type Security = z.infer<typeof SecuritySchema>;
export type LogConfig = z.infer<typeof LoggingSchema>;
