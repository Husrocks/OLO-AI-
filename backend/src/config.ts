import { z } from 'zod'
import dotenv from 'dotenv'

dotenv.config()

const envSchema = z.object({
  PORT:                   z.string().default('3000').transform(Number),
  DATABASE_URL:           z.string().url(),
  // Accepts any ioredis-compatible URL: redis://, rediss:// (TLS), or redis://user:pass@host:port
  // Cloud providers (Upstash, Redis Cloud, Railway) all emit a single URL.
  // Falls back to local Redis for dev.
  REDIS_URL:              z.string().default('redis://localhost:6379'),

  // ── RingCentral (kept for agent sync + fallback) ──────────────
  RC_JWT_TOKEN:           z.string().min(1, 'RC_JWT_TOKEN is required'),
  RC_CLIENT_ID:           z.string().min(1, 'RC_CLIENT_ID is required'),
  RC_CLIENT_SECRET:       z.string().min(1, 'RC_CLIENT_SECRET is required'),
  RC_SERVER:              z.string().url(),
  RC_OUTGOING_NUMBER:     z.string().min(10, 'Valid outgoing phone number is required'),

  FRONTEND_URL:           z.string().url().default('http://localhost:5173'),

  // ── Retell AI ─────────────────────────────────────────────────
  RETELL_API_KEY:           z.string().min(1, 'RETELL_API_KEY is required'),
  RETELL_SCREENER_AGENT_ID: z.string().min(1, 'RETELL_SCREENER_AGENT_ID is required'),
  RETELL_AI_AGENT_ID:       z.string().min(1, 'RETELL_AI_AGENT_ID is required'),
  RETELL_FROM_NUMBER:       z.string().min(10, 'RETELL_FROM_NUMBER must be an E.164 number'),
  RETELL_WEBHOOK_URL:       z.string().url('RETELL_WEBHOOK_URL must be a valid URL'),

  // ── Groq AI Classifier ────────────────────────────────────────
  GROQ_API_KEY:             z.string().min(1, 'GROQ_API_KEY is required'),
  CLASSIFIER_MODEL:         z.string().default('llama-3.1-8b-instant'),

  // ── Authentication ─────────────────────────────────────────────
  JWT_SECRET:               z.string().min(16, 'JWT_SECRET must be at least 16 chars'),

  // ── Telephony path selection ──────────────────────────────────
  //   OPTION_A_TWILIO   — Twilio/Telnyx SIP trunk number imported into Retell (recommended)
  //   OPTION_B_RC_SIP   — RC legacy SIP domain via Retell "Dial to SIP URI" (higher risk)
  //   OPTION_C_RINGCX   — RingCX native Retell integration (requires RingCX license)
  TELEPHONY_MODE: z
    .enum(['OPTION_A_TWILIO', 'OPTION_B_RC_SIP', 'OPTION_C_RINGCX'])
    .default('OPTION_A_TWILIO'),

  // ── Option A only: carrier credentials (optional at startup) ──
  TWILIO_ACCOUNT_SID:     z.string().optional(),
  TWILIO_AUTH_TOKEN:      z.string().optional(),
  TELNYX_API_KEY:         z.string().optional(),

  // ── Option B only: RC SIP credentials ─────────────────────────
  RC_SIP_DOMAIN:          z.string().optional(),
  RC_SIP_USERNAME:        z.string().optional(),
  RC_SIP_PASSWORD:        z.string().optional(),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  console.error('❌ Invalid environment variables:', parsed.error.flatten().fieldErrors)
  process.exit(1)
}

export const config = parsed.data
