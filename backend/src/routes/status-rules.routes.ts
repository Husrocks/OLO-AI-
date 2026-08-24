import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { LeadStatus, RuleAction } from '@prisma/client'
import prisma from '../lib/prisma'
import { authenticate, requireRole } from '../plugins/authenticate'

const CreateRuleSchema = z.object({
  statusKey: z.nativeEnum(LeadStatus),
  label:     z.string().min(1),
  emoji:     z.string().optional(),
  keywords:  z.array(z.string()),
  action:    z.nativeEnum(RuleAction),
  isActive:  z.boolean().default(true),
})

const UpdateRuleSchema = CreateRuleSchema.partial()

export default async function statusRulesRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', authenticate)
  fastify.addHook('preHandler', requireRole('MANAGER'))

  // ── GET /api/status-rules ───────────────────────────────────────
  fastify.get('/api/status-rules', async (_request, reply) => {
    try {
      const rules = await prisma.statusRule.findMany({
        orderBy: { id: 'asc' },
      })
      return rules
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      fastify.log.error({ event: 'status_rules_fetch_error', error: message })
      return reply.status(500).send({ error: 'Failed to fetch status rules' })
    }
  })

  // ── POST /api/status-rules ──────────────────────────────────────
  fastify.post<{ Body: unknown }>('/api/status-rules', async (request, reply) => {
    const parsed = CreateRuleSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(422).send({ error: parsed.error.flatten() })
    }

    try {
      const rule = await prisma.statusRule.create({
        data: {
          ...parsed.data,
          isCustom: true,
        },
      })
      fastify.log.info({ event: 'status_rule_created', ruleId: rule.id })
      return reply.status(201).send(rule)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      fastify.log.error({ event: 'status_rule_create_error', error: message })
      return reply.status(500).send({ error: 'Failed to create status rule' })
    }
  })

  // ── PATCH /api/status-rules/:id ─────────────────────────────────
  fastify.patch<{ Params: { id: string }; Body: unknown }>(
    '/api/status-rules/:id',
    async (request, reply) => {
      const id = parseInt(request.params.id, 10)
      if (isNaN(id)) return reply.status(400).send({ error: 'Invalid ID' })

      const parsed = UpdateRuleSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(422).send({ error: parsed.error.flatten() })
      }

      try {
        const rule = await prisma.statusRule.update({
          where: { id },
          data: parsed.data,
        })
        fastify.log.info({ event: 'status_rule_updated', ruleId: rule.id })
        return rule
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        fastify.log.error({ event: 'status_rule_update_error', error: message })
        return reply.status(500).send({ error: 'Failed to update status rule' })
      }
    }
  )

  // ── DELETE /api/status-rules/:id ────────────────────────────────
  fastify.delete<{ Params: { id: string } }>(
    '/api/status-rules/:id',
    async (request, reply) => {
      const id = parseInt(request.params.id, 10)
      if (isNaN(id)) return reply.status(400).send({ error: 'Invalid ID' })

      try {
        const rule = await prisma.statusRule.findUnique({ where: { id } })
        if (!rule) return reply.status(404).send({ error: 'Not found' })

        if (!rule.isCustom) {
          return reply.status(403).send({ error: 'Cannot delete default rules' })
        }

        await prisma.statusRule.delete({ where: { id } })
        fastify.log.info({ event: 'status_rule_deleted', ruleId: id })
        return { success: true }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        fastify.log.error({ event: 'status_rule_delete_error', error: message })
        return reply.status(500).send({ error: 'Failed to delete status rule' })
      }
    }
  )
}
