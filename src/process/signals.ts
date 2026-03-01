import type { Logger } from "../utils/log";

/** Register graceful shutdown handlers for SIGTERM/SIGINT */
export const registerShutdown = (
  cleanup: () => Promise<void>,
  logger: Logger,
  timeoutMs: number,
): void => {
  let shuttingDown = false;

  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;

    logger.info(`received ${signal}, shutting down...`);

    const timer = setTimeout(() => {
      logger.error("graceful shutdown timed out, forcing exit");
      process.exit(1);
    }, timeoutMs);

    try {
      await cleanup();
      clearTimeout(timer);
      process.exit(0);
    } catch (err) {
      logger.error("error during shutdown", { error: String(err) });
      clearTimeout(timer);
      process.exit(1);
    }
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
};
