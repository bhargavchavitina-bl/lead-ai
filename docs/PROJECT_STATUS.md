# Project Status — Autonomous B2B AI Lead Generation & Outreach Agent

> **Current Phase:** Phase 8 — Autonomous Agent Orchestration & Bounded Autonomy (**Completed**)  
> **Last Updated:** 2026-12-08  
> **Environment Verified:** Node.js `v24.16.0`, npm `11.13.0`, Git `2.51.2`, Windows

---

## Phase Checklist

- [x] **Phase 1** — Foundation & Project Setup
- [x] **Phase 2** — Dashboard & Frontend
- [x] **Phase 3** — Backend, Database & Authentication
- [x] **Phase 4** — Gemini AI & Research Agent
- [x] **Phase 5** — Autonomous Lead Discovery & Intelligent Qualification
- [x] **Phase 6** — Autonomous Sales Intelligence & Outreach
- [x] **Phase 7** — Follow-ups & Reply Intelligence
- [x] **Phase 8** — Autonomous Agent Orchestration & Bounded Autonomy
- [ ] **Phase 9** — Testing, Security, Monitoring & Reliability
- [ ] **Phase 10** — Deployment, Production & Launch

---

## Phase 1 — Foundation & Project Setup

- **Status:** Completed
- **Features Completed:**
  - Audited environment (`Node.js v24.16.0`, `npm 11.13.0`, `Git 2.51.2`) and initialized an isolated Git repository on branch `main` inside `C:\Users\bharg\Downloads\lead zap`.
  - Created monorepo root coordinator (`package.json`, `.gitignore`, `README.md`) and `docs/` (`ARCHITECTURE.md`, `DEVELOPMENT.md`, `PROJECT_STATUS.md`).
  - Built Express `5.3.0` ES-module backend (`server/`) with `dotenv` config loading, startup env validation (`src/validators/env.validator.js`), origin-aware CORS (`src/config/cors.js`), JSON parsing, centralized `notFoundHandler` and `errorHandler` (`AppError`), structured logger, graceful shutdown, and `GET /api/health`.
  - Built React `19.3.1` + Vite `8.4.0` frontend (`client/`) with Tailwind CSS `4.3.5` (`@tailwindcss/vite`), React Router `7.18.7`, Lucide React `1.85.0`, Vite `/api` dev proxy (`vite.config.js`), optional `VITE_API_BASE_URL`, `MainLayout`, `HomePage`, `NotFoundPage`, `useHealthCheck`, and `ConnectionStatusCard` displaying live backend status (switching cleanly to `Unreachable` when the backend is offline).
  - Created placeholder-only `server/.env.example` and `client/.env.example` plus gitignored local `.env` files without exposing any secrets.
  - Verified `npm run build` (`client/dist/` built in `604ms` with zero errors and no secrets in bundle), live `GET /api/health` (`200 OK`), CORS allow/reject (`200` / `403`), `404 ROUTE_NOT_FOUND`, `400 INVALID_JSON`, live browser rendering on `http://localhost:5173` (connected state, Re-check, 404 routing, and `Unreachable` state when backend is stopped), and `.gitignore` exclusion.
- **Outstanding Tasks:**
  - None for Phase 1. (Remote GitHub creation/push intentionally deferred until explicit user permission.)
- **Important Decisions:**
  - Kept `client/` and `server/` dependencies independent (`npm --prefix`) and coordinated via `concurrently` at root instead of npm workspaces hoisting.
  - Separated `server/src/app.js` from `server/src/server.js` for future testability and used Node's built-in `--watch` instead of adding `nodemon`.
  - Added `client/jsconfig.json` with `tsconfig: './jsconfig.json'` in `client/vite.config.js` so Vite 8 / Rolldown dependency scanning stays scoped to `client/`.
  - Avoided empty placeholder folders (`agents/`, `context/`) in Phase 1 while documenting their insertion architecture in `docs/ARCHITECTURE.md`.
- **Known Issues:**
  - `C:\Users\bharg\.git` exists in the user's home directory; the project now has its own `.git` directory so project Git operations stay isolated.
  - `C:\Users\bharg\tsconfig.json` exists in the parent home directory with a broken `extends` path; isolated via `client/jsconfig.json` + `tsconfig: './jsconfig.json'`.
  - `psql`, `redis-cli`, and `docker` are not currently installed on this workstation (not needed until Phases 3 and later).

