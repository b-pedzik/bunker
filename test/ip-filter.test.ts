import { describe, expect, test } from "bun:test";
import { isIpAllowed, isIpInCidr } from "../src/utils/ip";

describe("isIpInCidr", () => {
  test("matches IP in range", () => {
    expect(isIpInCidr("192.168.1.5", "192.168.1.0/24")).toBe(true);
  });

  test("rejects IP outside range", () => {
    expect(isIpInCidr("192.168.2.5", "192.168.1.0/24")).toBe(false);
  });

  test("matches exact IP (/32)", () => {
    expect(isIpInCidr("127.0.0.1", "127.0.0.1/32")).toBe(true);
    expect(isIpInCidr("127.0.0.2", "127.0.0.1/32")).toBe(false);
  });

  test("handles wide CIDR ranges", () => {
    expect(isIpInCidr("10.255.255.255", "10.0.0.0/8")).toBe(true);
    expect(isIpInCidr("11.0.0.1", "10.0.0.0/8")).toBe(false);
  });

  test("matches Tailscale CGNAT range", () => {
    expect(isIpInCidr("100.64.0.1", "100.64.0.0/10")).toBe(true);
    expect(isIpInCidr("100.127.255.255", "100.64.0.0/10")).toBe(true);
    expect(isIpInCidr("100.128.0.0", "100.64.0.0/10")).toBe(false);
  });
});

describe("isIpAllowed", () => {
  test("allows IP in whitelist", () => {
    expect(isIpAllowed("192.168.1.5", ["192.168.1.0/24"])).toBe(true);
  });

  test("rejects IP not in whitelist", () => {
    expect(isIpAllowed("10.0.0.1", ["192.168.1.0/24"])).toBe(false);
  });

  test("'any' allows everything", () => {
    expect(isIpAllowed("1.2.3.4", ["any"])).toBe(true);
  });

  test("'tailscale' resolves to CGNAT range", () => {
    expect(isIpAllowed("100.64.5.10", ["tailscale"])).toBe(true);
    expect(isIpAllowed("192.168.1.1", ["tailscale"])).toBe(false);
  });

  test("single IP without /32 suffix", () => {
    expect(isIpAllowed("127.0.0.1", ["127.0.0.1"])).toBe(true);
    expect(isIpAllowed("127.0.0.2", ["127.0.0.1"])).toBe(false);
  });

  test("multiple entries", () => {
    const whitelist = ["tailscale", "192.168.1.0/24", "127.0.0.1"];
    expect(isIpAllowed("100.64.1.1", whitelist)).toBe(true);
    expect(isIpAllowed("192.168.1.50", whitelist)).toBe(true);
    expect(isIpAllowed("127.0.0.1", whitelist)).toBe(true);
    expect(isIpAllowed("8.8.8.8", whitelist)).toBe(false);
  });

  test("empty whitelist allows nothing", () => {
    // Note: in practice, empty whitelist means "no IP filter" at middleware level
    // But isIpAllowed itself returns false for empty list
    expect(isIpAllowed("127.0.0.1", [])).toBe(false);
  });
});
