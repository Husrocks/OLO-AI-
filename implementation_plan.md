# Implementation Plan — AI Call Screener (OLO)

## What We're Building

An **on-premises intelligent auto-dialer** for Pakistani call centers.  
Plugs into RingCentral → filters every call with AMD → agents only ever speak to real humans.

---

## Confirmed Tech Stack

### Backend
| Layer | Technology | Reason |
|---|---|---|
| **Runtime** | Node.js 20 LTS + TypeScript | Type-safe, same language as frontend, great RC SDK support |
| **HTTP Framework** | Fastify | 2× faster than Express, built-in schema validation, plugin system |
| **Real-time** | Socket.io | Rooms per agent, auto-reconnect — critical on office LAN |
| **Call Queue** | BullMQ + Redis | Durable job queue — dials survive backend restarts, retry logic built-in |
| **ORM** | Prisma | Type-safe DB queries, auto-generated types, migration system |
| **Database** | PostgreSQL 15+ | Multi-PC capable, robust |
| **Calling** | RingCentral RingOut API + Long Polling | On-premises, no public URL needed |
| **AMD** | RingCentral Built-in | Free, included |
| **Fallback AI** | OpenAI Whisper + GPT-4o | Phase 1.5 only, ~$0.006/call |

### Frontend
| Layer | Technology | Reason |
|---|---|---|
| **Framework** | React 18 + Vite + TypeScript | Fast builds, type-safe |
| **Styling** | Tailwind CSS | Utility-first, fast |
| **State** | Zustand | Lightweight, no Redux boilerplate |
| **Real-time** | Socket.io-client | Matches backend |
| **Charts** | Recharts | Manager dashboard graphs |
| **HTTP** | Axios | API calls to Fastify backend |

---

## Resolved Assumptions

| Question | Decision |
|---|---|
| Database | **PostgreSQL** |
| RC credentials | **Ready** — can start Week 1 RC integration immediately |
| Frontend | **React 18 + Vite + TypeScript + Tailwind + Zustand + Socket.io-client + Recharts** |
| Backend | **Node.js + Fastify + TypeScript + BullMQ + Redis + Prisma** |
| Deployment scale | **Demo-first** — build for 1–15 agents, don't over-engineer |
| Dev machine | **Windows 10/11, Node.js + Redis required** |

---

## How the Stack Fits Together

```
Agent Browser ──────► Fastify HTTP API ──────► PostgreSQL (via Prisma)
     │                      │
     │ Socket.io             │ BullMQ Jobs
     │                      ▼
     └──────────────── Redis (BullMQ queue)
                            │
                       Dialer Worker
                            │
                      RingCentral API
                      (RingOut + Long Poll)
                            │
                       AMD Events arrive
                            │
                  Human? → Socket.io → Agent
                  Not Human? → Hangup → Next job
```

**Why BullMQ + Redis for the dialer loop?**
- Each dial is a **job** in a queue. If the server restarts mid-campaign, jobs are not lost — Redis persists them.
- Built-in retry with backoff for RC rate limit (429) errors — no manual retry logic needed.
- Easy pause/resume/stop by pausing the BullMQ queue — no state machine to manage.
- Rate limiting per queue (2–3 second gap between dials) is a native BullMQ feature.

---

## Project Structure

