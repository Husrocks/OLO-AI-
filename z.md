RingCentral production readiness — demo mode
Source: OLO backend/frontend code and environment variable shapes (values not executed against RingCentral or Retell). Reviewed 2026-08-20.

Verdict: not production-ready for live RingCentral calling
The product is in an intentional demo path. Outbound dials are intercepted before any carrier. RingCentral credentials in backend/.env are placeholders. Live AI calls are designed to go through Retell, not RingCentral RingOut.
Blocked
Q1 — RC live API for calls
Incomplete
Q2 — AI voice outbound
Blocked
Q3 — Screener + RC API
1. Credential vs API readiness
Do not hand RingCentral credentials to the AI voice agent. That agent is Retell. RingCentral is a side client for extension sync and address-book writes. The call path is not RingOut.

Item	Current state	Implication
RC SDK + JWT login helper
Implemented in lib/ringcentral.ts	API client exists; unused on server boot
RC_JWT_TOKEN / CLIENT_ID / SECRET
Placeholder strings (start with your.)	Any RC API call would fail auth
RC_SERVER
HTTPS URL set	Looks like a real platform host; unused without tokens
RC_OUTGOING_NUMBER
E.164-shaped dummy (+1… 11 chars)	Not a verified production DID
authenticateRC() on startup
Never called from index.ts	No live RC session for the running server
RingOut auto-dialer
Only in test-dial.ts (standalone)	Worker places calls via Retell, not RingOut
GET /api/agents
Hardcoded mock list	Even a successful RC sync would not show in the UI list
Next steps for Q1
Replace RC_JWT_TOKEN, RC_CLIENT_ID, and RC_CLIENT_SECRET with a JWT from a RingCentral app that has ReadAccounts, ReadCallLog, RingOut, Subscriptions, and Contacts (if you keep contact sync). Then run a one-shot login (or POST /api/agents/sync) and confirm a 200 from GET /restapi/v1.0/account/~/extension. That only proves directory access — it does not enable live AI dials.

2. Can the AI voice agent make real outbound calls through RingCentral?
No. In the current demo configuration it cannot make real PSTN calls at all, and even after leaving demo mode the designed production path is Retell (Twilio/Telnyx by default), not RingCentral RingOut.

Demo interceptor
placeOutboundCall() returns immediately when RETELL_FROM_NUMBER is missing or the literal string placeholder. It invents mock_call_* IDs and, after 5 seconds, emits a fake live_human Socket.io event to manager and agent_1.

backend/.env currently has RETELL_FROM_NUMBER=placeholder, so this branch is on.

Live telephony modes
TELEPHONY_MODE is unset, so the default is OPTION_A_TWILIO. Twilio and Telnyx env vars are absent. OPTION_B_RC_SIP needs RC_SIP_DOMAIN and RC_SIP_USERNAME (absent). OPTION_C_RINGCX is a TODO stub that still calls Retell createPhoneCall.

Retell API key and agent IDs look like real key_/agent_ values. That is not enough without a from-number imported into Retell.

What must be added before live AI calls
Config	Required for	Status in .env
RETELL_FROM_NUMBER
Leave demo mode; caller ID	placeholder — blocked
RETELL_API_KEY
Retell SDK	Present (shape looks real)
RETELL_AI_AGENT_ID
AI voice agent	Present (agent_… shape)
RETELL_SCREENER_AGENT_ID
Screener agent	Present (agent_… shape)
RETELL_WEBHOOK_URL
Call events back to OLO	Tunnelmole HTTPS URL set
TELEPHONY_MODE
Choose A/B/C	Unset → OPTION_A_TWILIO
TWILIO_ACCOUNT_SID / AUTH_TOKEN
Option A (dashboard + Retell trunk)	Missing
RC_SIP_DOMAIN / USERNAME / PASSWORD
Option B (RC as SIP)	Missing
RingCX license + portal config
Option C	Not implemented
Next steps for Q2
1) Import or buy a number in Retell and set RETELL_FROM_NUMBER to that E.164 value. 2) Pick a telephony mode: Option A (Twilio/Telnyx into Retell) is the only implemented production path. 3) Point Retell’s webhook at a stable public HTTPS URL for POST /api/webhooks/retell (the current tunnelmole host is tied to a consumer IP and will break). 4) Confirm webhook signature verification with a test call. Filling RingCentral JWT alone will not place AI outbound calls.

3. AI screener compatibility with RingCentral
The screener is a Retell agent (SCREENER mode), not RingCentral AMD. The original Long Poll / AMD subscription is marked deprecated and is never registered at startup. There is no live transfer from the screener onto a RingCentral extension — only a Socket.io UI alert (and in demo, a hardcoded agent_1 room).

Risk	Evidence	Blocks production?
Wrong product boundary
Worker always calls placeOutboundCall (Retell). RC RingOut unused.	Yes, if the requirement is native RC dialing
RC AMD unused
subscribeToAMD exists but is not started from index.ts	Yes for PRD AMD path
No RC SIP / RingCX bridge
Option B env empty; Option C TODO	Yes for “calls through RingCentral”
Webhook reachability
Tunnelmole URL; on-prem PRD wanted long-poll, no public URL	Yes until a durable HTTPS endpoint exists
Webhook scopes / RC permissions
RC app scopes not in repo; Retell uses its own signature header	Unknown until RC app + Retell dashboard are inspected
Agent handoff
agent_takeover only emits a socket event; no Retell transfer / RC barge API	Yes for live agent bridge
Mock data overlay
Agents, dashboard stats, call logs, callbacks return fixtures	Yes for operational truth; not a PSTN blocker
Next steps for Q3
Decide the production telephony story first. Native RingCentral screener (PRD): restore RingOut + telephony session subscription, verify AMD fields, and stop using the Retell demo interceptor. Retell-on-RC: implement and test OPTION_B_RC_SIP or RingCX, then configure Retell transfer-to-number for real extensions. Until then, the screener cannot complete a live RingCentral call.

Architecture as implemented (demo)
Layer	What actually runs
UI / Socket.io	Demo stats, mock agents, optional JWT bypass
Dialer start	Seeds demo leads if queue empty; enqueues BullMQ jobs
Worker	placeOutboundCall → mock if from-number is placeholder
Retell	Skipped in demo; live path would createPhoneCall
RingCentral	Idle except optional POST /api/agents/sync and contact sync
Assumptions and what would make this definitive
Assumptions
Env classification is by shape (placeholder vs JWT vs E.164), not by a live login. Database and Redis URLs point at cloud hosts, so “on-prem only” from the PRD is already not how this demo is wired.

RETELL_API_KEY and agent IDs look real; they were not used to place a test call. Tunnelmole may or may not be up.

Need to see to be certain
Successful RC JWT login log; RingCentral app scopes screenshot; Retell dashboard showing imported from-number and webhook deliveries; backend logs for worker_job_completed vs retell_call_placement_failed; one signed POST to /api/webhooks/retell.

No production secrets were copied into this review.