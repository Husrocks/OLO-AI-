/**
 * callbacks.routes.ts — Callback Queue management
 *
 * GET  /api/callbacks        — all PENDING callbacks ordered by scheduledFor
 * GET  /api/callbacks/today  — callbacks due today
 * POST /api/callbacks        — create manual callback entry
 * PATCH /api/callbacks/:id   — mark DONE or MISSED
 */

import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import prisma from '../lib/prisma'
import { authenticate, requireRole } from '../plugins/authenticate'

const CreateCallbackSchema = z.object({
  leadId:       z.number().int().positive(),
  scheduledFor: z.string().datetime(),
  agentId:      z.number().int().positive().optional(),
  notes:        z.string().optional(),
})

const UpdateCallbackSchema = z.object({
  status: z.enum(['DONE', 'MISSED']),
})

export default async function callbacksRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', authenticate)
  fastify.addHook('preHandler', requireRole('MANAGER'))

  // ── GET /api/callbacks ─────────────────────────────────────────
  fastify.get('/api/callbacks', async (_request, reply) => {
    try {
      const mockCallbacks = [
        {
          id: 201,
          leadId: 103,
          lead: { id: 103, name: 'Charlie Miller', phoneNumber: '+12065551103', company: 'Hooli' },
          agentId: 1,
          agent: { id: 1, name: 'Sarah Jenkins', extension: '101' },
          scheduledFor: new Date(Date.now() + 2 * 3600000).toISOString(),
          status: 'PENDING' as const,
          notes: 'Follow up on Twilio pricing plan',
          createdAt: new Date().toISOString()
        },
        {
          id: 202,
          leadId: 104,
          lead: { id: 104, name: 'Diana Thomas', phoneNumber: '+12065551104', company: 'Cyberdyne Systems' },
          agentId: 2,
          agent: { id: 2, name: 'Michael Chen', extension: '102' },
          scheduledFor: new Date(Date.now() + 4.5 * 3600000).toISOString(),
          status: 'PENDING' as const,
          notes: 'Discuss setup migration details',
          createdAt: new Date().toISOString()
        }
      ]
      return mockCallbacks
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      fastify.log.error({ event: 'callbacks_fetch_error', error: message })
      return reply.status(500).send({ error: 'Failed to fetch callbacks' })
    }
  })

  // ── GET /api/callbacks/today ───────────────────────────────────
  fastify.get('/api/callbacks/today', async (_request, reply) => {
    try {
      const mockCallbacks = [
        {
          id: 201,
          leadId: 103,
          lead: { id: 103, name: 'Charlie Miller', phoneNumber: '+12065551103', company: 'Hooli' },
          agentId: 1,
          agent: { id: 1, name: 'Sarah Jenkins', extension: '101' },
          scheduledFor: new Date(Date.now() + 2 * 3600000).toISOString(),
          status: 'PENDING' as const,
          notes: 'Follow up on Twilio pricing plan',
          createdAt: new Date().toISOString()
        },
        {
          id: 202,
          leadId: 104,
          lead: { id: 104, name: 'Diana Thomas', phoneNumber: '+12065551104', company: 'Cyberdyne Systems' },
          agentId: 2,
          agent: { id: 2, name: 'Michael Chen', extension: '102' },
          scheduledFor: new Date(Date.now() + 4.5 * 3600000).toISOString(),
          status: 'PENDING' as const,
          notes: 'Discuss setup migration details',
          createdAt: new Date().toISOString()
        }
      ]
      return mockCallbacks
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      fastify.log.error({ event: 'callbacks_today_fetch_error', error: message })
      return reply.status(500).send({ error: 'Failed to fetch today\'s callbacks' })
    }
  })

  // ── POST /api/callbacks ────────────────────────────────────────
  fastify.post<{ Body: unknown }>('/api/callbacks', async (request, reply) => {
    const parsed = CreateCallbackSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(422).send({ error: parsed.error.flatten() })
    }

    try {
      const callback = await prisma.callbackQueue.create({
        data: {
          leadId:       parsed.data.leadId,
          scheduledFor: new Date(parsed.data.scheduledFor),
          agentId:      parsed.data.agentId,
          notes:        parsed.data.notes,
        },
        include: {
          lead:  { select: { id: true, name: true, phoneNumber: true, company: true } },
          agent: { select: { id: true, name: true, extension: true } },
        },
      })

      fastify.log.info({ event: 'callback_created', id: callback.id, leadId: callback.leadId })
      return reply.status(201).send(callback)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      fastify.log.error({ event: 'callback_create_error', error: message })
      return reply.status(500).send({ error: 'Failed to create callback' })
    }
  })

  // ── PATCH /api/callbacks/:id ───────────────────────────────────
  fastify.patch<{ Params: { id: string }; Body: unknown }>(
    '/api/callbacks/:id',
    async (request, reply) => {
      const id = parseInt(request.params.id, 10)
      if (isNaN(id)) return reply.status(400).send({ error: 'Invalid ID' })

      const parsed = UpdateCallbackSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(422).send({ error: parsed.error.flatten() })
      }

      try {
        const callback = await prisma.callbackQueue.update({
          where: { id },
          data:  { status: parsed.data.status },
        })
        fastify.log.info({ event: 'callback_status_updated', id, status: parsed.data.status })
        return callback
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        fastify.log.error({ event: 'callback_update_error', error: message })
        return reply.status(500).send({ error: 'Failed to update callback' })
      }
    },
  )
}