```
e:\OLO\
├── backend/
│   ├── src/
│   │   ├── index.ts                   # Fastify app entry point, plugin registration
│   │   ├── config.ts                  # env vars via dotenv + zod validation
│   │   ├── prisma/
│   │   │   └── schema.prisma          # All table definitions
│   │   ├── routes/
│   │   │   ├── leads.ts               # POST /leads/upload, GET /leads, PATCH /leads/:id/disposition
│   │   │   ├── agents.ts              # POST /agents, GET /agents, PATCH /agents/:id/status
│   │   │   ├── dialer.ts              # POST /dialer/start|pause|stop, GET /dialer/status
│   │   │   └── dashboard.ts           # GET /dashboard/stats, GET /dashboard/session
│   │   ├── dialer/
│   │   │   ├── dialerQueue.ts         # BullMQ queue definition + job types
│   │   │   ├── dialerWorker.ts        # BullMQ worker — processes one dial job at a time
│   │   │   ├── amdHandler.ts          # AMD result branch: human → alert | non-human → hangup
│   │   │   └── callControl.ts         # RingOut, hangup, call state — RC API calls
│   │   ├── integrations/
│   │   │   ├── ringcentral.ts         # RC SDK wrapper (OAuth token, RingOut, Long Polling)
│   │   │   └── openaiCallack.ts       # Whisper + GPT-4o fallback (Phase 1.5)
│   │   ├── socket/
│   │   │   └── socketServer.ts        # Socket.io server, agent rooms, manager room
│   │   ├── lib/
│   │   │   ├── prismaClient.ts        # Singleton Prisma client
│   │   │   ├── redisClient.ts         # IORedis singleton for BullMQ
│   │   │   └── excelParser.ts         # xlsx → lead array (multer + exceljs)
│   │   └── types/
│   │       └── index.ts               # Shared TypeScript types
│   ├── prisma/
│   │   ├── schema.prisma              # Prisma schema (source of truth)
│   │   └── migrations/               # Auto-generated migration files
│   ├── package.json
│   ├── tsconfig.json
│   └── .env                           # Never committed
│
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── AgentScreen.tsx        # Screening state + LIVE HUMAN alert
│   │   │   ├── Dashboard.tsx          # Manager live ops view
│   │   │   └── Setup.tsx              # RC credentials + agent registration
│   │   ├── components/
│   │   │   ├── AlertBanner.tsx        # 🔴 LIVE HUMAN PICK UP NOW (full screen, pulsing)
│   │   │   ├── ScreeningStatus.tsx    # 🔵 SCREENING CALLS... status card
│   │   │   ├── LeadQueueTable.tsx     # Leads table with status badges
│   │   │   ├── StatsPanel.tsx         # 4 KPI cards (live via Socket.io)
│   │   │   ├── AgentRow.tsx           # Per-agent stats row in manager view
│   │   │   └── DispositionButtons.tsx # 4 post-call outcome buttons
│   │   ├── store/
│   │   │   ├── dialerStore.ts         # Zustand: queue counts, dialer status
│   │   │   └── agentStore.ts          # Zustand: current alert, call state
│   │   ├── hooks/
│   │   │   └── useSocket.ts           # Socket.io-client connection + typed events
│   │   ├── lib/
│   │   │   └── api.ts                 # Axios instance pointing to Fastify backend
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── index.html
│   ├── vite.config.ts
│   ├── tailwind.config.ts
│   └── package.json
│
├── MEMORY.md                          # Project memory (commands, gotchas)
├── PRD.md
└── Design.md
```

---

## Prisma Schema (Source of Truth for DB)

```prisma
// backend/prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Lead {
  id          Int       @id @default(autoincrement())
  name        String?
  phoneNumber String    @unique
  company     String?
  notes       String?
  status      LeadStatus @default(PENDING)
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
  callLogs    CallLog[]
}

model CallLog {
  id           Int       @id @default(autoincrement())
  lead         Lead      @relation(fields: [leadId], references: [id])
  leadId       Int
  agent        Agent?    @relation(fields: [agentId], references: [id])
  agentId      Int?
  sessionId    String?
  amdResult    String?
  callDuration Int?
  disposition  String?
  callbackTime DateTime?
  calledAt     DateTime  @default(now())
}

model Agent {
  id        Int         @id @default(autoincrement())
  name      String
  extension String
  rcUserId  String?
  status    AgentStatus @default(OFFLINE)
  callLogs  CallLog[]
}

model DialerSession {
  id          Int       @id @default(autoincrement())
  startedAt   DateTime  @default(now())
  endedAt     DateTime?
  totalDialed Int       @default(0)
  humansFound Int       @default(0)
}

enum LeadStatus {
  PENDING
  DIALING
  VOICEMAIL
  BUSY
  NO_ANSWER
  DISCONNECTED
  HUMAN_DETECTED
  INTERESTED
  CALLBACK
  DNC
  JUNK
}

enum AgentStatus {
  OFFLINE
  READY
  ON_CALL
}
```

---

## 4-Week Phased Task Breakdown

### WEEK 1 — Backend Foundation + RingCentral Core

