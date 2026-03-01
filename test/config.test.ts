import { describe, expect, test } from "bun:test";
import { writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadConfig } from "../src/config/loader";

const writeYaml = (content: string): string => {
  const dir = mkdtempSync(join(tmpdir(), "bunker-test-"));
  const path = join(dir, "bunker.yaml");
  writeFileSync(path, content, "utf-8");
  return path;
};

describe("loadConfig", () => {
  test("parses minimal valid config", () => {
    const path = writeYaml(`
routes:
  - name: test
    match:
      path_prefix: /api
    upstream:
      url: http://localhost:3000
`);
    const config = loadConfig(path);
    expect(config.routes).toHaveLength(1);
    expect(config.routes[0].name).toBe("test");
    expect(config.server.port).toBe(8080);
    expect(config.server.host).toBe("0.0.0.0");
  });

  test("applies server defaults", () => {
    const path = writeYaml(`
routes:
  - name: test
    match:
      path_prefix: /api
    upstream:
      url: http://localhost:3000
`);
    const config = loadConfig(path);
    expect(config.server.port).toBe(8080);
    expect(config.server.healthcheck).toBe(true);
    expect(config.logging.level).toBe("info");
    expect(config.logging.format).toBe("json");
  });

  test("overrides defaults with explicit values", () => {
    const path = writeYaml(`
server:
  port: 9090
  host: "127.0.0.1"
logging:
  level: debug
  format: pretty
routes:
  - name: test
    match:
      path_prefix: /api
    upstream:
      url: http://localhost:3000
`);
    const config = loadConfig(path);
    expect(config.server.port).toBe(9090);
    expect(config.server.host).toBe("127.0.0.1");
    expect(config.logging.level).toBe("debug");
  });

  test("interpolates env vars", () => {
    process.env.BUNKER_TEST_TOKEN = "test-secret-123";
    const path = writeYaml(`
security:
  bearer_token: "\${BUNKER_TEST_TOKEN}"
routes:
  - name: test
    match:
      path_prefix: /api
    upstream:
      url: http://localhost:3000
`);
    const config = loadConfig(path);
    expect(config.security?.bearer_token).toBe("test-secret-123");
    delete process.env.BUNKER_TEST_TOKEN;
  });

  test("rejects config without routes", () => {
    const path = writeYaml(`
server:
  port: 8080
`);
    expect(() => loadConfig(path)).toThrow();
  });

  test("rejects invalid upstream URL", () => {
    const path = writeYaml(`
routes:
  - name: test
    match:
      path_prefix: /api
    upstream:
      url: not-a-url
`);
    expect(() => loadConfig(path)).toThrow();
  });

  test("parses route with methods filter", () => {
    const path = writeYaml(`
routes:
  - name: test
    match:
      path_prefix: /api
      methods: ["GET", "POST"]
    upstream:
      url: http://localhost:3000
`);
    const config = loadConfig(path);
    expect(config.routes[0].match.methods).toEqual(["GET", "POST"]);
  });

  test("parses route with security overrides", () => {
    const path = writeYaml(`
security:
  bearer_token: "global-token"
routes:
  - name: test
    match:
      path_prefix: /api
    upstream:
      url: http://localhost:3000
    security:
      bearer_token: "route-token"
`);
    const config = loadConfig(path);
    expect(config.security?.bearer_token).toBe("global-token");
    expect(config.routes[0].security?.bearer_token).toBe("route-token");
  });

  test("parses header_auth", () => {
    const path = writeYaml(`
routes:
  - name: test
    match:
      path_prefix: /webhook
    upstream:
      url: http://localhost:3000
    security:
      header_auth:
        name: "X-Secret"
        value: "abc"
`);
    const config = loadConfig(path);
    expect(config.routes[0].security?.header_auth?.name).toBe("X-Secret");
  });
});