---

## Phase 2 — Dashboard & Frontend

- **Status:** Completed
- **Pages Created:**
  - `DashboardPage` (`/`) — KPI metrics, Recharts acquisition/outreach & campaign charts, Agent Status panel, Top Campaigns, Upcoming Follow-ups, and Recent Activity feed.
  - `AgentPage` (`/agent`) — Simulated agent lifecycle controls (`Idle`/`Running`/`Paused`/`Stopped`, `Simulate Next Step`), goal config, autonomy policy gates, safety limits, and simulated milestone log.
  - `LeadsPage` (`/leads`) — Summary stats, multi-criteria filtering/sorting, pagination, bulk selection actions, 9-column leads table, and slide-over `LeadDetailsDrawer`.
  - `ResearchPage` (`/research`) — Simulated company research intake form, research history selector, tech stack, pain points, AI opportunities, and demo evidence references.
  - `CampaignsPage` (`/campaigns`) — Status tabs, table/card toggle, inline status updates, Create/Edit `CampaignForm` modal, and `CampaignDetails` drawer.
  - `OutreachPage` (`/outreach`) — Status tabs (`All`, `Drafts`, `Pending Approval`, `Scheduled`, `Sent`, `Failed`), email preview/editor, and simulated Approve/Reject/Save Draft controls.
  - `InboxPage` (`/inbox`) — Three-pane inbox with search/classification/unread/archive filters, timeline view, simulated AI suggested response insertion, demo reply composer, and linked lead panel.
  - `FollowUpsPage` (`/follow-ups`) — Status tabs (`Due Today`, `Upcoming`, `Scheduled`, `Completed`, `Cancelled`), search, details drawer, and `ScheduleEditor` modal.
  - `AnalyticsPage` (`/analytics`) — Date-range (`7d`/`30d`/`90d`/`all`) & campaign filters, 8 KPI cards, and 5 responsive Recharts visualizations.
  - `ActivityPage` (`/activity`) — Searchable, filterable event ledger covering all 12 activity types with slide-over details drawer.
  - `SettingsPage` (`/settings`) — Sectioned settings (`General`, `Agent`, `Email (Gmail)`, `AI (Gemini)`, `Limits & Permissions`, `Notifications`) explicitly indicating Gmail and Gemini are not yet connected.
  - `SystemHealthPage` (`/system`, `/foundation`) — Preserved live Phase 1 `ConnectionStatusCard` checking `GET /api/health`.
- **Components Created:**
  - **UI (`src/components/ui/`):** `Button`, `Card`, `Badge`, `StatusIndicator`, `Input`/`Textarea`, `Select`, `Modal`, `Drawer`, `Tooltip`, `PageHeader`, `EmptyState`, `LoadingState`, `ToastContainer`.
  - **Layout (`src/components/layout/`):** `AppLayout`, `Sidebar`, `Header`, `PageContainer`.
  - **Domain (`src/components/{dashboard,leads,campaigns,outreach,inbox,followups}/`):** `MetricCard`, `ChartCard`, `AgentStatusCard`, `ActivityFeed`, `CampaignSummary`, `LeadScoreBadge`, `LeadStatusBadge`, `LeadFilters`, `LeadTable`, `LeadDetailsDrawer`, `CampaignTable`, `CampaignCard`, `CampaignForm`, `CampaignDetails`, `EmailTable`, `EmailPreview`, `EmailEditor`, `ApprovalControls`, `ReplyClassificationBadge`, `ConversationList`, `ConversationView`, `FollowUpTable`, `FollowUpDetails`, `ScheduleEditor`.
- **Features Implemented:**
  - Installed `recharts@3.11.3` and `react-is@19.3.1` in `client/`.
  - Created centralized relational demo dataset (`src/data/demoData.js`: 5 campaigns, 16 fictional leads, 12 outreach emails, 8 inbox conversations across all 8 classifications, 10 follow-ups, 22 activity logs) and `AppStateContext` with local browser persistence (`localStorage`) + baseline reset.
  - Preserved Phase 1 `apiClient`, `healthService`, `useHealthCheck`, and `ConnectionStatusCard`, surfacing live API connectivity in the top header and `/system`.
