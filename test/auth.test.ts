import { describe, expect, test } from "bun:test";
import { checkAuth } from "../src/middleware/auth";

const makeReq = (headers: Record<string, string> = {}) =>
  new Request("http://localhost/test", { headers });

describe("checkAuth — Bearer token", () => {
  const security = { bearer_token: "secret-token-123" };

  test("passes with correct Bearer token", () => {
    const req = makeReq({ Authorization: "Bearer secret-token-123" });
    expect(checkAuth(req, security)).toBeNull();
  });

  test("rejects missing Authorization header", () => {
    const req = makeReq();
    const res = checkAuth(req, security);
    expect(res?.status).toBe(401);
  });

  test("rejects wrong token", () => {
    const req = makeReq({ Authorization: "Bearer wrong-token" });
    const res = checkAuth(req, security);
    expect(res?.status).toBe(401);
  });

  test("rejects non-Bearer scheme", () => {
    const req = makeReq({ Authorization: "Basic abc123" });
    const res = checkAuth(req, security);
    expect(res?.status).toBe(401);
  });
});

describe("checkAuth — header auth", () => {
  const security = {
    header_auth: { name: "X-Webhook-Secret", value: "my-secret" },
  };

  test("passes with correct header", () => {
    const req = makeReq({ "X-Webhook-Secret": "my-secret" });
    expect(checkAuth(req, security)).toBeNull();
  });

  test("rejects missing header", () => {
    const req = makeReq();
    const res = checkAuth(req, security);
    expect(res?.status).toBe(401);
  });

  test("rejects wrong value", () => {
    const req = makeReq({ "X-Webhook-Secret": "wrong" });
    const res = checkAuth(req, security);
    expect(res?.status).toBe(401);
  });
});

describe("checkAuth — no auth configured", () => {
  test("passes when no auth is configured", () => {
    const req = makeReq();
    expect(checkAuth(req, {})).toBeNull();
  });

  test("passes when bearer_token is null", () => {
    const req = makeReq();
    expect(checkAuth(req, { bearer_token: null })).toBeNull();
  });
});
