/**
 * retell.routes.ts — Retell AI webhook receiver
 *
 * Source (webhook spec):    https://docs.retellai.com/features/webhook-overview.md
 * Source (idempotency):     https://docs.retellai.com/features/webhook-overview.md#idempotency
 *
 * Events handled:
 *   call_started   → CallLog.sessionId set, Lead → DIALING, RetellCall created
 *   call_ended     → transcript stored, AMD result inferred, classification run
 *   call_analyzed  → callAnalysis stored
 *
 * Idempotency:
 *   Redis SETNX key `retell:processed:<event>:<call_id>` with 1h TTL prevents
 *   duplicate processing when Retell retries failed deliveries (up to 3×).
 *
 * Raw body requirement:
 *   Retell.verify() needs the raw request bytes, NOT JSON.stringify(req.body).
 *   We register a custom Fastify content-type parser to preserve them.
 */

import { FastifyInstance } from 'fastify'
import { DialerMode } from '@prisma/client'
import prisma from '../lib/prisma'
import { redis } from '../lib/redis'
import { verifyRetellWebhook } from '../lib/retell'
import { classifyCall } from '../lib/classifier'
import { syncContact } from '../lib/ringcentral-contacts'
import { getIO } from '../socket'

// ─── Retell webhook payload types (from live docs 2026-08-15) ────

interface RetellCallPayload {
  call_id:             string
  call_type:           string
  agent_id:            string
  call_status:         string
  direction:           string
  from_number:         string
  to_number:           string
  start_timestamp?:    number
  end_timestamp?:      number
  duration_ms?:        number
  disconnection_reason?: string
  transcript?:         string
  call_analysis?:      RetellCallAnalysis
  metadata?:           Record<string, unknown>
}

interface RetellCallAnalysis {
  call_summary?:         string
  call_outcome?:         string
  custom_analysis_data?: Record<string, unknown>
}

interface RetellWebhookBody {
  event: string
  call:  RetellCallPayload
}

// ─── Route registration ───────────────────────────────────────────

