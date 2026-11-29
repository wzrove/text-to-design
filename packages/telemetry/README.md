# text-to-design-telemetry

<p align="center">
  <strong>English</strong> | <a href="README.zh-CN.md">简体中文</a>
</p>

Optional opt-in error reporting backend for **text-to-design**. Built with **Hono** + **Drizzle ORM** + **PostgreSQL**, bundled with Vite into runtime-agnostic output (Node.js, Bun, or Cloudflare Workers).

---

## API

| Route | Description |
| --- | --- |
| `GET /healthz` | Health check (no auth) |
| `POST /v1/errors` | Batch error ingestion (1–50 items per request) |
| `GET /v1/errors/summary` | Aggregated error ranking by `code / scope / subject` (`?hours=24&limit=50`) |

All `/v1/*` routes require `Authorization: Bearer <TELEMETRY_API_KEY>`. CORS is open for direct plugin iframe requests.

```bash
curl -X POST http://localhost:8787/v1/errors \
  -H 'Authorization: Bearer <key>' -H 'Content-Type: application/json' \
  -d '{"user":{"fingerprint":"a1b2c3","clientVersion":"0.13.3","mcpVersion":"0.14.3"},"errors":[{"message":"boom","stack":"...","context":{"tool":"get_selection"}}]}'
```

---

## Local Development

Local configuration lives in the repository root `.env.local` (see `.env.local.example`). Docker Compose builds a single image from `packages/telemetry/Dockerfile` containing PostgreSQL 16 and the Node telemetry server:

```bash
cp .env.local.example .env.local
docker compose up -d --build
docker compose logs -f telemetry
curl http://localhost:8787/healthz
```

- Ports bind to localhost only: `5433` (PostgreSQL) and `8787` (telemetry API).
- On startup, the container boots PostgreSQL, runs Drizzle incremental migrations automatically, then starts the server.
- Data persists in the `tdd-pg-data` volume (`docker compose down` keeps data; `docker compose down -v` wipes it).
- For source hot-reload, stop the compose service, run only PostgreSQL, and start `pnpm --filter text-to-design-telemetry dev`.
- Real environment variables always override `.env.local`.

To point the local MCP daemon at this server, set `TEXT_TO_DESIGN_TELEMETRY_URL` and `TELEMETRY_API_KEY` in the root `.env.local` and rebuild `text-to-design-mcp` (values are baked in at build time and can be overridden at runtime).

---

## Build & Deployment

`pnpm build` outputs runtime-agnostic bundles:
- `dist/index.js`: Fetch handler (`export default app`) for Bun / Deno Deploy / edge runtimes.
- `dist/serve.js`: Node.js entrypoint (`node dist/serve.js`, configurable `PORT`).
- `dist/migrate.js`: Node.js migration runner reading adjacent `drizzle/` SQL files.

### Cloudflare Workers

Connect this repository via Cloudflare Workers Builds (`Root directory: packages/telemetry`, `Build command: pnpm install`, `Deploy command: npx wrangler deploy`). Wrangler bundles directly from `src/index.ts`.

```bash
# 1. Create Hyperdrive binding (use Supabase direct connection string, not pooler)
npx wrangler hyperdrive create text-to-design-telemetry --connection-string "<postgres-direct-url>"
# 2. Fill the returned ID into wrangler.jsonc
# 3. Set secret
npx wrangler secret put TELEMETRY_API_KEY
# 4. Run migrations directly against Postgres
DATABASE_URL="<postgres-direct-url>" pnpm db:migrate
```

---

## Client Reporting (`mcp-server` Daemon)

- **Opt-in only**: Disabled by default. Users must explicitly grant consent via the plugin panel's `⋯` menu (`~/.text-to-design/consent.json`). Anonymous install IDs are stored in `~/.text-to-design/install-id`.
- **Event-driven flushing**: Zero idle timers; batches errors over a 10s window or flushes immediately at 50 items, with exponential backoff + jitter on failure (capped at 5 minutes).
- **Database schema**:
  - `telemetry_users`: unique random install UUID (`fingerprint`), `client_version`, `mcp_version`, timestamps.
  - `error_reports`: deduplicated per `(user_id, fingerprint)` where `fingerprint = scope|code|subject|normalized_message`, tracking `count`, `last_seen`, and idempotent batch `error_id`.
