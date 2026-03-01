# 🔒 bunker

[![CI](https://github.com/b-pedzik/bunker/actions/workflows/ci.yml/badge.svg)](https://github.com/b-pedzik/bunker/actions/workflows/ci.yml)

> **bunker** — as in _Bun_ + secure. A fortified entry point for your local services.

Secure CLI reverse proxy built on [Bun](https://bun.sh). Replace hardcoded proxy scripts with a single YAML config.

Expose local services to the network without writing Nginx configs or managing multiple proxy scripts. Define routes, auth, and IP filtering in one YAML file.

**One port. Multiple backends. Per-route security.**

## Requirements

- [Bun](https://bun.sh) >= 1.0

## Features

- ⚡ **Fast** — Built on Bun's native HTTP server
- 🔐 **Bearer token auth** — timing-safe comparison, env var interpolation
- 🔑 **Custom header auth** — for webhooks that don't support Bearer (e.g. Apple Health Shortcuts)
- 🌐 **IP whitelist** — CIDR ranges, `"tailscale"` shorthand (`100.64.0.0/10`)
- 🛣️ **Path prefix routing** — only explicitly defined routes are accessible
- 🏥 **Built-in healthcheck** — `/healthz` endpoint
- 📋 **Structured logging** — JSON or pretty-printed, configurable level
- 🔧 **CLI management** — `start`, `stop`, `status`, `validate`

## Quick Start

```bash
bun add -g bunker
# or run directly
bunx bunker start -c bunker.yaml
```

### Example Config

```yaml
server:
  host: "0.0.0.0"
  port: 8080

security:
  bearer_token: "${MY_SECRET_TOKEN}"
  ip_whitelist:
    - "tailscale"
    - "127.0.0.1"

routes:
  - name: "api"
    match:
      path_prefix: "/api"
    upstream:
      url: "http://127.0.0.1:3000"
      timeout: 10000

  - name: "webhook"
    match:
      path_prefix: "/webhook"
      methods: ["POST"]
    upstream:
      url: "http://127.0.0.1:8765"
    security:
      header_auth:
        name: "X-Webhook-Secret"
        value: "${WEBHOOK_SECRET}"
      ip_whitelist: ["any"]
```

## CLI Commands

```bash
bunker start                          # uses bunker.yaml in CWD
bunker start -c config.yaml           # explicit config path
bunker start -p 9090                  # override port
bunker stop                           # graceful shutdown
bunker stop --force                   # SIGKILL
bunker status                         # running/stopped, PID, port
bunker validate                       # validate config
bunker validate -c config.yaml
```

## Config Reference

### `server`

| Field         | Type    | Default     | Description       |
| ------------- | ------- | ----------- | ----------------- |
| `host`        | string  | `"0.0.0.0"` | Bind address      |
| `port`        | number  | `8080`      | Listen port       |
| `healthcheck` | boolean | `true`      | Enable `/healthz` |

### `security` (global, inheritable per route)

| Field          | Type           | Description                               |
| -------------- | -------------- | ----------------------------------------- |
| `bearer_token` | string \| null | Bearer token (`${ENV_VAR}` supported)     |
| `ip_whitelist` | string[]       | CIDR ranges, `"tailscale"`, `"any"`       |
| `header_auth`  | object         | `{ name, value }` for custom header check |

### `routes[]`

| Field               | Type     | Description                                |
| ------------------- | -------- | ------------------------------------------ |
| `name`              | string   | Route identifier                           |
| `match.path_prefix` | string   | URL path prefix to match                   |
| `match.methods`     | string[] | Optional HTTP method filter                |
| `upstream.url`      | string   | Backend URL                                |
| `upstream.timeout`  | number   | Timeout in ms (default: 30000)             |
| `security`          | object   | Per-route overrides (same shape as global) |

### Security Inheritance

Routes inherit global `security` settings. Per-route `security` overrides specific fields:

```yaml
security:
  bearer_token: "${GLOBAL_TOKEN}" # global default
  ip_whitelist: ["tailscale"]

routes:
  - name: public-webhook
    security:
      bearer_token: null # disable auth for this route
      ip_whitelist: ["any"] # allow any IP
```

## Development

```bash
bun install
bun test
bun run lint      # oxlint
bun run typecheck # tsgo
```

## Tech Stack

- **Runtime:** [Bun](https://bun.sh)
- **Language:** TypeScript
- **Validation:** [Zod](https://zod.dev) v4
- **Config:** YAML
- **CLI:** [Commander](https://github.com/tj/commander.js)
- **Linter:** [oxlint](https://oxc.rs)
- **Typecheck:** [tsgo](https://github.com/microsoft/typescript-go) (TypeScript native preview)

## License

MIT
