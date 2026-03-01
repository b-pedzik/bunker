/** Tailscale CGNAT range: 100.64.0.0/10 */
const TAILSCALE_CIDR = "100.64.0.0/10";

/** Parse CIDR into base IP (as number) and mask */
const parseCidr = (cidr: string): { base: number; mask: number } => {
  const [ip, bits] = cidr.split("/");
  const base = ipToNumber(ip);
  const mask = bits ? ~((1 << (32 - parseInt(bits, 10))) - 1) >>> 0 : 0xffffffff;
  return { base: base & mask, mask };
};

/** Convert dotted IP string to 32-bit number */
const ipToNumber = (ip: string): number => {
  const parts = ip.split(".").map(Number);
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
};

/** Check if an IP falls within a CIDR range */
export const isIpInCidr = (ip: string, cidr: string): boolean => {
  const { base, mask } = parseCidr(cidr);
  const addr = ipToNumber(ip);
  return (addr & mask) === base;
};

/** Resolve whitelist entry to CIDR(s) */
const resolveEntry = (entry: string): string[] => {
  if (entry === "tailscale") return [TAILSCALE_CIDR];
  if (entry === "any") return [];
  // Single IP without mask → /32
  if (!entry.includes("/")) return [`${entry}/32`];
  return [entry];
};

/**
 * Check if an IP is allowed by the whitelist.
 * Returns `true` if the IP is in any of the whitelisted ranges.
 * An entry of "any" means all IPs are allowed.
 */
export const isIpAllowed = (ip: string, whitelist: string[]): boolean => {
  if (whitelist.includes("any")) return true;

  const cidrs = whitelist.flatMap(resolveEntry);
  return cidrs.some((cidr) => isIpInCidr(ip, cidr));
};

/** Extract client IP from request, handling IPv6-mapped IPv4 */
export const getClientIp = (server: { requestIP: (req: Request) => { address: string } | null }, req: Request): string => {
  const info = server.requestIP(req);
  if (!info) return "unknown";

  const addr = info.address;
  // Strip IPv6-mapped IPv4 prefix
  if (addr.startsWith("::ffff:")) return addr.slice(7);
  return addr;
};