**Goal:** RC auth works, can make a real call from TypeScript, receive AMD event, hang up.

#### Backend Foundation
- `[ ]` **T01** — Init monorepo: `backend/` with Fastify + TypeScript (`tsup` for build), `.env` template, `tsconfig.json`, `package.json` scripts (`dev`, `build`, `start`)
- `[ ]` **T02** — Prisma setup: `prisma init`, write full `schema.prisma`, run `npx prisma migrate dev --name init`, generate client
- `[ ]` **T03** — Redis setup: install Redis for Windows (via WSL2 or Redis Windows port), verify connection, create `redisClient.ts` singleton
- `[ ]` **T04** — Config validation: `zod` schema in `config.ts` that validates all env vars on startup — crash with clear error if any missing

#### RingCentral Integration
- `[ ]` **T05** — RC OAuth2 Password Flow: `ringcentral.ts` — authenticate with Client ID/Secret/Username/Password, store token, auto-refresh before expiry
- `[ ]` **T06** — RingOut API call: `POST /restapi/v1.0/account/~/extension/~/ring-out` — make 1 real test call from TypeScript, log call session ID
- `[ ]` **T07** — Long Polling subscription: subscribe to `TelephonySession` events, poll loop every 2 seconds, parse and log all events
- `[ ]` **T08** — AMD event receiver: extract `amdResult` from event payload, log to console (Human / Voicemail / Busy / NoAnswer / Disconnected)
- `[ ]` **T09** — Hangup API: `DELETE /restapi/v1.0/account/~/telephony/sessions/{sessionId}` — terminate a live call from code

> **Week 1 checkpoint:** `ts-node src/test-dial.ts` → makes 1 real call → console logs AMD result → hangs up. No queue, no UI.

---

### WEEK 2 — BullMQ Dialer Loop + Socket.io

**Goal:** Full dialing loop running via BullMQ jobs. Agent browser receives real-time alert.

#### BullMQ Dialer Queue
- `[ ]` **T10** — `dialerQueue.ts`: define BullMQ `Queue` (`dialer-queue`), job type `{ leadId, phoneNumber, agentId }`, rate limit 1 job per 2-3 seconds
- `[ ]` **T11** — `dialerWorker.ts`: BullMQ `Worker` processes one job — RingOut → poll for AMD event → branch: Human or non-human — mark lead status in Prisma — write CallLog
- `[ ]` **T12** — AMD handler in worker: Human → emit Socket.io `live_human` to agent room | Voicemail/Busy/NoAnswer → call RC hangup → job done
- `[ ]` **T13** — Dialer control routes: `POST /dialer/start` (enqueue all pending leads as BullMQ jobs) | `/pause` (pause BullMQ queue) | `/stop` (drain + obliterate queue) | `GET /dialer/status`
- `[ ]` **T14** — Lead locking: Prisma `updateMany` with `WHERE status = PENDING` + set `DIALING` atomically — prevents double-dial in multi-worker scenarios

#### Socket.io Real-Time
- `[ ]` **T15** — `socketServer.ts`: Socket.io mounted on Fastify HTTP server, agent connects with `socket.join(agentId)`, manager connects with `socket.join('manager')`
- `[ ]` **T16** — Human detected → `io.to(agentId).emit('live_human', { name, phoneNumber, company, notes, sessionId })` from inside BullMQ worker
- `[ ]` **T17** — Dashboard broadcast: `setInterval` every 5 seconds → query Prisma for live counts → `io.to('manager').emit('stats_update', stats)`

> **Week 2 checkpoint:** `POST /dialer/start` → BullMQ enqueues 3 test leads → worker dials each → agent browser console logs `live_human` event with real data.

---

### WEEK 3 — Frontend: Agent Screen + Excel Import

**Goal:** Working UI. Agent screen functional. Manager can upload leads.

#### Frontend Scaffold
- `[ ]` **T18** — Vite scaffold: `npm create vite@latest frontend -- --template react-ts`, install Tailwind, Zustand, Socket.io-client, Axios, Recharts, React Router v6
- `[ ]` **T19** — `useSocket.ts` hook: Socket.io-client connects to `http://192.168.1.x:3000`, typed events (`live_human`, `stats_update`, `queue_empty`), auto-reconnect
- `[ ]` **T20** — Zustand stores: `agentStore` (alertActive, currentLead, waitSeconds) + `dialerStore` (status, queueCounts, agentList)

