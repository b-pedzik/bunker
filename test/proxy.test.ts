import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createProxy, type ProxyServer } from "../src/server/proxy";
import { createLogger } from "../src/utils/log";
import type { Config } from "../src/config/schema";

const TEST_PORT = 19876;
const UPSTREAM_PORT = 19877;

let proxy: ProxyServer;
let upstream: ReturnType<typeof Bun.serve>;

const testConfig: Config = {
  server: { host: "127.0.0.1", port: TEST_PORT, healthcheck: true },
  logging: { level: "error", format: "json", file: null },
  process: { pid_file: "/tmp/bunker-test.pid", graceful_timeout: 1000 },
  routes: [
    {
      name: "test-api",
      match: { path_prefix: "/api" },
      upstream: { url: `http://127.0.0.1:${UPSTREAM_PORT}`, timeout: 5000, rewrite: false },
      security: { bearer_token: "test-token" },
    },
    {
      name: "open-route",
      match: { path_prefix: "/open", methods: ["GET"] },
      upstream: { url: `http://127.0.0.1:${UPSTREAM_PORT}`, timeout: 5000, rewrite: false },
      security: { bearer_token: null, ip_whitelist: ["any"] },
    },
    {
      name: "header-auth-route",
      match: { path_prefix: "/webhook" },
      upstream: { url: `http://127.0.0.1:${UPSTREAM_PORT}`, timeout: 5000, rewrite: false },
      security: { header_auth: { name: "X-Secret", value: "webhook-secret" } },
    },
  ],
};

beforeAll(() => {
  // Simple upstream echo server
  upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: UPSTREAM_PORT,
    fetch: (req) => {
      const url = new URL(req.url);
      return Response.json({
        path: url.pathname,
        method: req.method,
        echo: true,
      });
    },
  });

  const logger = createLogger({ level: "error", format: "json", file: null });
  proxy = createProxy(testConfig, logger);
});

afterAll(async () => {
  await proxy.stop();
  upstream.stop(true);
});

const base = `http://127.0.0.1:${TEST_PORT}`;

describe("proxy integration", () => {
  test("healthcheck returns ok", async () => {
    const res = await fetch(`${base}/healthz`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.routes).toHaveLength(3);
  });

  test("unmatched route returns 404", async () => {
    const res = await fetch(`${base}/unknown`);
    expect(res.status).toBe(404);
  });

  test("auth required — missing token returns 401", async () => {
    const res = await fetch(`${base}/api/test`);
    expect(res.status).toBe(401);
  });

  test("auth required — wrong token returns 401", async () => {
    const res = await fetch(`${base}/api/test`, {
      headers: { Authorization: "Bearer wrong" },
    });
    expect(res.status).toBe(401);
  });

  test("auth required — correct token forwards to upstream", async () => {
    const res = await fetch(`${base}/api/test`, {
      headers: { Authorization: "Bearer test-token" },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.echo).toBe(true);
    expect(body.path).toBe("/api/test");
  });

  test("open route — no auth needed", async () => {
    const res = await fetch(`${base}/open/page`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.echo).toBe(true);
  });

  test("open route — wrong method returns 404", async () => {
    const res = await fetch(`${base}/open/page`, { method: "POST" });
    expect(res.status).toBe(404);
  });

  test("header auth — correct header forwards", async () => {
    const res = await fetch(`${base}/webhook/data`, {
      method: "POST",
      headers: { "X-Secret": "webhook-secret" },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.echo).toBe(true);
  });

  test("header auth — missing header returns 401", async () => {
    const res = await fetch(`${base}/webhook/data`, { method: "POST" });
    expect(res.status).toBe(401);
  });

  test("forwards path correctly", async () => {
    const res = await fetch(`${base}/api/users/123?limit=10`, {
      headers: { Authorization: "Bearer test-token" },
    });
    const body = await res.json();
    expect(body.path).toBe("/api/users/123");
    expect(body.method).toBe("GET");
  });
});