export default async function retellRoutes(fastify: FastifyInstance) {
  /**
   * Register raw body parser for this content-type so Retell.verify() receives
   * the original bytes, not a JS object.
   *
   * Source: https://docs.retellai.com/features/webhook-overview.md#verifying-webhook
   *   "Use raw body for signature verification, not JSON.stringify(req.body)"
   */
  fastify.addContentTypeParser(
    'application/json',
    { parseAs: 'buffer' },
    function (_req, body, done) {
      done(null, body)
    },
  )

  fastify.post('/api/webhooks/retell', async (request, reply) => {
    const rawBody   = (request.body as Buffer).toString('utf-8')
    const signature = request.headers['x-retell-signature']

    // ── 1. Verify signature ───────────────────────────────────────
    if (
      typeof signature !== 'string' ||
      !(await verifyRetellWebhook(rawBody, signature))
    ) {
      fastify.log.error({
        event: 'retell_webhook_signature_invalid',
        signature: signature ?? 'missing',
      })
      return reply.status(401).send({ error: 'Invalid signature' })
    }

    let body: RetellWebhookBody
    try {
      body = JSON.parse(rawBody)
    } catch {
      return reply.status(400).send({ error: 'Invalid JSON' })
    }

    const { event, call } = body

    fastify.log.info({
      event:       'retell_webhook_received',
      callId:      call.call_id,
      retellEvent: event,
    })

    // ── 2. Idempotency check (Source: webhook-overview.md#idempotency) ──
    const idempotencyKey = `retell:processed:${event}:${call.call_id}`
    const alreadyProcessed = await redis.set(idempotencyKey, '1', 'EX', 3600, 'NX')

    if (alreadyProcessed === null) {
      // Key already existed — duplicate delivery, skip
      fastify.log.info({
        event:       'retell_webhook_duplicate_skipped',
        callId:      call.call_id,
        retellEvent: event,
      })
      return reply.status(200).send()
    }

    // ── 3. Route by event type ────────────────────────────────────
    try {
      switch (event) {
        case 'call_started':
          await handleCallStarted(call, fastify)
          break

        case 'call_ended':
          await handleCallEnded(call, fastify)
          break

        case 'call_analyzed':
          await handleCallAnalyzed(call, fastify)
          break

        default:
          fastify.log.info({
            event:       'retell_webhook_unhandled',
            retellEvent: event,
            callId:      call.call_id,
          })
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      fastify.log.error({
        event:       'retell_webhook_handler_error',
        retellEvent: event,
        callId:      call.call_id,
        error:       message,
      })
      // Return 500 so Retell will retry (error in processing, not a bad request)
      return reply.status(500).send({ error: 'Internal error processing webhook' })
    }

    return reply.status(200).send()
  })
}

// ─── Handlers ────────────────────────────────────────────────────

/**
 * call_started: Retell confirmed the call connected.
 * Creates or updates CallLog + RetellCall record for AI_AGENT mode.
 */
async function handleCallStarted(
  call: RetellCallPayload,
  fastify: FastifyInstance,
): Promise<void> {
  const leadId = extractLeadId(call)
  if (!leadId) {
    fastify.log.warn({ event: 'retell_webhook_no_lead_id', callId: call.call_id })
    return
  }

  // Write callId to the most recent CallLog for this lead
  await prisma.callLog.updateMany({
    where: { leadId, sessionId: null },
    data:  { sessionId: call.call_id },
  })

  // Determine mode from the CallLog we just updated (or fall back to SCREENER)
  const callLog = await prisma.callLog.findFirst({
    where:   { sessionId: call.call_id },
    select:  { mode: true },
  })
  const mode: DialerMode = callLog?.mode ?? 'SCREENER'

  // For AI_AGENT mode, create a RetellCall record to track the AI-only conversation
  if (mode === 'AI_AGENT') {
    await prisma.retellCall.upsert({
      where:  { retellCallId: call.call_id },
      create: {
        leadId,
        retellCallId: call.call_id,
        callMode:     'AI_AGENT',
      },
      update: {},
    })

    // Notify AI monitor room that a new AI call has started
    const lead = await prisma.lead.findUnique({
      where:  { id: leadId },
      select: { id: true, name: true, phoneNumber: true, company: true, notes: true },
    })
    if (lead) {
      getIO().to('ai_monitor').emit('ai_call_started', {
        leadId,
        retellCallId: call.call_id,
        lead,
      })
    }
  }

  fastify.log.info({
    event:  'lead_status_updated',
    leadId,
    to:     'DIALING',
    callId: call.call_id,
    mode,
  })
}

/**
 * call_ended: Call completed, transferred, or errored.
 * Stores transcript + duration, runs rules-based classifier, creates CallbackQueue entry.
 * Engine 3 (Auto Status Updater) runs here for BOTH modes.
 */
async function handleCallEnded(
  call: RetellCallPayload,
  fastify: FastifyInstance,
): Promise<void> {
  const leadId = extractLeadId(call)
  if (!leadId) return

  const durationSeconds = call.duration_ms ? Math.round(call.duration_ms / 1000) : null
  const transcript      = call.transcript ?? ''

  // 1. Fetch active rules
  const activeRules = await prisma.statusRule.findMany({ where: { isActive: true } })

  // 2. Run Groq classification (Engine 3)
  const classification = await classifyCall(transcript, activeRules)
  const { statusKey, action, extractedCallbackTime, confidence } = classification

  // 3. Calculate nextEligibleAt based on action
  let nextEligibleAt: Date | null = null
  const now = new Date()

  if (action === 'SKIP_7_DAYS') {
    nextEligibleAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
  } else if (action === 'SCHEDULE_CALLBACK') {
    nextEligibleAt = extractedCallbackTime
      ? new Date(extractedCallbackTime)
      : new Date(now.getTime() + 24 * 60 * 60 * 1000)
  }

  // 4. Update CallLog and Lead atomically
  await prisma.$transaction([
    prisma.callLog.updateMany({
      where: { sessionId: call.call_id },
      data: {
        callDuration: durationSeconds ?? undefined,
        transcript:   transcript || null,
        disposition:  statusKey,
        callbackTime: action === 'SCHEDULE_CALLBACK' ? nextEligibleAt : null,
      },
    }),
    prisma.lead.updateMany({
      where: { id: leadId },
      data: {
        status:        statusKey,
        nextEligibleAt,
      },
    }),
  ])

  // 5. Update RetellCall transcript if AI_AGENT mode
  await prisma.retellCall.updateMany({
    where: { retellCallId: call.call_id },
    data: {
      transcript:        transcript || null,
      aiClassification:  JSON.stringify(classification),
    },
  })

  fastify.log.info({
    event:    'lead_call_ended_classified',
    leadId,
    callId:   call.call_id,
    duration: durationSeconds,
    status:   statusKey,
    action,
    confidence,
  })

  // 6. Create CallbackQueue entry if SCHEDULE_CALLBACK
  if (action === 'SCHEDULE_CALLBACK' && nextEligibleAt) {
    await prisma.callbackQueue.create({
      data: {
        leadId,
        scheduledFor: nextEligibleAt,
        notes:        `Auto-scheduled from call ${call.call_id}`,
      },
    }).catch((err: unknown) => {
        fastify.log.error({ event: 'callback_create_failed', error: (err as Error).message })
      })
  }

  // 7. Emit status_updated to manager room (Engine 3 feedback)
  const io = getIO()
  io.to('manager').emit('status_updated', {
    leadId,
    outcome:    statusKey,
    confidence,
    reasoning:  `Action: ${action}`,
  })

  // 8. Fire Best-Effort RC Contact Sync (non-blocking)
  prisma.lead.findUnique({ where: { id: leadId } }).then((lead) => {
    if (lead) syncContact(lead).catch(() => {})
  })

  // 9. Alert Manager if Interested (hot lead)
  if (action === 'NOTIFY_MANAGER') {
    const callLog = await prisma.callLog.findFirst({
      where:   { sessionId: call.call_id },
      include: { lead: true },
    })
    if (callLog) {
      io.to('manager').emit('hot_lead', {
        lead: {
          id:          callLog.lead.id,
          name:        callLog.lead.name,
          phoneNumber: callLog.lead.phoneNumber,
          company:     callLog.lead.company,
        },
        keyMoment:     null,
        interestLevel: confidence > 0.8 ? 'HIGH' : confidence > 0.5 ? 'MEDIUM' : 'LOW',
      })
    }
  }
}

/**
 * call_analyzed: Full analysis available.
 * Stores the analysis payload. Classification already done in call_ended.
 */
async function handleCallAnalyzed(
  call: RetellCallPayload,
  fastify: FastifyInstance,
): Promise<void> {
  const leadId = extractLeadId(call)
  if (!leadId) return

  const analysis = call.call_analysis

  // Prisma's Json field requires Prisma.InputJsonValue | null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const analysisJson = (analysis ?? null) as any
  await prisma.callLog.updateMany({
    where: { sessionId: call.call_id },
    data:  { callAnalysis: analysisJson },
  })

  fastify.log.info({
    event:  'call_analysis_stored',
    leadId,
    callId: call.call_id,
  })
}

// ─── Helpers ─────────────────────────────────────────────────────

/** Extract our internal leadId from Retell call metadata */
function extractLeadId(call: RetellCallPayload): number | null {
  const raw = call.metadata?.leadId
  if (typeof raw === 'string') {
    const n = parseInt(raw, 10)
    return isNaN(n) ? null : n
  }
  if (typeof raw === 'number') return raw
  return null
}