#### Agent Screen
- `[ ]` **T21** — `ScreeningStatus.tsx`: 🔵 dark card — "SCREENING CALLS…" + live counts (dialed, humans, queue remaining) fed from `dialerStore`
- `[ ]` **T22** — `AlertBanner.tsx`: 🔴 full-screen takeover — "LIVE HUMAN — PICK UP NOW" pulsing red border, lead name/number/company/notes, live wait timer (counts up from 0)
- `[ ]` **T23** — `DispositionButtons.tsx`: 4 buttons after call ends — Interested ✅ / Callback 📅 / Not Interested ❌ / No Engagement 👻 → `PATCH /leads/:id/disposition`
- `[ ]` **T24** — `AgentScreen.tsx` page: state machine — `idle` → `screening` (on dialer start) → `live_human` (on socket event) → `disposition` (on call end) → back to `screening`

#### Excel Import
- `[ ]` **T25** — Backend `POST /leads/upload`: multipart form with `@fastify/multipart`, parse `.xlsx`/`.csv` with `exceljs`, auto-detect columns (Name/Phone/Company/Notes), flag duplicate phone numbers, bulk `createMany` via Prisma
- `[ ]` **T26** — Frontend file upload: drag-and-drop or browse, preview parsed rows in table (name, number, company), "Import X leads" confirm button
- `[ ]` **T27** — `LeadQueueTable.tsx`: paginated table of all leads, status badge color-coded (pending=grey, dialing=blue, voicemail=yellow, human=green, dnc=red)

> **Week 3 checkpoint:** Upload Excel → leads in DB → `POST /dialer/start` → agent screen switches to SCREENING → AMD fires human → banner appears with real lead name/number.

---

### WEEK 4 — Manager Dashboard + Polish

**Goal:** Full MVP — manager has full visibility. System is demo-ready.

#### Manager Dashboard
- `[ ]` **T28** — `StatsPanel.tsx`: 4 KPI cards (Total Dialed / Humans Found / Calls Live / Queue Left) — values from Zustand `dialerStore`, updated via `stats_update` Socket.io event
- `[ ]` **T29** — `AgentRow.tsx` + agent table: Name / Dialed / Humans / Interested / Status badge (READY / ON CALL / OFFLINE) — live status from Socket.io
- `[ ]` **T30** — Recharts bar chart: calls-per-hour for current session — `GET /dashboard/session` returns hourly buckets from `call_logs.calledAt`
- `[ ]` **T31** — Dialer controls UI: Start / Pause / Stop buttons + call gap slider (2–10 seconds, updates BullMQ rate limiter) + outgoing RC number display

#### Config + Agent Setup
- `[ ]` **T32** — `Setup.tsx` page: RC credentials form → `POST /config/validate` → backend test-calls RC `/account` endpoint → shows ✅ or ❌ with error message
- `[ ]` **T33** — Agent registration: name + RC extension → `POST /agents` → creates DB record → generates agent URL `http://192.168.1.x:5173/agent/{id}` shown as QR code

#### Hardening
- `[ ]` **T34** — Error handling: RC 429 → BullMQ auto-retry with exponential backoff (3 attempts, 5/15/30s delays). RC token expiry → refresh in `ringcentral.ts` interceptor. Queue empty → `io.to('manager').emit('queue_empty')` toast in UI
- `[ ]` **T35** — MEMORY.md: write project memory — exact `npm` commands, Redis start command on Windows, Prisma migration commands, RC API quirks found during dev
- `[ ]` **T36** — End-to-end demo run: upload real 20-lead Excel, start dialer, full flow (screening → human → banner → disposition → logged in DB → next dial)

> **Week 4 checkpoint:** Full demo-ready. Manager dashboard live. Agents get full-screen alerts. Dispositions in PostgreSQL. Call log exportable.

---

## Phase 1.5 (Week 5 — After Demo)

- GPT-4 fallback AMD layer (Whisper → transcript → classify → override AMD result)
- Excel export of call log (`GET /dashboard/export.csv`)
- Callback scheduling (BullMQ delayed job: re-enqueue lead at scheduled time)

