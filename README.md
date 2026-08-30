# AI Call Screener — On-Premises Edition

AI Call Screener is an **on-premises intelligent auto-dialer** built specifically to integrate seamlessly with RingCentral. It sits as a screening layer that filters out voicemails, busy signals, and disconnected numbers automatically, ensuring sales agents only speak to real humans.

By removing the manual dialing and screening process, agents stay energized, saving an estimated 16 hours of wasted time daily per 10 agents.

## 🔄 System Flow Diagram

```mermaid
sequenceDiagram
    participant Manager
    participant System as Call Screener (Backend)
    participant RC as RingCentral API
    participant Agent as Agent Browser
    participant Client as Lead / Customer

    Manager->>System: Uploads Excel Leads & Starts Dialing
    loop For each lead in queue
        System->>RC: POST /ring-out (Initiate Call)
        RC-->>Client: Dials Number
        Client-->>RC: Answers Call
        RC-->>System: AMD Event via Long Polling
        alt is Human
            System->>Agent: WebSocket: 🔴 LIVE HUMAN Alert (Name, Info)
            Agent->>RC: Picks up softphone
            Agent->>Client: Live Conversation
            Agent->>System: Logs Disposition (e.g. Interested)
        else is Voicemail / Busy / No Answer
            System->>RC: DELETE Session (Immediate Hangup)
            System->>System: Update status, wait 2s, dial next
        end
    end
```

## ✨ Core Functionalities

1. **Excel Lead Queue Import**
   Managers can seamlessly upload `.xlsx` or `.csv` files. The system automatically parses phone numbers, names, companies, and notes, populating the dialing queue instantly.
2. **RingCentral Auto-Dialer Loop**
   Automatically dials numbers sequentially from the queue using RingCentral's RingOut API. It enforces rate limit compliance (2-3 second gaps) and works completely in the background without agent intervention.
3. **Answering Machine Detection (AMD)**
   Leverages RingCentral's built-in AMD to classify the answered call (Human, Voicemail, Busy, No Answer). It includes a planned fallback layer using **OpenAI Whisper + GPT-4** to override ambiguous AMD results.
4. **Real-Time Agent Alert**
   The instant a human voice is detected, a live alert is pushed to the agent's browser via WebSockets. It displays the caller's name, number, company, and waiting duration before the agent even says "Hello".
5. **Auto Hangup and Next Number**
   If a non-human entity (voicemail, busy tone) answers, the system terminates the call within 1 second and immediately loads the next number. The agent sees and hears nothing.
6. **One-Click Post-Call Disposition**
   After a human conversation concludes, agents are presented with quick disposition options (✅ Interested, 📅 Callback, ❌ Not Interested, 👻 No Engagement). One click logs the outcome and returns the agent to screening mode.
7. **Manager Live Dashboard**
   A real-time control center for managers showing live operations: total dialed, humans found, queue remaining, and a per-agent breakdown of current statuses.

## 🛠 Technical Architecture & Stack

The application is designed for **fully on-premises** deployment inside local call center networks, meaning no external webhooks or cloud hosting is strictly required.

- **Frontend:** React + TailwindCSS
- **Backend:** Python FastAPI
- **Database:** PostgreSQL or SQLite (for local deployments)
- **Real-Time Communications:** WebSockets
- **Telephony & AMD:** RingCentral API (Using Long Polling for on-premise event reception)
- **Fallback AI:** OpenAI Whisper + GPT-4o

## 🚀 Quick Setup Guide

### 1. Environment Variables
Create `.env` files in both backend and frontend based on your deployment. A sample backend `.env`:
```env
# RingCentral
RC_CLIENT_ID=your_client_id
RC_CLIENT_SECRET=your_client_secret
RC_USERNAME=call_center_rc_username
RC_PASSWORD=call_center_rc_password
RC_SERVER=https://platform.ringcentral.com

# Database & App
DATABASE_URL=postgresql://localhost/callscreener
```

### 2. Run Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Run Frontend
```bash
cd frontend
npm install
npm run dev
```

The system will now be accessible locally for managers to upload leads and agents to log in and start receiving live human connections.
