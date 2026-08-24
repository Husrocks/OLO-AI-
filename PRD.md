# Product Requirements Document
# AI Call Screener — On-Premises Edition
**Version:** 1.0
**Status:** Ready for Development
**Target Ship:** 3–4 Weeks (MVP)
**Author:** Product Lead
**Last Updated:** August 2026

---

## Table of Contents

1. [Product Overview](#1-product-overview)
2. [Problem Statement](#2-problem-statement)
3. [User Stories & Use Cases](#3-user-stories--use-cases)
4. [Core Features — MVP](#4-core-features--mvp)
5. [Technical Architecture](#5-technical-architecture)
6. [Data Flow](#6-data-flow)
7. [Success Metrics](#7-success-metrics)
8. [Pricing & Business Model](#8-pricing--business-model)
9. [Competitive Edge](#9-competitive-edge)
10. [Development Roadmap](#10-development-roadmap)
11. [Open Questions & Risks](#11-open-questions--risks)

---

## 1. Product Overview

### What It Is
AI Call Screener is an **on-premises intelligent auto-dialer** built for Pakistani call center agencies. It sits on top of RingCentral — the dialer call centers already use — and adds an AI screening layer that filters every outbound call before it ever reaches a sales agent.

The system dials numbers from an Excel lead queue automatically. When a call connects, it uses RingCentral's built-in AMD (Answering Machine Detection) to classify the answer. If it is a voicemail, busy signal, disconnected number, or no answer — the system silently hangs up and dials the next number. The agent sees nothing. The moment a real human voice is detected, the agent's screen fires a live alert and the call is instantly bridged to them.

The agent only ever speaks to real humans. Every single time.

### Deployment Model
**Fully on-premises.** The backend runs on a local PC or office server inside the call center. Agents connect via local network IP (e.g., `192.168.1.10:3000`). No cloud hosting required. No public URL required. RingCentral integration uses Long Polling so there is no need for a publicly accessible webhook endpoint.

### Target User
Pakistani call center agencies with 5–50 agents running outbound sales campaigns using RingCentral as their existing telephony platform.

### Core Value Proposition
> "Your agents currently speak to 30 real humans out of 150 calls. With AI Call Screener, they speak to 30 real humans out of 30 calls. Same output. Five times the energy. More sales."

---

## 2. Problem Statement

### Current Workflow (The Pain)

Every outbound sales agent at a Pakistani call center follows this exact workflow today:

| Step | Action | Time Wasted |
|------|--------|-------------|
| 1 | Copy number from Excel | 5–8 seconds |
| 2 | Paste into RingCentral | 5–10 seconds |
| 3 | Select outgoing number | 5 seconds |
| 4 | Dial — wait for answer | 15–20 seconds |
| 5 | Hear voicemail or busy | 3–5 seconds to realize |
| 6 | Hang up manually | 2 seconds |
| 7 | Update status manually | 10–15 seconds |
| **Total per junk call** | | **~50–65 seconds** |

For 150 calls per day per agent where 70–80% are non-human:

```
105 junk calls × 55 seconds = ~96 minutes wasted per agent per day
For a team of 10 agents = ~16 hours daily burned on nothing
```

### The Energy Problem
This is not just a time problem. It is an energy problem. An agent who hears 80 voicemails before reaching a real human is mentally drained before the pitch even begins. Conversion rates drop. Morale drops. Turnover increases.

### What the Market Needs
A system that removes the agent from the screening process entirely. The agent should only ever be connected when a real human is on the other end — fresh, ready, and energized to pitch.

---

## 3. User Stories & Use Cases

### Persona 1 — Sales Agent (Farhan)
Farhan makes 150 outbound calls per day selling telecom packages. He spends more time hearing busy signals than pitching. He is tired by noon.

**User Stories:**
- As Farhan, I want to see a live alert on my screen the moment a real human answers so I can start pitching immediately without waiting on hold.
- As Farhan, I never want to hear another voicemail during my shift.
- As Farhan, I want to see who is calling (name, number, company) on screen before I say a word.
- As Farhan, I want to log the call outcome in one click after the conversation ends.

### Persona 2 — Call Center Manager (Ahmed)
Ahmed manages 15 agents and tracks daily performance. He has no real-time visibility into what each agent is doing.

**User Stories:**
- As Ahmed, I want a live dashboard showing how many calls have been screened, how many humans detected, and which agent is on a live call right now.
- As Ahmed, I want to see each agent's daily stats — calls screened, humans connected, conversions logged.
- As Ahmed, I want to upload a new lead list in Excel and have it queue automatically without IT involvement.
- As Ahmed, I want the system to start dialing at a time I set and stop at end of shift.

### Persona 3 — System Owner / Operator (You — the builder)
Building this as a standalone product to sell to multiple call centers.

**User Stories:**
- As the builder, I want to deploy the system on any Windows or Linux office PC without external server costs.
- As the builder, I want RingCentral Long Polling so no public URL or port forwarding is needed.
- As the builder, I want a clean admin panel to onboard new clients and configure their RingCentral credentials.

---

## 4. Core Features — MVP

### Feature 1 — Excel Lead Queue Import

**Description:** Manager uploads an Excel (.xlsx) or CSV file. System parses it, loads all numbers into a queue, and displays them in the dashboard with name, number, and status columns.

**Acceptance Criteria:**
- Accepts .xlsx and .csv formats
- Supports columns: Name, Phone Number, Company, Notes (all optional except phone)
- Duplicate numbers are flagged before import
- Queue shows total leads, pending, screened, and human-detected counts
- Manager can pause, resume, or clear queue at any time

**Fields to detect automatically:**
```
Phone Number   → required
Full Name      → optional
Company        → optional
Notes          → optional
```

---

### Feature 2 — RingCentral Auto-Dialer Loop

**Description:** System automatically dials numbers from the queue one by one using RingCentral RingOut API. No agent involvement until a human is detected.

**Acceptance Criteria:**
- Dials next number in queue automatically after each call result
- Enforces 2–3 second gap between calls (RingCentral rate limit compliance)
- Manager sets the outgoing number (caller ID) once — saved, not selected per call
- System handles queue end gracefully — notifies manager when all leads are dialed
- Agent can see "Screening in progress..." status on their screen during dialing

**Dialer controls:**
- Start / Pause / Stop buttons in dashboard
- Adjustable call gap (2–10 seconds)
- Set maximum concurrent calls (start with 1 per agent, scalable later)

---

### Feature 3 — AMD Detection (RingCentral Built-In)

**Description:** RingCentral's built-in Answering Machine Detection classifies every answered call automatically. System listens to the AMD result event and acts accordingly.

**Detection Outcomes:**

| AMD Result | Action | Agent Sees |
|---|---|---|
| `Human` | Bridge call to agent | 🔴 LIVE HUMAN alert |
| `Voicemail` | Hangup immediately | Nothing |
| `Busy` | Hangup immediately | Nothing |
| `NoAnswer` | Hangup after timeout | Nothing |
| `Disconnected` | Skip immediately | Nothing |
| `Error` | Log and skip | Nothing |

**Fallback Layer (Phase 1.5):**
If RingCentral AMD accuracy proves insufficient in real-world testing, add Whisper + GPT-4 as a second layer:
- Capture first 3–5 seconds of audio
- Send to OpenAI Whisper for transcription
- Send transcript to GPT-4 with prompt: `"Is this a human speaking or a voicemail machine? Reply only: human or voicemail"`
- GPT response overrides AMD result if they conflict
- Cost: ~$0.006 per call — negligible

---

### Feature 4 — Real-Time Agent Alert

**Description:** The instant a human is detected, the agent's browser screen fires a live alert via WebSocket. The call is simultaneously bridged from the system to the agent's RingCentral softphone.

**Alert contains:**
- Full name (from lead sheet)
- Phone number
- Company (if available)
- Notes from lead sheet
- A timer showing how long the human has been waiting (urgency indicator)

**Agent screen states:**

```
STATE 1 — Idle / Screening:
┌─────────────────────────────────┐
│  🔵 SCREENING CALLS...           │
│  Calls dialed: 47               │
│  Humans found: 3                │
│  Queue remaining: 103           │
└─────────────────────────────────┘

STATE 2 — Human Detected:
┌─────────────────────────────────┐
│  🔴 LIVE HUMAN — PICK UP NOW     │
│  Name:    Muhammad Bilal         │
│  Number:  +92 321 XXXXXXX       │
│  Company: ABC Traders            │
│  Waiting: 2 seconds              │
└─────────────────────────────────┘
```

---

### Feature 5 — Auto Hangup and Next Number

**Description:** When a non-human result is detected, the system immediately terminates the call via RingCentral API and loads the next number from the queue. No agent action required.

**Acceptance Criteria:**
- Voicemail detected → hangup within 1 second of detection
- Busy signal → hangup instantly
- No answer (configurable timeout, default 20 seconds) → hangup → next
- Disconnected → skip → next
- Transition to next number within 2–3 seconds of hangup

---

### Feature 6 — Post-Call Disposition (One Click)

**Description:** After a human call ends, agent sees four quick disposition buttons. One click logs the outcome. System auto-loads screening mode again.

**Disposition Options:**

| Button | Status Set | Action |
|--------|-----------|--------|
| ✅ Interested | Hot Lead | Flags contact, manager notified |
| 📅 Callback | Schedule | Prompts for time → queued |
| ❌ Not Interested | DNC | Removed from future queues |
| 👻 No Engagement | Cold | Archived |

---

### Feature 7 — Manager Dashboard

**Description:** Live operations view for the manager showing real-time activity across all agents and cumulative daily stats.

**Dashboard panels:**

```
┌──────────────┬──────────────┬──────────────┬──────────────┐
│ Total Dialed │ Humans Found │ Calls Live   │ Queue Left   │
│     247      │     18       │      2       │     103      │
└──────────────┴──────────────┴──────────────┴──────────────┘

Per Agent View:
┌──────────┬────────┬────────┬──────────┬──────────┐
│ Agent    │ Dialed │ Humans │ Interest │ Status   │
├──────────┼────────┼────────┼──────────┼──────────┤
│ Farhan   │  89    │   7    │    2     │ ON CALL  │
│ Ayesha   │  76    │   5    │    1     │ READY    │
│ Bilal    │  82    │   6    │    3     │ ON CALL  │
└──────────┴────────┴────────┴──────────┴──────────┘
```

---

## 5. Technical Architecture

### System Components

```
┌─────────────────────────────────────────────────────────────┐
│                    LOCAL OFFICE NETWORK                      │
│                                                              │
│  ┌─────────────────┐         ┌─────────────────────────┐    │
│  │  Agent Browser  │◄────────│   React Frontend        │    │
│  │  192.168.1.x    │         │   (WebSocket client)    │    │
│  └─────────────────┘         └────────────┬────────────┘    │
│                                           │                  │
│  ┌─────────────────┐         ┌────────────▼────────────┐    │
│  │  Manager Browser│◄────────│   Python FastAPI        │    │
│  │  192.168.1.x    │         │   Backend               │    │
│  └─────────────────┘         │   (core logic)          │    │
│                              └────────────┬────────────┘    │
│                                           │                  │
│                              ┌────────────▼────────────┐    │
│                              │   PostgreSQL / SQLite   │    │
│                              │   (local database)      │    │
│                              └─────────────────────────┘    │
│                                           │                  │
└───────────────────────────────────────────┼─────────────────┘
                                            │ Internet
                              ┌─────────────▼─────────────┐
                              │   RingCentral API          │
                              │   (Long Polling)           │
                              │   - RingOut (dial)         │
                              │   - AMD Events             │
                              │   - Call Control (hangup)  │
                              └───────────────────────────┘
                                            │
                              ┌─────────────▼─────────────┐
                              │   OpenAI API (fallback)   │
                              │   Whisper + GPT-4         │
                              │   (only if AMD fails)     │
                              └───────────────────────────┘
```

---

### API Integrations

#### RingCentral APIs Used

| API | Endpoint | Purpose |
|-----|----------|---------|
| RingOut | `POST /restapi/v1.0/account/~/extension/~/ring-out` | Initiate outbound call |
| Call Control | `DELETE /restapi/v1.0/account/~/telephony/sessions/{id}` | Hang up call |
| Event Subscription | Long Polling | Receive AMD result + call status events |
| Address Book | `PATCH /restapi/v1.0/.../address-book/contact/{id}` | Update contact status (Phase 2) |

**Authentication:** OAuth 2.0 — Password Flow for on-premises (no redirect URL needed)
```
Client ID     → from RingCentral Developer Console
Client Secret → from RingCentral Developer Console
Username      → call center's RC account
Password      → call center's RC account
```

#### RingCentral Long Polling (Critical for On-Premises)

Standard webhooks require a public URL. Long Polling does not. Your backend keeps an open HTTP connection to RingCentral asking for events every few seconds:

```python
# Long polling loop — no public URL needed
while dialer_running:
    events = rc.get_subscription_events(subscription_id)
    for event in events:
        if event["type"] == "TelephonySession":
            handle_call_event(event)
    time.sleep(2)
```

#### OpenAI APIs (Fallback Only)

| API | Model | Purpose |
|-----|-------|---------|
| Whisper | `whisper-1` | Audio → Text transcription |
| Chat Completion | `gpt-4o` | Classify human vs voicemail |

---

### Local Database Schema

```sql
-- Lead Queue
CREATE TABLE leads (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(255),
    phone_number    VARCHAR(20) NOT NULL,
    company         VARCHAR(255),
    notes           TEXT,
    status          VARCHAR(50) DEFAULT 'pending',
    -- pending | dialing | voicemail | busy | no_answer |
    -- human_detected | interested | callback | dnc | junk
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW()
);

-- Call Logs
CREATE TABLE call_logs (
    id              SERIAL PRIMARY KEY,
    lead_id         INTEGER REFERENCES leads(id),
    agent_id        INTEGER REFERENCES agents(id),
    session_id      VARCHAR(255),
    amd_result      VARCHAR(50),
    call_duration   INTEGER,
    disposition     VARCHAR(50),
    callback_time   TIMESTAMP,
    called_at       TIMESTAMP DEFAULT NOW()
);

-- Agents
CREATE TABLE agents (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(255),
    extension       VARCHAR(20),
    rc_user_id      VARCHAR(100),
    status          VARCHAR(20) DEFAULT 'offline'
    -- offline | ready | on_call
);

-- Dialer Sessions
CREATE TABLE dialer_sessions (
    id              SERIAL PRIMARY KEY,
    started_at      TIMESTAMP,
    ended_at        TIMESTAMP,
    total_dialed    INTEGER DEFAULT 0,
    humans_found    INTEGER DEFAULT 0,
    manager_id      INTEGER
);
```

---

### Backend File Structure

```
ai-call-screener/
├── backend/
│   ├── main.py                  # FastAPI app entry point
│   ├── config.py                # RingCentral credentials, settings
│   ├── dialer/
│   │   ├── auto_dialer.py       # Core dialing loop
│   │   ├── amd_handler.py       # AMD result processor
│   │   ├── call_control.py      # Hangup, bridge, RingOut calls
│   │   └── queue_manager.py     # Lead queue logic
│   ├── integrations/
│   │   ├── ringcentral.py       # RC API wrapper
│   │   └── openai_fallback.py   # Whisper + GPT-4 fallback
│   ├── websocket/
│   │   └── alert_server.py      # Real-time agent alerts
│   ├── models/
│   │   └── database.py          # SQLAlchemy models
│   └── api/
│       ├── leads.py             # Lead upload, queue management
│       ├── agents.py            # Agent management
│       └── dashboard.py         # Stats endpoints
│
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── AgentScreen.jsx  # Live alert UI
│   │   │   └── Dashboard.jsx    # Manager view
│   │   ├── components/
│   │   │   ├── AlertBanner.jsx  # 🔴 LIVE HUMAN banner
│   │   │   ├── LeadQueue.jsx    # Queue status table
│   │   │   └── StatsPanel.jsx   # Live stats cards
│   │   └── hooks/
│   │       └── useWebSocket.js  # Real-time connection
│   └── package.json
│
├── requirements.txt
├── .env                         # Credentials (never commit)
└── README.md
```

---

### Tech Stack Summary

| Layer | Technology | Version | License |
|-------|-----------|---------|---------|
| Backend | Python FastAPI | 3.11+ | Free |
| Frontend | React + Tailwind | 18+ | Free |
| Database | PostgreSQL (or SQLite for smallest deployments) | 15+ | Free |
| Real-time | WebSocket (via FastAPI) | — | Free |
| Calling | RingCentral API | v1.0 | Free (client account) |
| AMD | RingCentral Built-in | — | Included |
| Fallback AI | OpenAI Whisper + GPT-4o | Latest | ~$0.006/call |
| Local Server | Any Windows 10/11 or Ubuntu PC | — | Free |

---

## 6. Data Flow

### Primary Flow (Happy Path — Human Detected)

```
1. Manager uploads Excel → system parses → queue loads
2. Manager clicks START DIALING
3. System picks lead #1 from queue
4. POST to RC RingOut API → call initiated
5. Call connects
6. RC AMD fires event: "Human"
7. Backend receives event via Long Polling
8. Backend sends WebSocket message to agent's browser
9. Agent screen changes from SCREENING → 🔴 LIVE HUMAN
10. Agent sees Name, Number, Company, Notes
11. Agent picks up on their RingCentral softphone
12. Conversation happens
13. Call ends
14. Agent clicks disposition button (Interested / Callback / DNC / Cold)
15. Database updated
16. System loads lead #2 → loop restarts from step 4
```

### Secondary Flow (Non-Human)

```
1. System dials next number in queue
2. Call connects
3. RC AMD fires event: "Voicemail" / "Busy" / "NoAnswer" / "Disconnected"
4. Backend receives event via Long Polling
5. Backend calls RC Call Control API → DELETE session (hangup)
6. Lead status updated in DB → "voicemail" / "busy" / "no_answer" / "junk"
7. Agent screen stays in SCREENING mode — nothing shown
8. After 2-3 seconds gap → next number dialed
9. Loop continues
```

### Fallback Flow (AMD Uncertain — Phase 1.5)

```
1. RC AMD result is uncertain or low confidence
2. Backend captures first 5 seconds of call audio
3. Audio sent to OpenAI Whisper API → transcript returned
4. Transcript sent to GPT-4: "human or voicemail?"
5. If human → alert agent (same as primary flow)
6. If voicemail → hangup → next number
7. Result logged with "ai_classified" flag for review
```

---

## 7. Success Metrics

### Primary KPIs (Measure from Day 1)

| Metric | Before Product | Target After | How to Measure |
|--------|--------------|-------------|----------------|
| Agent talk time per human reached | ~50 min wasted before each | Under 5 min wasted | Call log timestamps |
| Real humans per 100 dials | 20–30 | 20–30 (same) | AMD logs |
| Agent connection rate | 20–30% | 100% of detected humans | Alert response logs |
| Time on junk calls | ~96 min/agent/day | Under 5 min/agent/day | Session duration logs |
| Calls screened per hour | 40–50 | 80–100 | Queue throughput |
| AMD accuracy | N/A (manual) | 90%+ human detection | AMD result vs actual |

### Secondary KPIs

| Metric | Target |
|--------|--------|
| System uptime (on-premises) | 99%+ during shift hours |
| Alert latency (AMD trigger → agent screen) | Under 500ms |
| Hangup speed (non-human → next dial) | Under 3 seconds |
| Lead queue import time (500 rows) | Under 10 seconds |
| Dashboard refresh rate | Real-time (WebSocket) |

### Business Validation Metric (For Demo to CEO)

```
Run 1 week without the product → track manually
Run next 1 week with the product → track automatically

Present:
  - Agent productive minutes per day (before vs after)
  - Total humans reached per day (before vs after)
  - Agent energy/disposition (qualitative from agents)
  - Calls per conversion rate (before vs after)
```

---

## 8. Pricing & Business Model

### Pricing Tiers

#### One-Time License (Recommended for Pakistani Market)

| Tier | Agents | Price (PKR) | Price (USD) |
|------|--------|------------|------------|
| Starter | Up to 5 agents | PKR 200,000 | ~$710 |
| Standard | Up to 15 agents | PKR 280,000 | ~$1,000 |
| Enterprise | Unlimited agents | PKR 350,000 | ~$1,250 |

Includes: Installation, setup, and 1 month support.

#### Monthly SaaS

| Tier | Agents | Price (PKR/month) | Price (USD/month) |
|------|--------|------------------|------------------|
| Starter | Up to 5 | PKR 25,000 | ~$90 |
| Standard | Up to 15 | PKR 32,000 | ~$115 |
| Enterprise | Unlimited | PKR 40,000 | ~$145 |

#### Add-Ons (Upsell Later)

| Add-On | Price (PKR) |
|--------|------------|
| GPT-4 Fallback AMD Layer | +PKR 30,000 one-time |
| Annual Support Contract | PKR 50,000/year |
| New Feature Updates | PKR 20,000/year |
| Extra Onboarding Session | PKR 10,000 |

### Your Operating Costs Per Client

| Item | Monthly Cost |
|------|-------------|
| OpenAI API (fallback only, if enabled) | ~$5–10 |
| Your time for support | Variable |
| RingCentral | Client's own account, not your cost |
| Hosting | $0 (on-premises, runs on client hardware) |
| **Total your cost** | **~$5–10/month** |

### ROI Argument for Client

```
Current cost of lost productivity:
105 junk calls/agent × 55 seconds × 10 agents = 16 hours/day
16 hours × PKR 150/hour = PKR 2,400/day in wasted labor
PKR 2,400 × 22 working days = PKR 52,800/month wasted

Your product costs: PKR 200,000 one-time
Payback period: Under 4 months
After that: Pure productivity gain forever
```

---

## 9. Competitive Edge

### Why This Beats Existing Options

| | AI Call Screener | US-Based (Bland.ai, VAPI) | Manual Dialing |
|--|---|---|---|
| Works on RingCentral | ✅ Yes | ❌ Requires own telephony | ✅ Yes |
| On-premises | ✅ Yes | ❌ Cloud only | ✅ Yes |
| No foreign subscription | ✅ Yes | ❌ $0.09–0.15/min | ✅ Yes |
| Built for Pakistan market | ✅ Yes | ❌ No | ✅ Yes |
| Urdu/local support | ✅ Yes | ❌ No | ✅ Yes |
| PKR pricing | ✅ Yes | ❌ USD only | — |
| Custom scripts & pitches | ✅ Yes | ⚠️ Limited | ✅ Yes |
| Agent energy preserved | ✅ Yes | ⚠️ Partial | ❌ No |

### Key Differentiators

**1. RingCentral Native**
Call centers already have RingCentral. They have trained agents on it. They have numbers on it. Any product requiring them to switch dialers gets rejected immediately. This product plugs directly into what they have.

**2. On-Premises**
Pakistani businesses are skeptical of cloud tools for call data. Data stays inside the office on their own machine. No monthly cloud fees. No foreign vendor dependency. This is a significant trust advantage.

**3. Local Support**
You are reachable on WhatsApp. You speak Urdu. You can walk into their office. No US timezone support lag. This alone closes sales that foreign competitors cannot.

**4. Price Point**
PKR 200,000 one-time vs $0.09/min at US providers. For a 10-agent call center running 1,500 calls/day, US tools cost $135/day = PKR 37,800/day = PKR 830,000/month. Your product pays for itself in under 8 days by comparison.

---

## 10. Development Roadmap

### Phase 1 — Core MVP (Weeks 1–3)

**Goal:** Working auto-dialer with AMD detection and agent alert running fully on local machine.

| Week | Tasks |
|------|-------|
| Week 1 | RingCentral OAuth setup, Long Polling working, RingOut call initiation |
| Week 1 | AMD event receiver — log results to console |
| Week 2 | Auto hangup on non-human, queue manager loop |
| Week 2 | WebSocket server for real-time agent alert |
| Week 3 | React frontend — agent screen (screening state + alert state) |
| Week 3 | Excel import, lead queue display |

**End of Week 3 deliverable:** System that dials a list of numbers, skips non-humans automatically, and fires a live alert to agent browser when human detected. Fully working on local machine.

---

### Phase 1.5 — Polish + Manager Dashboard (Week 4)

| Task | Priority |
|------|----------|
| Manager dashboard — live stats | High |
| Disposition buttons post-call | High |
| Call logging to local database | High |
| Pause / Resume / Stop controls | High |
| GPT-4 fallback AMD layer | Medium |
| Export call log to Excel | Low |

**End of Week 4 deliverable:** Full MVP ready for demo and pilot deployment.

---

### Phase 2 — AI Auto Status Updater (Weeks 5–6)

Add automated post-call status sync to RingCentral contacts. Retell AI webhook integration. This is the second product layered on top.

---

### Phase 3 — Full AI Voice Sales Agent (Weeks 10–16)

Full autonomous AI agent that dials, pitches, handles objections, and transfers hot leads to human closers. This is the premium product.

---

### Non-Goals for MVP

The following are explicitly out of scope for the first 4 weeks:

- Multi-tenant SaaS infrastructure
- Mobile app
- CRM integrations (Salesforce, HubSpot)
- Voicemail drop feature
- Call recording
- AI pitch coach
- WhatsApp follow-up automation

These are valid future features — do not let them delay MVP.

---

## 11. Open Questions & Risks

### Open Questions

| # | Question | Owner | Priority |
|---|----------|-------|----------|
| 1 | Does the target call center's RingCentral plan support API access and AMD? Not all RC plans include developer API. | Builder | High — verify before starting |
| 2 | What is the RC rate limit on RingOut calls? Need to know max dials per minute per account. | Builder | High |
| 3 | SQLite or PostgreSQL for MVP? SQLite is simpler for on-premises single-machine. PostgreSQL needed if multiple machines. | Dev team | Medium |
| 4 | Does the call center dial local Pakistan numbers, international, or both? Affects Twilio vs RC routing cost. | Client discovery | Medium |
| 5 | How many agents will be on the system simultaneously at launch? Affects WebSocket and queue architecture. | Client discovery | Medium |

### Risks

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| RingCentral AMD accuracy is too low in real calls | Medium | High | Build GPT-4 fallback layer in Phase 1.5 |
| RC plan does not include API access | Low-Medium | Critical | Verify RC plan tier before starting. Developer API requires RC Office plan or above |
| Client firewall blocks RC Long Polling | Low | High | Test on-site early. Have fallback ngrok plan for testing |
| Call pacing too fast → RC rate limit error | Medium | Medium | Enforce 2–3 second gap between dials, add retry logic |
| Agent does not pick up fast enough → human hangs up | Medium | Medium | Optimize alert latency, train agents to stay on screen |
| Multiple agents on one system — queue conflicts | Low | Medium | Lock lead to one agent during dial, release on hangup |

---

## Appendix A — Environment Variables

```env
# RingCentral
RC_CLIENT_ID=your_client_id
RC_CLIENT_SECRET=your_client_secret
RC_USERNAME=call_center_rc_username
RC_PASSWORD=call_center_rc_password
RC_SERVER=https://platform.ringcentral.com

# OpenAI (fallback only)
OPENAI_API_KEY=your_openai_key

# App
DATABASE_URL=postgresql://localhost/callscreener
LOCAL_HOST=0.0.0.0
LOCAL_PORT=8000
WEBSOCKET_PORT=8001
```

---

## Appendix B — API Cost Estimates Per Month

**Scenario: 10 agents, 150 calls/agent/day, 22 working days**

```
Total calls/month:  10 × 150 × 22 = 33,000 calls

RingCentral:        Client's existing plan — $0 extra
Deepgram (removed): Not used — RC AMD is free
OpenAI Fallback:    Only ~5% of calls (uncertain AMD cases)
                    1,650 calls × $0.006 = ~$10/month
PostgreSQL:         On-premises — $0
Hosting:            On-premises — $0
─────────────────────────────────────────────
TOTAL COST TO YOU:  ~$10/month per client
REVENUE:            PKR 200,000+ one-time OR PKR 25,000+/month
```

---

*This document reflects all product decisions, technical choices, and market context finalized as of August 2026. Dev team should flag any new dependencies or blockers discovered during Week 1 setup before proceeding to feature build.*
