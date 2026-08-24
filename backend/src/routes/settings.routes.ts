import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import prisma from '../lib/prisma'
import { redis } from '../lib/redis'
import { authenticate, requireRole } from '../plugins/authenticate'
import { CALL_GAP_REDIS_KEY } from './dialer.routes'

const UpdateSettingsSchema = z.object({
  defaultCallGapSeconds: z.number().min(1),
  defaultTimeoutSeconds: z.number().min(5),
  defaultOutgoingNumber: z.string().nullable().optional(),
})

export default async function settingsRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', authenticate)
  fastify.addHook('preHandler', requireRole('MANAGER'))

  // ── GET /api/settings ──────────────────────────────────────────
  fastify.get('/api/settings', async (_request, reply) => {
    try {
      let settings = await prisma.platformSettings.findUnique({ where: { id: 1 } })
      if (!settings) {
        settings = await prisma.platformSettings.create({ data: { id: 1 } })
      }
      return reply.send(settings)
    } catch (err: unknown) {
      fastify.log.error({ event: 'settings_get_error', error: String(err) })
      return reply.status(500).send({ error: 'Failed to fetch settings' })
    }
  })

  // ── PUT /api/settings ──────────────────────────────────────────
  fastify.put<{ Body: unknown }>('/api/settings', async (request, reply) => {
    const parsed = UpdateSettingsSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten() })
    }

    try {
      const data = parsed.data
      const settings = await prisma.platformSettings.upsert({
        where: { id: 1 },
        create: { id: 1, ...data },
        update: data,
      })

      // Sync call gap to Redis so dialer worker gets it immediately
      await redis.set(CALL_GAP_REDIS_KEY, String(data.defaultCallGapSeconds * 1000))
      
      fastify.log.info({ event: 'settings_updated', settings })
      return reply.send(settings)
    } catch (err: unknown) {
      fastify.log.error({ event: 'settings_put_error', error: String(err) })
      return reply.status(500).send({ error: 'Failed to update settings' })
    }
  })
}