---

## Architecture Decisions

| Decision | Choice | Reason |
|---|---|---|
| **Dialer loop** | BullMQ Worker (not `setInterval`) | Jobs survive restarts, built-in retry, native rate limiting |
| **Queue rate limit** | BullMQ `limiter: { max: 1, duration: 2500 }` | Enforces 2.5s between dials without manual timer logic |
| **Lead locking** | Prisma atomic `updateMany` (PENDING → DIALING) | Prevents double-dial if ever multiple workers run |
| **WebSocket library** | Socket.io (not raw WS) | Rooms per agent, auto-reconnect — essential on office LAN |
| **DB migrations** | Prisma Migrate | Versioned, reversible, matches Prisma schema exactly |
| **Token refresh** | RC token interceptor in `ringcentral.ts` | Transparent, no caller needs to handle 401 |
| **Frontend routing** | React Router v6 | `/agent/:id` → AgentScreen, `/dashboard` → Manager, `/setup` → Config |
| **Build tool** | `tsup` for backend, `vite` for frontend | Fast TS compilation, no webpack config |

---

## Environment Variables

```env
# RingCentral
RC_CLIENT_ID=
RC_CLIENT_SECRET=
RC_USERNAME=
RC_PASSWORD=
RC_SERVER=https://platform.ringcentral.com
RC_OUTGOING_NUMBER=+1xxxxxxxxxx

# Database
DATABASE_URL=postgresql://postgres:password@localhost:5432/callscreener

# Redis (BullMQ)
REDIS_HOST=localhost
REDIS_PORT=6379

# App
PORT=3000
FRONTEND_URL=http://localhost:5173

# OpenAI (Phase 1.5 only)
OPENAI_API_KEY=
```

---

## Dev Commands (For MEMORY.md)

```bash
# Backend
cd backend
npm install
npx prisma migrate dev --name init     # Run migrations
npx prisma generate                     # Regenerate client after schema change
npm run dev                             # ts-node-dev watch mode

# Frontend
cd frontend
npm install
npm run dev                             # Vite dev server on :5173

# Redis on Windows (WSL2)
wsl -e redis-server                     # Start Redis inside WSL2
wsl -e redis-cli ping                   # Verify: should return PONG

# Database
npx prisma studio                       # Visual DB browser at localhost:5555
```

---

## What I Need From You Before Starting

> [!IMPORTANT]
> **4 things — confirm these and we build immediately:**

1. **RC credentials exist** — confirm yes (don't paste them — I'll create `.env` and you fill it in)
2. **Your outgoing RC caller ID number** — format: `+12345678900`
3. **A test mobile number** — to make the real call in Week 1 checkpoint
4. **Confirm project root is `e:\OLO\`** — I'll scaffold all folders there

> [!NOTE]
> **Do you have WSL2 installed on Windows?** Redis runs best via WSL2 on Windows. If not, we can use [Redis for Windows (Memurai)](https://www.memurai.com/) as a dev alternative. Production should use Redis via WSL2 or a Linux VM.

---

## Verification Plan

| Phase | How We Verify |
|---|---|
| Week 1 | `ts-node src/test-dial.ts` → real call made → AMD result logged → call hung up |
| Week 2 | `POST /dialer/start` → BullMQ processes 3 test jobs → browser console logs `live_human` |
| Week 3 | Upload Excel → leads in Prisma Studio → agent UI shows correct banner with real data |
| Week 4 | Manager sees live Recharts graph + per-agent table matching `call_logs` in DB |

---

## Open Risks (From PRD — Monitored)

| Risk | Status | Mitigation |
|---|---|---|
| RC AMD accuracy in Pakistan | 🟡 Unknown until Week 1 | GPT-4 fallback in Phase 1.5 |
| RC plan doesn't include API | 🟡 Verify with credentials Week 1 | Check RC plan tier |
| RC rate limits hit | 🟡 BullMQ limiter enforced from Day 1 | Configurable gap, auto-retry |
| Redis not available on client PC | 🟡 New dependency vs Python plan | Use Memurai on Windows for on-premises |
| Agent doesn't pick up fast | 🟡 UX + training | Full-screen red banner + browser audio alert |
