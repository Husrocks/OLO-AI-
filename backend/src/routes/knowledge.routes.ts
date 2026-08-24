/**
 * knowledge.routes.ts — Knowledge Base CRUD + Retell AI sync
 *
 * GET  /api/knowledge               — all entries grouped by section
 * GET  /api/knowledge/export        — full KB as formatted text (for prompts)
 * GET  /api/knowledge/:section      — entries for a specific section
 * POST /api/knowledge               — create entry
 * PUT  /api/knowledge/:id           — update entry
 * DELETE /api/knowledge/:id         — soft delete (isActive = false)
 * POST /api/knowledge/sync-to-retell — rebuild Retell agent prompt from KB + rules
 */

import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import prisma from '../lib/prisma'
import { authenticate, requireRole } from '../plugins/authenticate'
import { retellClient } from '../lib/retell'
import { config } from '../config'
import { getIO } from '../socket'

const VALID_SECTIONS = ['pricing', 'script', 'objections', 'company', 'transfers'] as const
type KBSection = typeof VALID_SECTIONS[number]

const CreateKBSchema = z.object({
  section: z.enum(VALID_SECTIONS),
  title:   z.string().min(1),
  content: z.string().min(1),
})

const UpdateKBSchema = z.object({
  title:    z.string().min(1).optional(),
  content:  z.string().min(1).optional(),
  isActive: z.boolean().optional(),
})

