# Development Guide

## 1. Prerequisites

- **Node.js** `v20+` (developed and verified on `v24.16.0`)
- **npm** `v10+` (developed and verified on `11.13.0`)
- **Git**

## 2. Initial Setup

1. Clone or open the repository directory.
2. Install dependencies for the root coordinator, backend, and frontend:
   ```bash
   npm install
   npm run install:all
   ```
3. Copy example environment files:
   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```

## 3. Environment Configuration

### Backend (`server/.env`)

| Variable | Required From | Default | Description |
| --- | --- | --- | --- |
| `PORT` | Phase 1 | `5000` | Port for the Express HTTP server (`1`–`65535`) |
| `NODE_ENV` | Phase 1 | `development` | One of `development`, `test`, `production` |
| `FRONTEND_URL` | Phase 1 | `http://localhost:5173` | Allowed CORS origin(s), comma-separated |
| `DATABASE_URL` | Phase 3 | — | Supabase PostgreSQL pooler connection string (port `6543` with `?pgbouncer=true`) |
| `DIRECT_URL` | Phase 3 | — | Supabase PostgreSQL Session pooler (`5432`, IPv4) or direct connection for Prisma migrations |
| `JWT_SECRET` | Phase 3 | — | Secret key for signing Express HttpOnly JWT auth cookies (32+ chars) |
| `JWT_EXPIRES_IN` | Phase 3 | `7d` | JWT session expiration window |
| `GEMINI_API_KEY` | Phase 4 | — | Server-side Google Gemini Developer API key (never expose to `client/`) |
| `GEMINI_MODEL` | Phase 4 | `gemini-3.5-flash-lite` | Target Gemini model ID for structured research & discovery qualification |
| `GEMINI_TIMEOUT_MS` | Phase 4 | `65000` | Timeout (ms) for server-side Gemini calls (`1000`–`120000`) |
| `RESEARCH_SEARCH_PROVIDER` | Phase 4 | `none` | External web search adapter: `none`, `tavily`, `serper`, `brave`, or `gemini_grounding` |
| `RESEARCH_FETCH_TIMEOUT_MS` | Phase 4 | `10000` | Timeout (ms) for SSRF-guarded official website fetches |
| `TAVILY_API_KEY` | Optional (Phase 4) | — | API key when `RESEARCH_SEARCH_PROVIDER=tavily` |
| `SERPER_API_KEY` | Optional (Phase 4) | — | API key when `RESEARCH_SEARCH_PROVIDER=serper` |
| `BRAVE_SEARCH_API_KEY` | Optional (Phase 4) | — | API key when `RESEARCH_SEARCH_PROVIDER=brave` |
| `GMAIL_CLIENT_ID` | Optional (Phase 6) | — | Google Cloud OAuth 2.0 Web Client ID for Gmail connect/send/read |
| `GMAIL_CLIENT_SECRET` | Optional (Phase 6) | — | Google Cloud OAuth 2.0 Client Secret (backend only, never expose to `client/`) |
| `GMAIL_REDIRECT_URI` | Phase 6 | `http://localhost:5000/api/gmail/callback` | Authorized OAuth 2.0 redirect URI registered in Google Cloud Console |
| `TOKEN_ENCRYPTION_KEY` | Recommended (Phase 6) | Derived from `JWT_SECRET` | 16+ (recommended 32+) character secret used for AES-256-GCM encryption of stored Gmail OAuth tokens |
| `ENABLE_BACKGROUND_SCHEDULER` | Optional (Phase 7) | `true` (except `test`) | Enables the Phase 7 DB-backed reply monitor & follow-up sequence orchestrator (local persistent Node only; disabled on Vercel serverless in favor of `/api/cron/tick`) |
| `SCHEDULER_INTERVAL_MS` | Optional (Phase 7) | `60000` | Polling interval (ms) for background reply monitoring & approved follow-up orchestration (`5000`–`3600000`) |
| `ENABLE_AUTONOMOUS_AGENT` | Optional (Phase 8) | `true` | Enables Phase 8 bounded autonomous agent cycles on scheduler / cron ticks |
| `AGENT_MAX_DAILY_AI_CALLS` | Optional (Phase 8) | `40` | Default daily Gemini AI call limit when creating new agent configurations |
| `COOKIE_SECURE` | Optional (Prod) | `true` in production | Sets `Secure` flag on `leadzap_token` HttpOnly cookies (`NODE_ENV=production` or `VERCEL_ENV=production`) |
| `COOKIE_SAME_SITE` | Optional (Prod) | `none` (prod HTTPS) / `lax` (dev HTTP) | Cookie `SameSite` policy (`lax`, `strict`, or `none`) |
| `CRON_SECRET` | Production Cron | — | Bearer token protecting `GET/POST /api/cron/tick` for Vercel / external cron jobs |

