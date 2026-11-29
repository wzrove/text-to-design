# text-to-design-telemetry

<p align="center">
  <a href="README.md">English</a> | <strong>简体中文</strong>
</p>

**text-to-design** 可选的错误收集后端。基于 **Hono** + **Drizzle ORM** + **PostgreSQL**，纯 Vite 打包，产物不绑定特定运行时（支持 Node.js、Bun 与 Cloudflare Workers）。

---

## API

| 路由 | 说明 |
| --- | --- |
| `GET /healthz` | 存活检查（免鉴权） |
| `POST /v1/errors` | 批量错误上报（单次 1–50 条） |
| `GET /v1/errors/summary` | 按 `code / scope / subject` 聚合的错误排行（`?hours=24&limit=50`） |

`/v1/*` 需携带 `Authorization: Bearer <TELEMETRY_API_KEY>`；CORS 放开供插件 iframe 直连。

```bash
curl -X POST http://localhost:8787/v1/errors \
  -H 'Authorization: Bearer <key>' -H 'Content-Type: application/json' \
  -d '{"user":{"fingerprint":"a1b2c3","clientVersion":"0.13.3","mcpVersion":"0.14.3"},"errors":[{"message":"boom","stack":"...","context":{"tool":"get_selection"}}]}'
```

---

## 本地开发

本地配置统一放在仓库根 `.env.local`（模板见 `.env.local.example`）。Docker Compose 从 `packages/telemetry/Dockerfile` 构建单镜像，内含 PostgreSQL 16 与 Node 遥测服务：

```bash
cp .env.local.example .env.local
docker compose up -d --build
docker compose logs -f telemetry
curl http://localhost:8787/healthz
```

- 端口仅绑定本机：`5433`（PostgreSQL）与 `8787`（遥测 API）。
- 容器启动时依次拉起 PG、执行 Drizzle 增量迁移、再启动服务。
- 数据持久化在 `tdd-pg-data` 卷（`docker compose down` 保留数据，`docker compose down -v` 清理数据）。
- 需要源码热更新时，可单独启动 PG 后运行 `pnpm --filter text-to-design-telemetry dev`。
- 真实环境变量始终优先于 `.env.local`。

如需让本地 MCP daemon 上报至此服务，在仓库根 `.env.local` 配置 `TEXT_TO_DESIGN_TELEMETRY_URL` 与 `TELEMETRY_API_KEY` 后重新构建 `text-to-design-mcp`（构建期注入，运行时环境变量可覆盖）。

---

## 构建与部署

`pnpm build` 产出无运行时绑定的文件：
- `dist/index.js`：fetch handler（`export default app`），供 Bun / Deno Deploy 等使用。
- `dist/serve.js`：Node.js 入口（`node dist/serve.js`，`PORT` 可配）。
- `dist/migrate.js`：Node.js 迁移入口，读取相邻 `drizzle/` SQL 文件。

### Cloudflare Workers

通过 Cloudflare Workers Builds 连接本仓库（`Root directory: packages/telemetry`、`Build command: pnpm install`、`Deploy command: npx wrangler deploy`）。Wrangler 直接从 `src/index.ts` 打包。

```bash
# 1. 创建 Hyperdrive 绑定（使用直连串，不走 pooler）
npx wrangler hyperdrive create text-to-design-telemetry --connection-string "<postgres-direct-url>"
# 2. 将返回的 ID 填入 wrangler.jsonc
# 3. 配置密钥
npx wrangler secret put TELEMETRY_API_KEY
# 4. 直接对数据库执行迁移
DATABASE_URL="<postgres-direct-url>" pnpm db:migrate
```

---

## 发送端（`mcp-server` Daemon）

- **默认关闭**：需用户在插件面板 `⋯` 菜单手动开启同意（保存在 `~/.text-to-design/consent.json`）；匿名安装标识存于 `~/.text-to-design/install-id`。
- **事件驱动冲刷**：空队列零定时器；首条错误入队挂 10s 聚合窗口或满 50 条立即冲刷，失败按指数退避 + jitter 重试（封顶 5 分钟）。
- **数据表**：
  - `telemetry_users`：随机安装 UUID（`fingerprint`）、`client_version`、`mcp_version` 与时间戳。
  - `error_reports`：按 `(user_id, fingerprint)` 去重（`fingerprint = scope|code|subject|归一化 message`），记录 `count`、`last_seen` 与幂等批次 `error_id`。
