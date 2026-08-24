/**
 * processor.ts — BullMQ worker: places outbound calls via Retell AI
 *
 * Architecture constraints preserved:
 *   - concurrency: 1 (sequential dialing)
 *   - rate limiter: { max: 1, duration: 3000 }
 *   - atomic lead locking: prisma.lead.updateMany in dialer.routes.ts
 *   - callGap: read from Redis key dialer:config:callGapMs (default 3000ms)
 *
 * AMD / human detection now handled by Retell webhooks in retell.routes.ts.
 * The RC subscribeToAMD() call is deprecated — see lib/ringcentral.ts.
 *
 * TODO Week 4: If multi-worker scaling is needed, replace BullMQ limiter with
 * a distributed rate limiter (e.g., Redis sliding window) to enforce gap
 * across all worker instances.
 */

import { Worker, Job } from 'bullmq'
import { DialerMode } from '@prisma/client'
import { redis } from '../lib/redis'
import { DialJob } from './queue'
import { placeOutboundCall } from '../lib/retell'
import { CALL_GAP_REDIS_KEY } from '../routes/dialer.routes'
import prisma from '../lib/prisma'

export const dialerWorker = new Worker<DialJob>('dialer-queue', async (job: Job<DialJob>) => {
  const { leadId, phoneNumber, mode = 'SCREENER', sessionId } = job.data

  // Read current call gap from Redis (falls back to 3000ms if not set)
    const gapMs = Number((await redis.get(CALL_GAP_REDIS_KEY)) ?? 3000)
    const isDemoModeStr = await redis.get('dialer:config:isDemoMode')
    // Default to true (Demo Mode) for safety if not set
    const isDemoMode = isDemoModeStr ? isDemoModeStr === 'true' : true

    const logBase = { event: '', leadId, jobId: job.id, mode, sessionId }

    job.log(`[Worker] Processing Lead ${leadId} | ${phoneNumber} | mode=${mode} | demo=${isDemoMode}`)

    try {
      // Fetch lead details from DB for Retell dynamic variables
      const lead = await prisma.lead.findUnique({
        where:  { id: leadId },
        select: { id: true, phoneNumber: true, name: true, company: true, notes: true },
      })

      if (!lead) {
        throw new Error(`Lead ${leadId} not found in DB`)
      }

      job.log(`[Worker] Placing call via Retell (mode=${mode}, gap=${gapMs}ms, demo=${isDemoMode})`)

      // Place call via Retell (delegates to OPTION_A/B/C/D based on mode)
      const result = await placeOutboundCall(lead, mode as DialerMode, isDemoMode)

    // Create CallLog entry immediately with the Retell call_id
    // The webhook handler will update transcript/analysis when the call completes
    await prisma.callLog.create({
      data: {
        leadId,
        sessionId: result.callId,  // Retell call_id stored in sessionId field
        mode:      mode as DialerMode,
      },
    })

    job.log(`[Worker] Call placed. Retell call_id=${result.callId}`)

    console.log(JSON.stringify({
      ...logBase,
      event:       'worker_job_completed',
      retellCallId: result.callId,
    }))

    // Honour the configured call gap before this job releases the worker slot
    if (gapMs > 0) {
      await new Promise((res) => setTimeout(res, gapMs))
    }

    return result.callId

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)

    console.error(JSON.stringify({
      ...logBase,
      event: 'retell_call_placement_failed',
      error: message,
    }))

    // Reset lead status so it can be retried or manually re-queued
    await prisma.lead.update({
      where: { id: leadId },
      data:  { status: 'PENDING' },
    })

    throw error // Let BullMQ retry mechanism handle 429s / timeouts
  }
}, {
  connection:  redis,
  concurrency: 1, // Dial sequentially — do NOT increase without updating rate limiter
  limiter: {
    max:      1,
    duration: 3000, // Enforce min 3s gap between jobs at the queue level
  },
})

dialerWorker.on('completed', (job) => {
  console.log(JSON.stringify({
    event: 'worker_job_bullmq_completed',
    jobId: job.id,
  }))
})

dialerWorker.on('failed', (job, err) => {
  console.error(JSON.stringify({
    event:  'worker_job_bullmq_failed',
    jobId:  job?.id,
    error:  err.message,
  }))
})