#### Gmail OAuth 2.0 Setup (Local & Vercel Production)
1. In Google Cloud Console, enable the **Gmail API** for your project.
2. Configure the **OAuth consent screen** and add scopes `https://www.googleapis.com/auth/gmail.send`, `https://www.googleapis.com/auth/gmail.readonly`, and `https://www.googleapis.com/auth/userinfo.email`.
3. Create an **OAuth 2.0 Client ID** (Web application) and add **Authorized redirect URIs**:
   - Production: `https://lead-ai-flax.vercel.app/api/gmail/callback`
   - Local Dev: `http://localhost:5000/api/gmail/callback`
4. Add `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REDIRECT_URI`, and `TOKEN_ENCRYPTION_KEY` in `server/.env` (for local) and Vercel Project Environment Variables (for production, **without** `VITE_` prefix), restart/redeploy, and connect Gmail in **Settings -> Email (Gmail)**.

### Frontend (`client/.env`)

| Variable | Phase 1 Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | Optional | `""` (empty) | Leave empty to use the Vite `/api` proxy in dev; set an origin (e.g., `http://localhost:5000`) for direct cross-origin API calls. |

> **Security Rule:** Never place `GEMINI_API_KEY`, `DATABASE_URL`, or any credential inside `client/` or prefix it with `VITE_`. Never commit `.env` files.

## 4. Available Commands

Run from the repository root:

| Command | Description |
| --- | --- |
| `npm run install:all` | Install dependencies for both `server/` and `client/` |
| `npm run dev` | Run backend and frontend concurrently in dev mode |
| `npm run dev:server` | Run only the Express server with `node --watch` |
| `npm run dev:client` | Run only the Vite React dev server |
| `npm run start:server` | Start the Express server without watch mode |
| `npm run build` | Build the production React bundle in `client/dist/` |
| `npm --prefix server run prisma:generate` | Generate Prisma Client from `server/prisma/schema.prisma` |
| `npm --prefix server run prisma:migrate` | Run development migrations against Supabase PostgreSQL |
| `npm --prefix server run seed` | Seed the idempotent development workspace dataset (non-production only) |

## 5. Verification Checks

1. Start both services with `npm run dev`.
2. Visit `http://localhost:5000/api/health` and `http://localhost:5173/api/health` — both should return HTTP `200` JSON with `"success": true`, `"phase": 8`, `"schedulerEnabled": true`, `"autonomousAgentEnabled": true`, `"geminiConfigured": true`, and `"database": "connected"`.
3. Visit `http://localhost:5173/` while unauthenticated — should redirect to `/login` showing **API Connected** and **Protected by HttpOnly JWT Cookies**.
4. Register a new account via `/register` or sign in with the development seed account (`alex.rivera@leadzap.example.com`, configured via `DEV_SEED_PASSWORD` in `server/prisma/seed.js`) and confirm workspace data loads cleanly and persists across browser reloads and backend restarts.
5. Visit `/system` and click **Re-check** to verify live Express + Supabase PostgreSQL connectivity.

## 6. Troubleshooting

- **Backend unreachable / proxy error in Vite:** Ensure `server` is running on port `5000` (or update `DEV_PROXY_TARGET` if you changed `server/.env` `PORT`).
- **Supabase pooler connectivity:** `DATABASE_URL` uses Supabase Transaction Pooler (`port 6543` with `?pgbouncer=true&connection_limit=10&pool_timeout=25&connect_timeout=15&socket_timeout=20`), while `DIRECT_URL` uses Session Pooler (`port 5432`) for Prisma migrations. `server/src/db/prisma.js` also retries transient connection drops automatically on read queries.
- **CORS blocked (`403 CORS_FORBIDDEN`):** Ensure `FRONTEND_URL` in `server/.env` matches the exact origin in your browser address bar (e.g., `http://localhost:5173` vs `http://127.0.0.1:5173`). Comma-separated origins are supported.
- **Port already in use (`EADDRINUSE`):** Update `PORT` in `server/.env` or stop the conflicting process.
- **Git status shows files outside the project:** Ensure `.git` exists in the project root itself (`git rev-parse --show-toplevel`) so Git does not walk up to a parent directory repository.
- **Path with spaces (`lead zap`):** Keep directory paths quoted in custom shell commands if running scripts manually.
