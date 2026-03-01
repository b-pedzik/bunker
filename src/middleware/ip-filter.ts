import { isIpAllowed } from "../utils/ip";

/**
 * Check if request IP is allowed by the whitelist.
 * Returns `null` if allowed, or a Response (403) if blocked.
 */
export const checkIpFilter = (clientIp: string, whitelist: string[]): Response | null => {
  if (whitelist.length === 0) return null;

  if (!isIpAllowed(clientIp, whitelist)) {
    return new Response(null, { status: 403 });
  }

  return null;
};
