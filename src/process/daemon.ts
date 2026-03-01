import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";

/** Write PID to file */
export const writePidFile = (path: string): void => {
  writeFileSync(path, process.pid.toString(), "utf-8");
};

/** Read PID from file, returns null if not found */
export const readPidFile = (path: string): number | null => {
  if (!existsSync(path)) return null;
  const content = readFileSync(path, "utf-8").trim();
  const pid = parseInt(content, 10);
  return Number.isNaN(pid) ? null : pid;
};

/** Remove PID file */
export const removePidFile = (path: string): void => {
  if (existsSync(path)) unlinkSync(path);
};

/** Check if a process with given PID is running */
export const isProcessRunning = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