- **Testing Results:**
  - `npm run build` passed (`2865 modules transformed`, built in `865ms`, zero errors).
  - Direct backend (`GET http://localhost:5000/api/health`) and Vite proxy (`GET http://localhost:5173/api/health`) both returned HTTP `200 OK` (`status: "ok"`).
  - Full interactive browser verification passed across all 12 routes, filters, modals/drawers, simulated agent/outreach/inbox/follow-up/research interactions, desktop/tablet/mobile (`1280x800`, `768x1024`, `390x844`) responsive overflow checks (`0` console errors, `0` HTTP >= 400 errors), and `Reset Demo Dataset`.
  - Repositioned `ToastContainer` from bottom-right to top-right (`top-20 right-4`) with pointer pass-through so toasts never occlude bottom-right form submit buttons.
- **Important Decisions:**
  - Chose `recharts@3.11.3` for React 19 compatibility and consistent dark-themed charts.
  - Kept Phase 1 backend untouched (`server/`) and all Phase 2 data strictly simulated in local React context + `localStorage`.
  - Removed obsolete Phase 1 `HomePage.jsx` and `MainLayout.jsx` after migrating live health status into `Header.jsx` and `SystemHealthPage.jsx`.
- **Known Issues:**
  - Production bundle chunk `client/dist/assets/index-*.js` (`962.46 kB`) exceeds Vite's default `500 kB` warning due to eager bundling of Recharts + all 12 route pages; route-level `React.lazy` code-splitting can be added in Phase 9 optimization.
  - Vite dev server listens on IPv6 `::1:5173` by default; access via `http://localhost:5173/`.
- **Remaining Tasks (Phase 3 Prerequisites):**
  - Provision a hosted **Supabase** PostgreSQL project and configure `DATABASE_URL` / `DIRECT_URL` + `JWT_SECRET` in `server/.env`.
  - Design Prisma schema, run database migrations, implement auth/JWT/RBAC endpoints, and replace local Phase 2 demo state calls with real REST API persistence.

---

## Phase 3 — Backend, Database & Authentication

- **Status:** Completed
- **Features Completed:**
  - Configured hosted **Supabase PostgreSQL** connection in `server/.env` and `server/.env.example` (`DATABASE_URL` with Session Pooler `:5432` + `DIRECT_URL`, plus `JWT_SECRET` and `JWT_EXPIRES_IN`).
  - Defined 10 normalized Prisma models (`User`, `Company`, `Lead`, `Campaign`, `OutreachEmail`, `FollowUp`, `Conversation`, `ConversationMessage`, `ActivityLog`, `AgentConfiguration`), enums, indexes, and foreign-key relations in `server/prisma/schema.prisma`, applied initial migration `20261201143720_init`, and built idempotent dev seeding (`server/prisma/seed.js`).
  - Implemented Express + `bcrypt` + JWT HttpOnly cookie authentication (`/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`, `/api/auth/profile`) with Zod validation, centralized error handling (`errorHandler.js`), and rate limiting (`authLimiter`, `apiLimiter`).
  - Implemented ownership-scoped REST endpoints for `/api/companies`, `/api/leads`, `/api/campaigns`, `/api/outreach`, `/api/follow-ups`, `/api/conversations`, `/api/activity`, `/api/agent/*`, `/api/dashboard/overview`, and DB-aware `/api/health`.
  - Wired all frontend pages (`LoginPage`, `RegisterPage`, `ProtectedRoute`, `AuthContext`, `AppStateContext`, and all 12 Phase 2 workspace routes) to live PostgreSQL APIs, removing local `demoData.js` and persisting mutations cleanly across browser reloads and backend restarts.
  - Verified API protection, ownership isolation, client production build, secret hygiene, headless Chrome E2E flows, and browser UI verification with zero console/page/5xx errors.
- **Important Decisions:**
  - Hosted **Supabase PostgreSQL** replaces local PostgreSQL while keeping **Prisma ORM (`6.19.3`)** and **Express custom JWT HttpOnly cookie authentication** (no Supabase JS client or Supabase Auth).
  - Supabase Session Pooler (`:5432`) is used for both pooled runtime connections and Prisma migrations/seeding after confirming `:6543` transaction pooler handshake incompatibility in this environment.
