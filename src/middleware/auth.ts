import { timingSafeEqual } from "node:crypto";
import type { Security } from "../config/schema";

/** Timing-safe string comparison */
const safeCompare = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);

  if (bufA.byteLength !== bufB.byteLength) return false;
  return timingSafeEqual(bufA, bufB);
};

/**
 * Verify request authentication against route security config.
 * Returns `null` if auth passes, or a Response (401) if it fails.
 */
export const checkAuth = (req: Request, security: Security): Response | null => {
  // Bearer token check
  if (security.bearer_token) {
    const header = req.headers.get("authorization");
    if (!header?.startsWith("Bearer ")) {
      return new Response(null, { status: 401 });
    }
    const token = header.slice(7);
    if (!safeCompare(token, security.bearer_token)) {
      return new Response(null, { status: 401 });
    }
  }

  // Custom header auth
  if (security.header_auth) {
    const value = req.headers.get(security.header_auth.name);
    if (!value || !safeCompare(value, security.header_auth.value)) {
      return new Response(null, { status: 401 });
    }
  }

  return null;
};
