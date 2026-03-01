import type { LogConfig } from "../config/schema";

type LogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const LEVEL_COLORS: Record<LogLevel, string> = {
  debug: "\x1b[90m",
  info: "\x1b[36m",
  warn: "\x1b[33m",
  error: "\x1b[31m",
};

const RESET = "\x1b[0m";
const BOLD = "\x1b[1m";
const DIM = "\x1b[90m";

export interface Logger {
  debug: (msg: string, data?: Record<string, unknown>) => void;
  info: (msg: string, data?: Record<string, unknown>) => void;
  warn: (msg: string, data?: Record<string, unknown>) => void;
  error: (msg: string, data?: Record<string, unknown>) => void;
}

const formatJson = (level: LogLevel, msg: string, data?: Record<string, unknown>): string =>
  JSON.stringify({ ts: new Date().toISOString(), level, msg, ...data });

const formatPretty = (level: LogLevel, msg: string, data?: Record<string, unknown>): string => {
  const color = LEVEL_COLORS[level];
  const time = new Date().toISOString().slice(11, 23);
  const tag = `${color}${BOLD}${level.toUpperCase().padEnd(5)}${RESET}`;
  const extra = data ? ` ${DIM}${JSON.stringify(data)}${RESET}` : "";
  return `${DIM}${time}${RESET} ${tag} ${msg}${extra}`;
};

export const createLogger = (config: LogConfig): Logger => {
  const minLevel = LEVEL_ORDER[config.level];
  const format = config.format === "json" ? formatJson : formatPretty;

  const log = (level: LogLevel, msg: string, data?: Record<string, unknown>) => {
    if (LEVEL_ORDER[level] < minLevel) return;

    const line = format(level, msg, data);

    if (config.file) {
      Bun.write(config.file, line + "\n");
    } else {
      if (level === "error") {
        console.error(line);
      } else {
        console.log(line);
      }
    }
  };

  return {
    debug: (msg, data) => log("debug", msg, data),
    info: (msg, data) => log("info", msg, data),
    warn: (msg, data) => log("warn", msg, data),
    error: (msg, data) => log("error", msg, data),
  };
};
