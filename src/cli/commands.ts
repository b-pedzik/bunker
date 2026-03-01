import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { loadConfig } from "../config/loader";
import { createProxy } from "../server/proxy";
import { writePidFile, readPidFile, removePidFile, isProcessRunning } from "../process/daemon";
import { registerShutdown } from "../process/signals";
import { createLogger } from "../utils/log";

const findConfig = (configPath?: string): string => {
  if (configPath) {
    const resolved = resolve(configPath);
    if (!existsSync(resolved)) {
      console.error(`Config not found: ${resolved}`);
      process.exit(2);
    }
    return resolved;
  }

  const defaultPath = resolve("bunker.yaml");
  if (existsSync(defaultPath)) return defaultPath;

  console.error("No config found. Pass -c <path> or create bunker.yaml in CWD.");
  process.exit(2);
};

export const startCommand = (opts: { config?: string; port?: number }) => {
  const configPath = findConfig(opts.config);
  const config = loadConfig(configPath);

  // CLI port override
  if (opts.port) config.server.port = opts.port;

  const logger = createLogger(config.logging);

  // Check if already running
  const existingPid = readPidFile(config.process.pid_file);
  if (existingPid && isProcessRunning(existingPid)) {
    logger.error("bunker already running", { pid: existingPid });
    process.exit(1);
  }

  // Write PID
  writePidFile(config.process.pid_file);

  const proxy = createProxy(config, logger);

  // Graceful shutdown
  registerShutdown(
    async () => {
      await proxy.stop();
      removePidFile(config.process.pid_file);
    },
    logger,
    config.process.graceful_timeout,
  );

  logger.info("config loaded", { path: configPath });

  // Print route table
  for (const route of config.routes) {
    const auth = route.security?.bearer_token
      ? "Bearer"
      : route.security?.header_auth
        ? `Header(${route.security.header_auth.name})`
        : "—";
    logger.info(`  ${route.name} → ${route.match.path_prefix} → ${route.upstream.url}`, { auth });
  }
};

export const stopCommand = (opts: { config?: string; force?: boolean }) => {
  const configPath = findConfig(opts.config);
  const config = loadConfig(configPath);

  const pid = readPidFile(config.process.pid_file);
  if (!pid || !isProcessRunning(pid)) {
    console.log("bunker is not running.");
    removePidFile(config.process.pid_file);
    return;
  }

  const signal = opts.force ? "SIGKILL" : "SIGTERM";
  process.kill(pid, signal);
  console.log(`Sent ${signal} to bunker (PID ${pid})`);
  removePidFile(config.process.pid_file);
};

export const statusCommand = (opts: { config?: string }) => {
  const configPath = findConfig(opts.config);
  const config = loadConfig(configPath);

  const pid = readPidFile(config.process.pid_file);

  if (!pid || !isProcessRunning(pid)) {
    console.log("bunker is not running.");
    if (pid) removePidFile(config.process.pid_file);
    return;
  }

  console.log(`bunker running (PID ${pid}, port ${config.server.port})`);
  console.log("Routes:");
  for (const route of config.routes) {
    console.log(`  ${route.name} → ${route.match.path_prefix} → ${route.upstream.url}`);
  }
};

export const validateCommand = (opts: { config?: string }) => {
  const configPath = findConfig(opts.config);
  try {
    const config = loadConfig(configPath);
    console.log(`✓ Config valid: ${config.routes.length} route(s)`);
    for (const route of config.routes) {
      console.log(`  ${route.name}: ${route.match.path_prefix} → ${route.upstream.url}`);
    }
  } catch (err) {
    console.error("✗ Config invalid:");
    console.error(err instanceof Error ? err.message : err);
    process.exit(2);
  }
};

export const routesCommand = (opts: { config?: string; json?: boolean }) => {
  const configPath = findConfig(opts.config);
  const config = loadConfig(configPath);

  if (opts.json) {
    console.log(JSON.stringify(config.routes, null, 2));
    return;
  }

  // Compute column widths
  const rows = config.routes.map((r) => {
    const auth = r.security?.bearer_token
      ? "Bearer"
      : r.security?.header_auth
        ? `Header(${r.security.header_auth.name})`
        : "—";
    const ip = r.security?.ip_whitelist?.join(", ") ?? "inherited";
    return { name: r.name, prefix: r.match.path_prefix, upstream: r.upstream.url, auth, ip };
  });

  const cols = {
    name: Math.max(4, ...rows.map((r) => r.name.length)),
    prefix: Math.max(6, ...rows.map((r) => r.prefix.length)),
    upstream: Math.max(8, ...rows.map((r) => r.upstream.length)),
    auth: Math.max(4, ...rows.map((r) => r.auth.length)),
    ip: Math.max(2, ...rows.map((r) => r.ip.length)),
  };

  const pad = (s: string, w: number) => s.padEnd(w);
  const header = `  ${pad("Name", cols.name)}  ${pad("Prefix", cols.prefix)}  ${pad("Upstream", cols.upstream)}  ${pad("Auth", cols.auth)}  ${pad("IP", cols.ip)}`;
  const separator = `  ${"─".repeat(cols.name)}  ${"─".repeat(cols.prefix)}  ${"─".repeat(cols.upstream)}  ${"─".repeat(cols.auth)}  ${"─".repeat(cols.ip)}`;

  console.log(header);
  console.log(separator);
  for (const r of rows) {
    console.log(`  ${pad(r.name, cols.name)}  ${pad(r.prefix, cols.prefix)}  ${pad(r.upstream, cols.upstream)}  ${pad(r.auth, cols.auth)}  ${pad(r.ip, cols.ip)}`);
  }
};

export const healthCommand = async (opts: { config?: string }) => {
  const configPath = findConfig(opts.config);
  const config = loadConfig(configPath);

  const url = `http://127.0.0.1:${config.server.port}/healthz`;
  try {
    const res = await fetch(url);
    const body = await res.json();
    console.log(`✓ bunker healthy (port ${config.server.port})`);
    console.log(`  uptime: ${body.uptime}s`);
    console.log(`  routes: ${body.routes.length}`);
  } catch {
    console.error(`✗ bunker not reachable at ${url}`);
    process.exit(1);
  }
};
