# Project Memory — AI Call Screener (OLO)
> Auto-maintained by agent sessions. Do not edit the format — add entries under the correct category.

## Commands — 2026-08-09

### Backend (Node.js + Fastify)
- Dev server: `cd backend && npm run dev`
- Build: `cd backend && npm run build`
- Prisma migrate: `npx prisma migrate dev --name <migration-name>`
- Prisma regenerate client: `npx prisma generate` (run after every schema.prisma change)
- Prisma visual browser: `npx prisma studio` (opens localhost:5555)

### Frontend (React + Vite)
- Dev server: `cd frontend && npm run dev` (runs on :5173)
- Build: `cd frontend && npm run build`

### Redis (Windows)
- Start via WSL2: `wsl -e redis-server`
- Verify: `wsl -e redis-cli ping` → should return PONG
- Alternative if no WSL2: Memurai (Redis for Windows) from memurai.com

### Database
- Local PostgreSQL URL: `postgresql://postgres:password@localhost:5432/callscreener`
- Run migrations: `npx prisma migrate dev`

## Gotchas — 2026-08-09

- Design.md in e:\OLO\ is for a DIFFERENT project (WattVision — Bolivian electricity monitor). Ignore it for this project.
- RingCentral Long Polling requires no public URL — do NOT attempt webhook setup for on-premises
- RC OAuth2 uses Password Flow (not Authorization Code) — no redirect URL needed
- RC rate limit: enforce 2–3 second gap between RingOut calls or you get 429 errors
- After every `schema.prisma` change: run BOTH `prisma migrate dev` AND `prisma generate`
- BullMQ requires Redis — backend will not start without Redis running

## Conventions — 2026-08-09

- Monorepo: `e:\OLO\backend\` and `e:\OLO\frontend\` — separate package.json each
- Backend port: 3000 (Fastify + Socket.io on same port)
- Frontend port: 5173 (Vite dev server)
- Agent URL pattern: `http://192.168.1.x:5173/agent/:id`
- Manager URL: `http://192.168.1.x:5173/dashboard`
- Config URL: `http://192.168.1.x:5173/setup`
- TypeScript strict mode: ON for both backend and frontend
- Named exports everywhere — no default exports

## Architecture — 2026-08-09

- Dialer loop: BullMQ Worker (NOT setInterval) — jobs survive restarts, Redis-backed
- BullMQ rate limiter config: `{ max: 1, duration: 2500 }` — enforces 2.5s between dials
- Lead locking: Prisma atomic `updateMany` PENDING → DIALING before job runs
- Socket.io rooms: each agent joins room named by their `agentId`, manager joins `'manager'`
- Stats broadcast: `setInterval` 5s → query Prisma → `io.to('manager').emit('stats_update')`
- Human detected flow: BullMQ worker → `io.to(agentId).emit('live_human', leadData)`

## External Dependencies — 2026-08-09

- RingCentral: requires RC Office plan or above for API access — verify plan before Week 1 start
- RC AMD: built-in, free — accuracy in Pakistan real calls unknown until first test
- RingOut endpoint: `POST /restapi/v1.0/account/~/extension/~/ring-out`
- Hangup endpoint: `DELETE /restapi/v1.0/account/~/telephony/sessions/{sessionId}`
- Long Poll events: subscribe to `TelephonySession` event type
- OpenAI fallback: Phase 1.5 only — Whisper + GPT-4o, ~$0.006/call

## Open Questions — 2026-08-09 (Pending from User)

- RC credentials: user confirmed they exist — `.env` file not yet created
- Outgoing RC caller ID number: not yet provided (format: +1xxxxxxxxxx)
- Test mobile number for Week 1 dial verification: not yet provided
- WSL2 status on dev machine: not yet confirmed (needed for Redis)
- Project root confirmed as `e:\OLO\`: yes