- **Known Issues:** None (Phase 3 complete; Gemini AI, web research, Gmail OAuth/sending, and Redis/BullMQ remain deferred to Phases 4–8).

---

## Phase 4 — AI Lead Research & Intelligence Engine

- **Status:** Completed
- **Features Completed:**
  - Integrated official Google Gen AI Node SDK (`@google/genai`) strictly on the backend (`server/src/services/ai/gemini.service.js`) using `GEMINI_API_KEY`, `GEMINI_MODEL` (`gemini-3.5-flash-lite`), timeouts, bounded backoff retries, structured OpenAPI `responseSchema` JSON output, and Zod validation (`server/src/validators/research.validator.js`).
  - Built SSRF-guarded official website collector (`server/src/services/research/providers/websiteFetcher.js`) blocking private/loopback/metadata IPs and sanitizing untrusted HTML/script content, paired with replaceable web search provider abstraction (`searchProvider.js` supporting `none`, `tavily`, `serper`, `brave`, `gemini_grounding`) and `researchCollector.js`.
  - Built configurable ICP qualification and explainable Lead Scoring engine (`scoringEngine.js`, `icp.service.js`), cleanly separating **ICP Fit**, weighted **Lead Score (0–100)**, and **Evidence Confidence (`HIGH`/`MEDIUM`/`LOW`)**.
  - Extended `server/prisma/schema.prisma` with `IcpProfile`, `ResearchReport`, `ResearchSource`, and enums `ResearchJobStatus`, `ResearchSourceType`, `ConfidenceLevel`, `IcpFitClassification`; applied Supabase migration `20261202100354_phase4_research_engine`.
  - Exposed protected, ownership-scoped, rate-limited (`researchAiLimiter`) endpoints under `/api/research/*` and `/api/icp/*` supporting non-blocking job execution, stage tracking (`PENDING`, `COLLECTING_INFO`, `ANALYZING`, `COMPLETED`, `FAILED`), duplicate active job prevention, history retrieval, re-runs, and report deletion.
  - Integrated `ResearchReportPanel.jsx` and `IcpConfigModal.jsx` into `ResearchPage.jsx`, `LeadsPage.jsx`, `LeadTable.jsx`, and `LeadDetailsDrawer.jsx`, plus live backend Gemini status on `SettingsPage.jsx` and `SystemHealthPage.jsx`.
- **Important Decisions:**
  - `GEMINI_MODEL` defaults to `gemini-3.5-flash-lite` after live key testing confirmed `gemini-2.5-flash` deprecated (`404`) and `gemini_grounding` free-tier search quota restricted (`429`).
  - External third-party web search defaults to explicit `RESEARCH_SEARCH_PROVIDER=none` while official website fetching operates live with zero extra keys; adding `TAVILY_API_KEY`, `SERPER_API_KEY`, or `BRAVE_SEARCH_API_KEY` activates third-party web search seamlessly without altering AI analysis or UI code.
  - Persisting Phase 4 reports uses atomic Prisma batch `$transaction([...])` queries to avoid interactive transaction timeouts (`P2028`) on hosted Supabase connections.
- **Known Issues / Limitations:** External web search (`RESEARCH_SEARCH_PROVIDER=none`) awaits an optional third-party search key (`TAVILY_API_KEY`, `SERPER_API_KEY`, or `BRAVE_SEARCH_API_KEY`) for multi-domain search citations beyond official company websites. Gmail integration and autonomous outreach remain deferred to later phases.

---

## Phase 5 — Autonomous Lead Discovery & Intelligent Qualification

