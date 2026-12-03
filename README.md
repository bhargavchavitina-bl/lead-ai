# Autonomous B2B AI Lead Generation & Outreach Agent

A production-oriented autonomous B2B AI lead generation and outreach platform built across 10 incremental phases. The platform is designed to discover businesses, research companies, identify AI automation opportunities, qualify leads, send personalized outreach via Gmail, manage follow-ups, classify reply intent, and operate with bounded autonomy and human-in-the-loop controls.

## Technology Stack

### Frontend (`client/`)
- React 19
- Vite
- JavaScript (ES Modules)
- Tailwind CSS v4 (`@tailwindcss/vite`)
- React Router (`react-router-dom`)
- Lucide React (`lucide-react`)
- Recharts (`recharts`)

### Backend (`server/`)
- Node.js
- Express.js
- JavaScript (ES Modules)
- Prisma ORM + Supabase PostgreSQL (`@prisma/client`, `prisma`)
- Custom Authentication (`bcrypt` password hashing + `jsonwebtoken` stored in HttpOnly cookies)
- Validation & Security (`zod`, `cookie-parser`, `express-rate-limit`, `cors`, `dotenv`)
- AI Research & Lead Discovery Engine (`@google/genai`, SSRF-guarded official website collector, pluggable search providers, ICP scoring & duplicate detection)

### Planned in Upcoming Phases
- **Background Infrastructure (Later Phases):** Redis + BullMQ
- **Outreach Integration (Phase 6+):** Gmail API

## Project Structure

```text
lead zap/
├── client/                     # React + Vite frontend
│   ├── src/
│   │   ├── components/         # UI primitives, layout, auth, and domain/research modules
│   │   ├── context/            # AuthContext & DB-backed AppStateContext
│   │   ├── hooks/              # Custom hooks (useHealthCheck)
│   │   ├── pages/              # Auth & Workspace pages (Dashboard, Discovery, Leads, Research, Campaigns, Settings, SystemHealth, etc.)
│   │   ├── services/           # apiClient, authService, healthService, workspaceService
│   │   ├── utils/              # Enum mappers, constants, formatting utilities
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── jsconfig.json
│   ├── package.json
│   └── vite.config.js
│
├── server/                     # Express ES module backend
│   ├── src/
│   │   ├── config/             # Environment and CORS configuration
│   │   ├── controllers/        # HTTP route controllers
│   │   ├── middleware/         # 404 and centralized error handling
│   │   ├── routes/             # Express API routers
│   │   ├── services/           # Business logic services
│   │   ├── utils/              # AppError and logger utilities
│   │   ├── validators/         # Startup environment validation
│   │   ├── app.js              # Express application definition
│   │   └── server.js           # HTTP server entrypoint
│   ├── .env.example
│   └── package.json
│
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DEVELOPMENT.md
│   └── PROJECT_STATUS.md
│
├── .gitignore
├── package.json
└── README.md
```

## Prerequisites

- **Node.js** >= 20 (verified on `v24.16.0`)
- **npm** >= 10 (verified on `11.13.0`)
- **Git**

> Supabase PostgreSQL (`DATABASE_URL`, `DIRECT_URL`), `JWT_SECRET`, and Google Gemini (`GEMINI_API_KEY`) are required in `server/.env` for Phases 3–5. External web search keys (`TAVILY_API_KEY`, `SERPER_API_KEY`, `BRAVE_SEARCH_API_KEY`) remain optional.

## Installation

From the project root:

```bash
npm install
npm run install:all
```

## Environment Setup

Create local `.env` files from the provided examples (never commit `.env` files):

```bash
# Backend
cp server/.env.example server/.env

# Frontend
cp client/.env.example client/.env
```

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for variable details.

## Running the Application

### Database Setup (Supabase PostgreSQL + Prisma)

From `server/`:

```bash
npm run prisma:generate
npm run prisma:migrate
npm run seed
```

### Run Both Services Together (Recommended)
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend: `http://localhost:5000`
- Backend Health Endpoint: `GET http://localhost:5000/api/health`

### Run Backend Only
```bash
npm run dev:server
```
Or in production mode:
```bash
npm run start:server
```

### Run Frontend Only
```bash
npm run dev:client
```

### Build Frontend for Production
```bash
npm run build
```

## Current Development Status

Track progress across all 10 phases in [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md).