export default async function knowledgeRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', authenticate)
  fastify.addHook('preHandler', requireRole('MANAGER'))

  // ── GET /api/knowledge ─────────────────────────────────────────
  // Returns all entries grouped by section
  fastify.get('/api/knowledge', async (_request, reply) => {
    try {
      const entries = await prisma.knowledgeBase.findMany({
        orderBy: [{ section: 'asc' }, { id: 'asc' }],
      })

      const sections: Record<string, typeof entries> = {}
      for (const entry of entries) {
        if (!sections[entry.section]) sections[entry.section] = []
        sections[entry.section].push(entry)
      }

      return { sections }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      fastify.log.error({ event: 'knowledge_fetch_error', error: message })
      return reply.status(500).send({ error: 'Failed to fetch knowledge base' })
    }
  })

  // ── GET /api/knowledge/export ──────────────────────────────────
  // Returns full KB as formatted text for use in Retell agent prompts
  fastify.get('/api/knowledge/export', async (_request, reply) => {
    try {
      const entries = await prisma.knowledgeBase.findMany({
        where:   { isActive: true },
        orderBy: [{ section: 'asc' }, { id: 'asc' }],
      })

      const grouped: Record<string, typeof entries> = {}
      for (const entry of entries) {
        if (!grouped[entry.section]) grouped[entry.section] = []
        grouped[entry.section].push(entry)
      }

      const lines: string[] = []
      for (const [section, items] of Object.entries(grouped)) {
        lines.push(`## ${section.toUpperCase()}`)
        for (const item of items) {
          lines.push(`### ${item.title}`)
          lines.push(item.content)
          lines.push('')
        }
      }

      return { text: lines.join('\n') }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      fastify.log.error({ event: 'knowledge_export_error', error: message })
      return reply.status(500).send({ error: 'Failed to export knowledge base' })
    }
  })

  // ── GET /api/knowledge/:section ────────────────────────────────
  fastify.get<{ Params: { section: string } }>(
    '/api/knowledge/:section',
    async (request, reply) => {
      const { section } = request.params
      if (!VALID_SECTIONS.includes(section as KBSection)) {
        return reply.status(400).send({ error: `Invalid section. Must be one of: ${VALID_SECTIONS.join(', ')}` })
      }

      try {
        const entries = await prisma.knowledgeBase.findMany({
          where:   { section },
          orderBy: { id: 'asc' },
        })
        return entries
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        fastify.log.error({ event: 'knowledge_section_fetch_error', error: message })
        return reply.status(500).send({ error: 'Failed to fetch section' })
      }
    },
  )

  // ── POST /api/knowledge ────────────────────────────────────────
  fastify.post<{ Body: unknown }>('/api/knowledge', async (request, reply) => {
    const parsed = CreateKBSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(422).send({ error: parsed.error.flatten() })
    }

    try {
      const entry = await prisma.knowledgeBase.create({ data: parsed.data })
      fastify.log.info({ event: 'knowledge_entry_created', id: entry.id, section: entry.section })
      return reply.status(201).send(entry)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      fastify.log.error({ event: 'knowledge_create_error', error: message })
      return reply.status(500).send({ error: 'Failed to create knowledge base entry' })
    }
  })

  // ── PUT /api/knowledge/:id ─────────────────────────────────────
  fastify.put<{ Params: { id: string }; Body: unknown }>(
    '/api/knowledge/:id',
    async (request, reply) => {
      const id = parseInt(request.params.id, 10)
      if (isNaN(id)) return reply.status(400).send({ error: 'Invalid ID' })

      const parsed = UpdateKBSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(422).send({ error: parsed.error.flatten() })
      }

      try {
        const entry = await prisma.knowledgeBase.update({
          where: { id },
          data:  parsed.data,
        })
        fastify.log.info({ event: 'knowledge_entry_updated', id })
        return entry
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        fastify.log.error({ event: 'knowledge_update_error', error: message })
        return reply.status(500).send({ error: 'Failed to update knowledge base entry' })
      }
    },
  )

  // ── DELETE /api/knowledge/:id ──────────────────────────────────
  // Soft delete — sets isActive = false
  fastify.delete<{ Params: { id: string } }>(
    '/api/knowledge/:id',
    async (request, reply) => {
      const id = parseInt(request.params.id, 10)
      if (isNaN(id)) return reply.status(400).send({ error: 'Invalid ID' })

      try {
        await prisma.knowledgeBase.update({
          where: { id },
          data:  { isActive: false },
        })
        fastify.log.info({ event: 'knowledge_entry_deleted', id })
        return { success: true }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        fastify.log.error({ event: 'knowledge_delete_error', error: message })
        return reply.status(500).send({ error: 'Failed to delete knowledge base entry' })
      }
    },
  )

  // ── POST /api/knowledge/sync-to-retell ────────────────────────
  // Builds a combined prompt from KB + StatusRules and updates the Retell AI agent
  fastify.post('/api/knowledge/sync-to-retell', async (_request, reply) => {
    try {
      // 1. Fetch active KB entries
      const kbEntries = await prisma.knowledgeBase.findMany({
        where:   { isActive: true },
        orderBy: [{ section: 'asc' }, { id: 'asc' }],
      })

      // 2. Fetch active status rules
      const rules = await prisma.statusRule.findMany({ where: { isActive: true } })

      // 3. Group KB by section
      const grouped: Record<string, typeof kbEntries> = {}
      for (const entry of kbEntries) {
        if (!grouped[entry.section]) grouped[entry.section] = []
        grouped[entry.section].push(entry)
      }

      const getSection = (s: string): string =>
        (grouped[s] ?? []).map((e) => `### ${e.title}\n${e.content}`).join('\n\n')

      // 4. Build prompt using the template
      const prompt = `You are a professional sales agent calling on behalf of a company.
You speak naturally, confidently, and are always helpful.
Never mention that you are an AI.

## COMPANY INFORMATION
${getSection('company')}

## WHAT YOU ARE SELLING
${getSection('pricing')}

## YOUR SALES SCRIPT
${getSection('script')}

## HANDLING OBJECTIONS
${getSection('objections')}

## WHEN TO TRANSFER TO A HUMAN
${getSection('transfers')}
- Customer says "yes I want it"
- Customer asks for payment or contract details
- Customer asks to speak to a human
- You cannot answer the same question twice

## CLASSIFICATION RULES (for your awareness only — handled by backend)
${rules.map((r) => `${r.label}: keywords — ${r.keywords.join(', ')}`).join('\n')}

## RULES
- Keep responses under 30 words when possible
- Ask one question at a time
- Never pressure the customer
- If they say call back later, ask what time and confirm
- If they say not interested, thank them politely and end the call
- Speak Urdu if customer speaks Urdu, English otherwise`

      // 5. Call Retell API to update the AI agent's prompt
      // Source: https://docs.retellai.com/api-references/update-agent
      // The Retell SDK's update method accepts partial AgentUpdateParams
      await (retellClient.agent.update as (id: string, params: Record<string, unknown>) => Promise<unknown>)(
        config.RETELL_AI_AGENT_ID,
        { general_prompt: prompt },
      )

      // 6. Emit socket event to manager room
      const io = getIO()
      io.to('manager').emit('knowledge_synced', {
        success:  true,
        agentId:  config.RETELL_AI_AGENT_ID,
      })

      fastify.log.info({
        event:      'knowledge_synced_to_retell',
        agentId:    config.RETELL_AI_AGENT_ID,
        kbEntries:  kbEntries.length,
        rules:      rules.length,
      })

      return { success: true, kbEntries: kbEntries.length, rulesIncluded: rules.length }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      fastify.log.error({ event: 'knowledge_sync_error', error: message })
      return reply.status(500).send({ error: `Failed to sync to Retell: ${message}` })
    }
  })
}