- **Status:** Completed
- **Features Completed:**
  - Extended `server/prisma/schema.prisma` with `DiscoveryJob`, `DiscoveredProspect`, `DiscoveryJobStatus`, `DiscoveryProspectStatus`, and `Company.normalizedDomain`; applied Supabase migration `20261203131407_phase5_lead_discovery`.
  - Extended `server/prisma/schema.prisma` for Lead Qualification & Intelligence: added `LeadPriority` enum (`HIGH_PRIORITY`, `MEDIUM_PRIORITY`, `LOW_PRIORITY`), `Lead.priorityLevel`, `Lead.lastQualifiedAt`, `IcpProfile.businessRequirements`, `IcpProfile.customerPainPoints`, `IcpProfile.qualificationWeights`, and `LeadQualification` history model (`lead_qualifications`); applied Supabase migration `20261203151516_phase5_lead_qualification_intelligence`.
  - Extended replaceable `searchProvider.js` with `discoverCompanies(...)`, enhanced `websiteFetcher.js` to capture explicitly published site `mailto:` contacts without fabrication, and built `discoveryCollector.js` enforcing live SSRF-safe official website verification before persisting any candidate.
  - Added server-side Gemini qualification (`suggestCandidateDomainsWithGemini`, `qualifyDiscoveredCompanyWithGemini`, and `evaluateLeadAgainstIcpWithGemini`) returning separated `verifiedFacts` / `assumptions` / `missingInformation` alongside business opportunities, ICP rationale, and recommended next action.
  - Implemented deterministic 5-factor Lead Scoring Engine (`scoringEngine.js`: `evaluateLeadQualificationScore`, `computeEvidenceCompletenessScore`, `classifyLeadPriority`) combining `industryRelevance`, `companySize`, `locationRelevance`, `businessProblemAlignment`, and backend `evidenceCompleteness` into transparent `0–100` scores and priority tiers (`High: 80–100`, `Medium: 60–79`, `Low: 0–59`).
  - Implemented ownership-scoped, rate-limited `/api/discovery/*` APIs plus `/api/icp`, `POST /api/leads/:id/qualify`, `GET /api/leads/:id/qualifications`, and `GET /api/leads?priority=...&sort=priority_desc|priority_asc`.
  - Built `/discovery` (`DiscoveryPage.jsx`), `/icp` (`IcpConfigPage.jsx` with weighted scoring rules & priority tier guide), `LeadPriorityBadge.jsx`, `LeadQualificationPanel.jsx`, and extended `LeadsPage.jsx`, `LeadFilters.jsx`, `LeadTable.jsx`, and `LeadDetailsDrawer.jsx`.
- **Important Decisions:**
  - Zero contact details are ever fabricated; discovered companies without published site emails save cleanly at the buying-team level (`email: null`) or allow optional verified user entry before saving.
  - Unreachable or unverified domains with zero live public HTML/search sources are discarded cleanly during discovery rather than falling back to mock entries.
- **Known Issues:** Optional third-party web search (`RESEARCH_SEARCH_PROVIDER`) remains set to `none` until an external API key (`TAVILY_API_KEY`, `SERPER_API_KEY`, or `BRAVE_SEARCH_API_KEY`) is configured.

---

## Phase 6 — Autonomous Sales Intelligence & Outreach

- **Status:** Completed
- **Features Completed:**
  - Applied Supabase migration `20261203164200_phase6_sales_intelligence_outreach`: added `GmailConnection` model, `OutreachEmailType`, `DeliveryStatus`, `GmailConnectionStatus`, `CampaignStatus.PENDING_APPROVAL`, `OutreachStatus` (`APPROVED`, `REJECTED`, `BOUNCED`), `FollowUpStatus` (`PENDING_APPROVAL`, `APPROVED`), `ReplyClassification.NEEDS_MORE_INFO`, approval/Gmail/opt-out tracking fields on `OutreachEmail`, `FollowUp`, `Lead`, `Conversation`, and `ConversationMessage`.
  - Built AES-256-GCM encryption utility (`server/src/utils/crypto.js`) and Gmail OAuth 2.0 service (`server/src/services/gmail/gmail.service.js`, `/api/gmail/*`) supporting OAuth state validation, encrypted token storage, automatic token refresh, disconnect cleanup, duplicate-safe MIME dispatch, and thread/bounce sync.
  - Added Gemini personalized email generation (`generatePersonalizedEmailWithGemini`) citing verified facts vs. explicit assumptions (`POST /api/outreach/generate`), explicit approval/rejection gates (`POST /api/outreach/:id/approve`, `POST /api/outreach/:id/reject`), approval invalidation on content edit, and duplicate-safe Gmail dispatch (`POST /api/outreach/:id/send`).
  - Extended Campaign Management (`POST /api/campaigns/:id/leads`, `POST /api/campaigns/:id/generate-emails`), preventing automatic activation on create and tracking per-lead outreach progress.
  - Built persistent Follow-up Engine (`POST /api/follow-ups/schedule-unreplied`, `POST /api/follow-ups/:id/approve`, `POST /api/follow-ups/:id/send`, `POST /api/follow-ups/process-due`) with duplicate sequence prevention, strict approval gates, and auto-cancellation on reply or opt-out.
  - Built AI Email Response Intelligence (`POST /api/conversations/ingest`, `POST /api/conversations/:id/classify`, `POST /api/conversations/sync-gmail`, `POST /api/leads/:id/opt-out`) classifying replies across 6 intent classes, drafting operator-only suggested replies, and enforcing `SUPPRESSED` opt-out compliance.
  - Extended real DB analytics (`dashboard.service.js`, `DashboardPage.jsx`, `AnalyticsPage.jsx`) and upgraded `SettingsPage.jsx`, `CampaignsPage.jsx`, `OutreachPage.jsx`, `FollowUpsPage.jsx`, and `InboxPage.jsx`.
