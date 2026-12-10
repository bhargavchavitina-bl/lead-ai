# Architecture Overview

## 1. Overall Architecture

The platform is structured as a decoupled monorepo with two independently deployable JavaScript packages under a shared root coordinator:

- **`client/`**: Single-page React application bundled with Vite and styled with Tailwind CSS.
- **`server/`**: Node.js + Express REST API using native ES modules (`"type": "module"`).
- **`docs/`**: Living architectural, developer, and phase-status documentation.

## 2. Frontend / Backend / Database Separation

- The frontend handles UI presentation, client-side routing (`react-router-dom`), auth session hydration (`AuthContext`), and authenticated API consumption via `client/src/services/apiClient.js` (`credentials: 'include'`).
- The backend owns all business logic, configuration, validation, authentication (`bcrypt` + `jsonwebtoken` in HttpOnly `leadzap_token` cookies), ownership enforcement, database persistence via Prisma ORM, and future external integrations (Gemini in Phase 4+, Gmail in Phase 6+) and autonomous agent orchestration (Phase 8+).
- Supabase PostgreSQL is accessed exclusively by the Express backend through Prisma ORM — never directly from `client/`.
- Secrets such as `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, and future `GEMINI_API_KEY` live strictly inside `server/.env` and are never exposed to `client/` or prefixed with `VITE_`.

## 3. Request Flow (Phase 3–5)

1. Unauthenticated visitors on protected routes are redirected by `ProtectedRoute` to `/login` (verified via `GET /api/auth/me`).
2. `LoginPage`, `SettingsPage`, and `SystemHealthPage` use `useHealthCheck()` -> `healthService.fetchHealthStatus()` -> `GET /api/health`, which verifies live backend status, reports non-secret Gemini/search availability flags, and runs a bounded-retry `SELECT 1` probe against Supabase PostgreSQL (returning `200` when healthy or `503` when degraded). `useHealthCheck()` includes automatic bounded recovery polling on transient startup/proxy errors.
3. In local development, when `VITE_API_BASE_URL` is blank, Vite's dev server proxy (`client/vite.config.js`) forwards `/api/*` (including HttpOnly cookies) to `http://localhost:5000`. If `VITE_API_BASE_URL` is set, the browser calls `${VITE_API_BASE_URL}/api/*` under `credentials: 'include'` and Express CORS rules (`credentials: true`).
4. On the backend (`server/src/app.js`):
   - `cors(corsOptions)` validates allowed browser origins from `FRONTEND_URL` with credentials enabled.
   - `cookieParser()` and `express.json()` parse cookies and JSON payloads (with malformed JSON caught cleanly).
   - `apiLimiter` rate-limits API requests; `authLimiter` limits auth mutations; `researchAiLimiter` bounds AI research and discovery trigger endpoints (`/api/research/*`, `/api/discovery/jobs`).
   - `/api/auth/*` issues and clears `HttpOnly`, `SameSite=Lax` JWT cookies; `requireAuth` authenticates all protected workspace, ICP (`/api/icp`), research (`/api/research/*`), and discovery (`/api/discovery/*`) routes.
   - All Zod validation errors, Prisma constraint/not-found errors (`P2002`, `P2025`, `P2003`), and `AppError` instances flow through centralized `errorHandler` returning `{ success: false, error: { code, message } }`.
5. **Phase 4 Research & Scoring Pipeline:**
   - Triggering `/api/research/company/:companyId`, `/api/research/lead/:leadId`, or `/api/research/reports/:id/rerun` queues a tracked `ResearchReport` (`PENDING -> COLLECTING_INFO -> ANALYZING -> COMPLETED | FAILED`) while preventing concurrent duplicate jobs.
   - `researchCollector` fetches live public content from the target company's official website (`websiteFetcher.js`, enforcing strict SSRF blocking of private/loopback/metadata IPs, redirect checks, MIME checks, size caps, and prompt-injection text sanitization) and queries the configured replaceable search adapter (`searchProvider.js`: `none`, `tavily`, `serper`, `brave`, or `gemini_grounding`).
   - `gemini.service.js` invokes Google's official `@google/genai` SDK using server-only `GEMINI_API_KEY`, structured OpenAPI JSON output (`responseSchema`), timeouts, bounded backoff retries, and Zod schema validation.
   - `scoringEngine.js` combines configurable user `IcpProfile` criterion weights (`icp_profiles`) with Gemini evidence assessments and separates **Lead Score** (`0-100`) from objective **Evidence Confidence** (`HIGH`/`MEDIUM`/`LOW`).
   - Results persist atomically across `research_reports`, `research_sources`, `companies`, and `leads` in Supabase PostgreSQL.
6. **Phase 5 Lead Discovery & Qualification Pipeline:**
   - Submitting search criteria (`industry`, `location`, `companySize`, `keywords`, optional `targetUrls`, `maxResults`) on `POST /api/discovery/jobs` queues a tracked `DiscoveryJob` (`PENDING -> SEARCHING -> QUALIFYING -> COMPLETED | FAILED`).
   - `discoveryCollector.js` gathers candidates from explicit `targetUrls`, the pluggable `searchProvider.discoverCompanies(...)` adapter, and (when external search is disabled or short) Gemini candidate domain suggestions — **strictly verifying every candidate domain live via SSRF-safe HTTP fetching** (`websiteFetcher.js`) and discarding unreachable domains rather than inventing records.
   - `gemini.service.js` (`qualifyDiscoveredCompanyWithGemini`) evaluates each verified company strictly from retrieved sources against the user's `IcpProfile`, generating separated `verifiedSummary` / `verifiedFacts` / `unknownInformation` alongside AI scores (`qualificationScore`, `industryRelevanceScore`, `companyFitScore`, `potentialBusinessNeeds`, `qualificationReason`, `recommendedNextAction`) and objective `confidenceLevel`.
   - `discovery.service.js` annotates prospects with workspace duplicate status (`normalizedDomain` + name + email checks) and saves selected prospects atomically into `companies`, `leads`, and `discovered_prospects` (`409 DUPLICATE_LEAD` on duplicates, matching duplicate guards on manual `createLead`/`createCompany`).
   - **Lead Qualification & Intelligence (`POST /api/leads/:id/qualify`, `GET /api/leads/:id/qualifications`, `/icp`):** `leadQualification.service.js` evaluates an existing `Lead` + `Company` + latest `ResearchReport` against the workspace `IcpProfile` (`businessRequirements`, `customerPainPoints`, `servicesOffered`, configurable `qualificationWeights`) using `evaluateLeadAgainstIcpWithGemini`. `scoringEngine.js` merges AI criterion scores with deterministic backend `evidenceCompleteness`, computes a `0–100` score and `LeadPriority` (`HIGH_PRIORITY: 80–100`, `MEDIUM_PRIORITY: 60–79`, `LOW_PRIORITY: 0–59`), and persists full `LeadQualification` history (`verifiedFacts`, `assumptions`, `missingInformation`, `opportunities`, `scoringBreakdown`, `scoreExplanation`) cleanly in Supabase PostgreSQL.
7. **Phase 6 Autonomous Sales Intelligence & Outreach Pipeline:**
   - **Gmail OAuth 2.0 (`gmail.service.js`, `/api/gmail/*`):** Connects user Gmail accounts via OAuth 2.0 + CSRF `state`, encrypts access/refresh tokens at rest using AES-256-GCM (`server/src/utils/crypto.js`), refreshes expired tokens automatically, handles disconnect cleanup, and never exposes tokens to `client/`.
   - **AI Personalized Email Generation & Human Approval (`outreach.service.js`, `/api/outreach/*`):** `generatePersonalizedEmailWithGemini` creates initial and follow-up drafts grounded strictly in verified research facts vs. explicit assumptions (`PENDING_APPROVAL`). Explicit human approval (`POST /api/outreach/:id/approve`) records reviewer + timestamp; editing copy resets approval; `POST /api/outreach/:id/send` enforces explicit approval, opt-out compliance, daily send caps, and idempotent duplicate-send protection (`idempotencyKey`, `409 DUPLICATE_SEND`).
   - **Campaigns, Follow-ups, Reply Intelligence & Opt-out (`campaigns.service.js`, `followups.service.js`, `conversations.service.js`, `leads.service.js`):** Campaigns prevent automatic activation on creation, attach qualified leads (`POST /api/campaigns/:id/leads`), and batch-generate drafts (`POST /api/campaigns/:id/generate-emails`). Follow-ups persist across un-replied leads with duplicate sequence guards and explicit approval gates (`processDueApprovedFollowUps` dispatches only `APPROVED` items). Inbound replies (via Gmail sync or `/api/conversations/ingest`) are classified by Gemini into 6 intent categories, generate draft-only suggested replies, auto-cancel pending follow-ups, mark bounces cleanly, and trigger `SUPPRESSED` opt-out compliance on unsubscribe requests.
8. **Phase 7 Follow-ups & Reply Intelligence Orchestration (`server/src/jobs/phase7Scheduler.js`):**
   - **Background Reply Monitoring, Persistence & Startup Recovery:** Starts cleanly with `server.js` (respecting `ENABLE_BACKGROUND_SCHEDULER` & `SCHEDULER_INTERVAL_MS`, clean `SIGINT`/`SIGTERM` shutdown, overlap lock), recovering any stale `RUNNING` `OrchestrationRun` rows as `INTERRUPTED` via `recoverSchedulerOnStartup()` and scheduling a startup catch-up tick. Persists every cycle in `orchestration_runs`, polls connected Gmail accounts (`syncGmailReplies`), promotes `DUE_TODAY` items (`refreshDueTodayStatuses`), advances multi-step sequences (`PENDING_APPROVAL`), and dispatches ONLY explicitly `APPROVED` follow-ups (`processDueApprovedFollowUps`) with persisted exponential-backoff retries (`attemptCount`, `maxAttempts`, `nextRetryAt`, `lastError`) and audit rows in `follow_up_executions` (`GET /api/follow-ups/executions`).
   - **Context-Aware Follow-ups, Disqualification Cancellation, Objection & OOO Handling:** `generateOutreachDraft` includes recent `Conversation` / `ConversationMessage` history (`<CONVERSATION_HISTORY>`) when drafting follow-ups. Pending follow-ups cancel automatically on inbound reply, opt-out, or lead status transition to `SUPPRESSED`, `UNQUALIFIED`, or `CLOSED`. `ReplyClassification.OBJECTION` captures `objectionTopic`; `OUT_OF_OFFICE` extracts `outOfOfficeUntil` for deferred post-return scheduling via `POST /api/conversations/:id/reschedule-followup`; `POST /api/conversations/:id/draft-reply` routes Inbox reply suggestions through the Outreach approval queue without auto-sending.
9. **Phase 8 Bounded Autonomous Agent Orchestration (`server/src/services/agent/`):**
   - **Policy Engine & Usage Metering (`policyEngine.js`, `usageBudget.service.js`):** Evaluates cycle gates (kill-switch `STOPPED`, `PAUSED` scheduler blocks, timezone `workingHours`, `consecutiveErrors >= pauseOnErrorStreak` circuit breaker) and per-task budgets (`agent_daily_usages`: `dailyLeadLimit`, `dailyEmailLimit`, `dailyAiCallLimit`, `dailyActionLimit`, `dailyTokenBudget`) before any external or AI action executes.
   - **Multi-Wave Idempotent Orchestration (`agentOrchestrator.service.js`, `/api/agent/*`):** Executes bounded runs (`agent_runs`) across discrete `agent_tasks` (`userId + idempotencyKey` unique constraint preventing duplicate execution): Wave 1 handles reply sync, approved outreach/follow-up dispatch, company research, ICP lead qualification, and optional verified discovery; Wave 2 assigns qualified leads to campaigns and queues `PENDING_APPROVAL` outreach/follow-up drafts (`AWAITING_APPROVAL`). Crashed runs/tasks recover cleanly on server restart via `recoverAgentRunsOnStartup()`.

## 4. Extensible Directory Conventions for Later Phases

The current structure intentionally avoids empty stub folders while keeping clean insertion points for upcoming phases:

### Backend (`server/src/`)
- `config/` — Env parsing, CORS, future Prisma/Redis/Gemini clients.
- `validators/` — Startup env validation today; Zod/request schema validation in Phase 3+.
- `routes/`, `controllers/`, `services/` — Clean HTTP-to-domain separation.
- `middleware/` — Error handling today; JWT auth, RBAC/permissions, rate limits in Phase 3+.
- `utils/` — `AppError`, structured logger, future retry/backoff helpers.
- `agents/` *(Phase 4+)* — Gemini reasoning orchestrator, web research tools, lead qualification scorer, reply intent classifier, bounded autonomy decision loop.
- `jobs/` *(Later Phases)* — BullMQ queues, scheduled follow-up workers, reply polling.
- `server/prisma/` *(Phase 3)* — PostgreSQL schema, migrations, and seed scripts.

### Frontend (`client/src/`)
- `layouts/`, `pages/`, `components/`, `hooks/`, `services/`, `utils/` — Established in Phase 1.
- `context/` *(Phase 2/3)* — Auth session state, toast/notification state, active agent status context.
- `assets/` *(Phase 2+)* — Brand graphics and static media as UI expands.

## 5. Future AI Agent Architecture Considerations

The backend architecture cleanly supports future autonomous capabilities without rewriting core plumbing:

- **Gemini Reasoning & Tool Calling (Server-Only):** An `agents/` layer will wrap Google Gemini API calls behind backend services, validating structured tool invocations via `validators/` and logging every action.
- **Persistent State & Agent Memory (Phase 3 + 8):** PostgreSQL via Prisma will persist lead profiles, company research artifacts, email threads, execution logs, daily action counters, and agent memory/checkpoints.
- **Background Execution, Queues & Retries:** Long-running discovery, enrichment, and scheduled follow-ups will run in BullMQ workers backed by Redis with exponential backoff retries and idempotency keys.
- **Bounded Autonomy & Safety Controls:** Before executing external side effects (such as sending Gmail outreach), a dedicated policy/permission service will check daily budgets, rate limits, kill-switch / pause flags (`AGENT_PAUSED`), and human-approval gates, triggering owner notifications whenever intervention is needed.

## 6. Key Design Decisions (Phase 1)

1. **ES Modules Across Both Packages:** Both `client/` and `server/` use `"type": "module"` for consistent syntax and modern Node 24 compatibility.
2. **Independent Package Dependencies:** Root `package.json` coordinates scripts (`npm --prefix server ...`, `npm --prefix client ...`) using `concurrently` rather than hoisting packages via npm workspaces, preventing accidental frontend/backend dependency leakage and keeping future containerization simple.
3. **Separated `app.js` and `server.js`:** Exporting the configured Express instance from `server/src/app.js` separately from `app.listen()` in `server/src/server.js` enables clean HTTP testing (e.g., Supertest in Phase 9) without opening network ports.
4. **Built-in `node --watch`:** Uses Node.js native file watching for backend development instead of adding third-party watcher dependencies like `nodemon`.
5. **Explicit `.env` Path Resolution:** `server/src/config/env.js` resolves `server/.env` relative to `import.meta.url` so starting the server from either the repo root or `server/` loads configuration reliably.
