/**
 * dialer.routes.ts — Dialer session control
 *
 * POST /api/dialer/start   — enqueue pending leads for the chosen mode
 * POST /api/dialer/pause   — pause BullMQ queue
 * POST /api/dialer/stop    — drain queue + reset stuck leads
 * POST /api/dialer/config  — update call gap stored in Redis
 * PATCH /api/dialer/config — alias for PATCH (used by DialerControls)
 */

import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { DialerMode } from '@prisma/client'
import { dialerQueue } from '../worker/queue'
import { redis } from '../lib/redis'
import prisma from '../lib/prisma'
import { authenticate, requireRole } from '../plugins/authenticate'

const StartBodySchema = z.object({
  mode: z.nativeEnum(DialerMode).default('SCREENER'),
})

const ConfigBodySchema = z.object({
  callGap: z.number().int().min(1).max(30).optional(),
  isDemoMode: z.boolean().optional(),
})

/** Redis key the worker reads to get the configured call gap */
export const CALL_GAP_REDIS_KEY = 'dialer:config:callGapMs'
/** Redis key for Demo Mode state */
export const IS_DEMO_MODE_REDIS_KEY = 'dialer:config:isDemoMode'

export default async function dialerRoutes(fastify: FastifyInstance) {
  // Apply auth to all dialer routes
  fastify.addHook('preHandler', authenticate)
  fastify.addHook('preHandler', requireRole('MANAGER'))

  // ── POST /api/dialer/start ─────────────────────────────────────
  fastify.post<{ Body: unknown }>('/api/dialer/start', async (request, reply) => {
    const parsed = StartBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(422).send({ error: parsed.error.flatten() })
    }
    const { mode } = parsed.data

    fastify.log.info({ event: 'dialer_start_requested', mode })

    // Resume queue if it was paused
    await dialerQueue.resume()

    // Create a DialerSession record for tracking
    const session = await prisma.dialerSession.create({
      data: { mode },
    })

    // Auto-seed or reset demo leads if the database queue is empty to allow testing
    const pendingCount = await prisma.lead.count({
      where: { status: 'PENDING' }
    })

    if (pendingCount === 0) {
      const demoPhones = ['+12065551101', '+14155552671', '+16505556677']
      
      // Reset status for any existing demo leads
      await prisma.lead.updateMany({
        where: { phoneNumber: { in: demoPhones } },
        data: { status: 'PENDING', nextEligibleAt: null }
      })

      // Upsert them to guarantee they exist in the DB
      for (const p of [
        { name: 'John Doe (Demo)', phoneNumber: '+12065551101', company: 'Initech', status: 'PENDING' as const },
        { name: 'Sarah Conner (Demo)', phoneNumber: '+14155552671', company: 'Cyberdyne Systems', status: 'PENDING' as const },
        { name: 'Bruce Wayne (Demo)', phoneNumber: '+16505556677', company: 'Wayne Enterprises', status: 'PENDING' as const }
      ]) {
        await prisma.lead.upsert({
          where: { phoneNumber: p.phoneNumber },
          create: p,
          update: { status: 'PENDING', nextEligibleAt: null }
        })
      }
      fastify.log.info({ event: 'dialer_start_auto_seeded_leads' })
    }

    // B14 - Lead Locking: atomically claim PENDING leads respecting nextEligibleAt
    const pendingLeads = await prisma.lead.findMany({
      where: { 
        status: 'PENDING',
        OR: [
          { nextEligibleAt: null },
          { nextEligibleAt: { lte: new Date() } }
        ]
      },
      take:  100,
    })

    if (pendingLeads.length === 0) {
      fastify.log.info({ event: 'dialer_start_no_leads', sessionId: session.id })
      return { success: true, message: 'No pending leads found', sessionId: session.id }
    }

    const leadIds = pendingLeads.map((l) => l.id)

    // Atomically lock leads to prevent race conditions
    await prisma.lead.updateMany({
      where: { id: { in: leadIds }, status: 'PENDING' },
      data:  { status: 'DIALING' },
    })

    // Enqueue with mode in job data so the worker knows which Retell agent to use
    const jobs = pendingLeads.map((lead) => ({
      name: 'dial',
      data: {
        leadId:      lead.id,
        phoneNumber: lead.phoneNumber,
        mode,
        sessionId:   session.id,
      },
    }))

    await dialerQueue.addBulk(jobs)

    fastify.log.info({
      event:     'dialer_start_queued',
      queued:    jobs.length,
      mode,
      sessionId: session.id,
    })

    // Broadcast dialer status to all connected agent terminals
    try {
      const { getIO } = require('../socket')
      const io = getIO()
      io.emit('dialer_status', 'running')
      fastify.log.info({ event: 'dialer_status_broadcast_sent', status: 'running' })
    } catch (e) {
      fastify.log.error({ event: 'dialer_status_broadcast_failed', error: String(e) })
    }

    return { success: true, queued: jobs.length, sessionId: session.id, mode }
  })

  // ── POST /api/dialer/pause ─────────────────────────────────────
  fastify.post('/api/dialer/pause', async (_request, reply) => {
    fastify.log.info({ event: 'dialer_paused' })
    await dialerQueue.pause()

    try {
      const { getIO } = require('../socket')
      const io = getIO()
      io.emit('dialer_status', 'paused')
    } catch (e) {}

    return { success: true, message: 'Dialer paused' }
  })

  // ── POST /api/dialer/stop ──────────────────────────────────────
  fastify.post('/api/dialer/stop', async (_request, reply) => {
    fastify.log.info({ event: 'dialer_stopped' })
    await dialerQueue.pause()
    await dialerQueue.obliterate({ force: true })

    // Reset leads that were claimed but not yet reached
    const reset = await prisma.lead.updateMany({
      where: { status: 'DIALING' },
      data:  { status: 'PENDING' },
    })

    fastify.log.info({ event: 'dialer_stop_leads_reset', count: reset.count })

    // Close the active session in the database
    await prisma.dialerSession.updateMany({
      where: { endedAt: null },
      data: { endedAt: new Date() }
    })

    try {
      const { getIO } = require('../socket')
      const io = getIO()
      io.emit('dialer_status', 'stopped')
    } catch (e) {}

    return { success: true, message: 'Dialer stopped and queue drained' }
  })

  // ── POST /api/dialer/config ────────────────────────────────────
  // Stores callGap to Redis so the worker can read it dynamically per job.
  fastify.post<{ Body: unknown }>('/api/dialer/config', async (request, reply) => {
    const parsed = ConfigBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(422).send({ error: parsed.error.flatten() })
    }
    if (parsed.data.callGap !== undefined) {
      await redis.set(CALL_GAP_REDIS_KEY, String(parsed.data.callGap * 1000))
    }
    if (parsed.data.isDemoMode !== undefined) {
      await redis.set(IS_DEMO_MODE_REDIS_KEY, String(parsed.data.isDemoMode))
    }
    fastify.log.info({ event: 'dialer_config_updated', config: parsed.data })
    return { success: true }
  })

  // ── PATCH /api/dialer/config ───────────────────────────────────
  // Alias for DialerControls which sends PATCH
  fastify.patch<{ Body: unknown }>('/api/dialer/config', async (request, reply) => {
    const parsed = ConfigBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(422).send({ error: parsed.error.flatten() })
    }
    if (parsed.data.callGap !== undefined) {
      await redis.set(CALL_GAP_REDIS_KEY, String(parsed.data.callGap * 1000))
    }
    if (parsed.data.isDemoMode !== undefined) {
      await redis.set(IS_DEMO_MODE_REDIS_KEY, String(parsed.data.isDemoMode))
    }
    fastify.log.info({ event: 'dialer_config_updated', config: parsed.data })
    return { success: true }
  })
}