- **Important Decisions:**
  - Gmail OAuth client credentials (`GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REDIRECT_URI`) and `TOKEN_ENCRYPTION_KEY` are strictly server-only; tests verify OAuth, refresh, send, bounce, and disconnect cleanly with mocked Google OAuth/Gmail API responses while manual Google Cloud OAuth setup is documented in `docs/DEVELOPMENT.md`.
- **Known Issues / Manual Steps Pending:** Real Google Cloud Gmail OAuth credentials are not yet configured in local `server/.env`.

---

## Phase 7 — Follow-ups & Reply Intelligence

- **Status:** Completed
- **Features Completed:**
  - Applied Supabase migrations `20261204134500_phase7_followups_reply_intelligence` and `20261204211000_phase7_execution_logs_retries`: added `OBJECTION` to `ReplyClassification`, `objectionTopic` and `outOfOfficeUntil` on `Conversation`, retry/error columns on `FollowUp` (`attemptCount`, `maxAttempts`, `nextRetryAt`, `lastAttemptAt`, `lastError`), `FollowUpExecution` (`follow_up_executions`), and `OrchestrationRun` (`orchestration_runs`) models + status enums.
  - Built DB-backed background reply monitor and sequence orchestrator (`server/src/jobs/phase7Scheduler.js`, started in `server.js`) with overlap locking, clean shutdown, startup crash/restart recovery (`recoverSchedulerOnStartup()`), `ENABLE_BACKGROUND_SCHEDULER` / `SCHEDULER_INTERVAL_MS` config, persisted `GET /api/follow-ups/orchestration-status`, `GET /api/follow-ups/executions`, and `POST /api/follow-ups/orchestrate`.
  - Extended `followups.service.js`, `outreach.service.js`, `leads.service.js`, and `gemini.service.js`: atomic approval transactions across `FollowUp` & `OutreachEmail`, persisted exponential-backoff retry handling (`RETRY_SCHEDULED` / `FAILED` / `SENT` execution logs, cooldown & duplicate guards), `ConversationMessage` history injection (`<CONVERSATION_HISTORY>`) into AI follow-up drafts, and automatic follow-up cancellation on reply, opt-out, or lead transition to `SUPPRESSED`, `UNQUALIFIED`, or `CLOSED`.
  - Enhanced Gemini reply intelligence (`gemini.service.js`, `conversations.service.js`) to classify `OBJECTION` (extracting `objectionTopic` with consultative drafts) and `OUT_OF_OFFICE` (extracting `outOfOfficeUntil` return dates) while cancelling automatic follow-ups cleanly.
  - Added `POST /api/conversations/:id/draft-reply` (queues Inbox replies into the Outreach approval queue) and `POST /api/conversations/:id/reschedule-followup` (defers post-OOO follow-ups cleanly for operator approval).
  - Upgraded `FollowUpsPage.jsx`, `FollowUpDetails.jsx`, `InboxPage.jsx`, `ConversationView.jsx`, `ReplyClassificationBadge.jsx`, and `AgentPage.jsx` with Orchestrator telemetry, retry & execution history panels, `Objection` & OOO badges, and human-gated Inbox-to-Outreach actions.
- **Important Decisions:**
  - In-process `setInterval` DB-backed orchestrator provides immediate zero-dependency background monitoring on Supabase PostgreSQL while leaving Redis + BullMQ distributed workers deferred to Phase 8.
  - Automated orchestration NEVER dispatches unapproved follow-up drafts or sends replies automatically without explicit operator approval.
- **Known Issues:** Background Gmail reply polling activates automatically once real Google Cloud OAuth credentials (`GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`) are connected per user in `server/.env`.

---

## Phase 8 — Autonomous Agent Orchestration & Bounded Autonomy

- **Status:** Completed
- **Features Completed:**
  - Applied Supabase migration `20261208214800_phase8_autonomous_orchestration`: added `AgentAutonomyMode`, `AgentRunStatus`, `AgentRunTrigger`, `AgentTaskType`, `AgentTaskStatus`, Phase 8 policy/budget/circuit-breaker columns on `AgentConfiguration`, and `AgentRun` (`agent_runs`), `AgentTask` (`agent_tasks`), and `AgentDailyUsage` (`agent_daily_usages`) models.
  - Built bounded permission & safety engine (`server/src/services/agent/policyEngine.js`) enforcing kill switch (`STOPPED`), `PAUSED` scheduler blocks, timezone-aware `workingHours`, circuit-breaker error streaks (`pauseOnErrorStreak`), lead opt-out/suppression checks, daily budgets, and non-bypassable human approval for external email sending.
  - Built atomic daily budget & AI token metering (`server/src/services/agent/usageBudget.service.js`, `gemini.service.js` usage capture) enforcing `dailyLeadLimit`, `dailyEmailLimit`, `dailyAiCallLimit`, `dailyActionLimit`, and `dailyTokenBudget`.
  - Built multi-wave bounded orchestrator (`server/src/services/agent/agentOrchestrator.service.js`) coordinating reply monitoring, company research, ICP lead qualification, optional verified prospect discovery, campaign attachment, and `PENDING_APPROVAL` outreach/follow-up drafting with `idempotencyKey` deduplication, exponential-backoff retries, startup crash recovery (`recoverAgentRunsOnStartup`), and unified `phase7Scheduler.js` ticks.
  - Added ownership-scoped endpoints under `/api/agent/*`: `/lifecycle`, `/monitor`, `/usage`, `/runs`, `/runs/:runId`, `/runs/:runId/cancel`, `/tasks`, `/tasks/:taskId/retry`, and extended `/config`.
  - Upgraded `AgentPage.jsx`, `AgentStatusCard.jsx`, `DashboardPage.jsx`, `CampaignDetails.jsx`, `ActivityPage.jsx`, `AppStateContext.jsx`, `mappers.js`, and `workspaceService.js` to replace all simulated placeholders with real-time orchestration telemetry, daily usage meters, task execution & retry tables, and campaign autonomous triggers.
- **Important Decisions:**
  - PostgreSQL-backed `AgentRun` / `AgentTask` orchestration with idempotency keys, circuit breakers, and startup recovery fulfills Phase 8 without requiring an external Redis/Docker daemon (`redis-cli` / Docker not installed on workstation).
  - Unconfigured local Gmail OAuth (`gmailConfigured: false`) safely queues human-gated outreach/follow-up tasks (`AWAITING_APPROVAL`) without attempting fake live Gmail dispatches.
- **Known Issues:** Background Gmail reply polling and approved email delivery require configuring real Google Cloud OAuth credentials in backend `server/.env`.

---

## Phase 9 — Testing, Security, Monitoring & Reliability

- **Status:** Pending
- **Features Completed:** None yet.
- **Outstanding Tasks:**
  - Add automated unit/integration/E2E test suites, security hardening (rate limiting, Helmet, audit logs), telemetry, and failure recovery testing.
- **Important Decisions:** `server/src/app.js` was decoupled from `server/src/server.js` in Phase 1 to simplify HTTP integration tests.
- **Known Issues:** None.

---

## Phase 10 — Deployment, Production & Launch

- **Status:** Pending
- **Features Completed:** None yet.
- **Outstanding Tasks:**
  - Configure production builds, containerization/CI-CD, hosted PostgreSQL/Redis, secrets management, health probes, and launch checklist.
- **Important Decisions:** Deferred to Phase 10.
- **Known Issues:** None.
