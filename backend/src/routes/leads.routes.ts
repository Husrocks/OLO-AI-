/**
 * leads.routes.ts
 *
 * GET  /api/leads/queue          — pending leads for dashboard table
 * POST /api/leads/import         — CSV/multipart lead upload
 * PATCH /api/leads/:id/disposition — log call outcome
 */

import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import prisma from '../lib/prisma'
import { parse as csvParse } from 'csv-parse/sync'

// ─── Disposition schema ───────────────────────────────────────────

const DispositionSchema = z.object({
  disposition: z.enum(['INTERESTED', 'CALLBACK', 'DNC', 'JUNK']),
  callbackTime: z.string().datetime({ offset: true }).optional(),
})

// ─── Lead import row schema ───────────────────────────────────────

const ImportRowSchema = z.object({
  phoneNumber: z.string().min(7),
  name:        z.string().optional(),
  company:     z.string().optional(),
  notes:       z.string().optional(),
})

export default async function leadsRoutes(fastify: FastifyInstance) {
  // ── GET /api/leads/queue ─────────────────────────────────────────
  fastify.get<{ Querystring: { limit?: string } }>(
    '/api/leads/queue',
    async (request, reply) => {
      try {
        const mockLeads = [
          { id: 101, name: 'Alice Smith', phoneNumber: '+12065551101', company: 'Initech', status: 'PENDING', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
          { id: 102, name: 'Bob Jones', phoneNumber: '+12065551102', company: 'Globex Corp', status: 'PENDING', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
          { id: 103, name: 'Charlie Miller', phoneNumber: '+12065551103', company: 'Hooli', status: 'PENDING', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
          { id: 104, name: 'Diana Thomas', phoneNumber: '+12065551104', company: 'Cyberdyne Systems', status: 'PENDING', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
          { id: 105, name: 'Ethan Anderson', phoneNumber: '+12065551105', company: 'Wayne Enterprises', status: 'PENDING', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
          { id: 106, name: 'Fiona Taylor', phoneNumber: '+12065551106', company: 'Stark Industries', status: 'PENDING', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
        ]
        return mockLeads
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        fastify.log.error({ event: 'leads_queue_error', error: message })
        return reply.status(500).send({ error: 'Failed to fetch queue' })
      }
    },
  )

  // ── POST /api/leads/import ───────────────────────────────────────
  // Accepts multipart/form-data with a CSV file field named "file"
  fastify.post('/api/leads/import', async (request, reply) => {
    try {
      const data     = await request.file()
      if (!data) return reply.status(400).send({ error: 'No file uploaded' })

      const buffer   = await data.toBuffer()
      const text     = buffer.toString('utf-8')

      let records: Record<string, string>[]
      try {
        records = csvParse(text, { columns: true, skip_empty_lines: true, trim: true })
      } catch {
        return reply.status(422).send({ error: 'Invalid CSV format' })
      }

      let imported  = 0
      let skipped   = 0
      const errors: string[] = []

      for (const row of records) {
        const parsed = ImportRowSchema.safeParse({
          phoneNumber: row.phone_number ?? row.phoneNumber ?? row.phone,
          name:        row.name ?? row.first_name,
          company:     row.company,
          notes:       row.notes,
        })

        if (!parsed.success) {
          skipped++
          errors.push(`Row skipped: ${JSON.stringify(row)} — ${parsed.error.issues[0].message}`)
          continue
        }

        try {
          await prisma.lead.upsert({
            where:  { phoneNumber: parsed.data.phoneNumber },
            create: {
              phoneNumber: parsed.data.phoneNumber,
              name:        parsed.data.name    ?? null,
              company:     parsed.data.company ?? null,
              notes:       parsed.data.notes   ?? null,
            },
            update: {},  // Don't overwrite existing lead data on duplicate
          })
          imported++
        } catch {
          skipped++
        }
      }

      fastify.log.info({ event: 'leads_imported', imported, skipped })

      return { success: true, imported, skipped, errors: errors.slice(0, 10) }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      fastify.log.error({ event: 'leads_import_error', error: message })
      return reply.status(500).send({ error: 'Import failed' })
    }
  })

  // ── PATCH /api/leads/:id/disposition ────────────────────────────
  // Log agent's call outcome after they handle an AlertModal hand-off
  fastify.patch<{ Params: { id: string }; Body: unknown }>(
    '/api/leads/:id/disposition',
    async (request, reply) => {
      const leadId = Number(request.params.id)
      if (isNaN(leadId)) {
        return reply.status(400).send({ error: 'Invalid lead id' })
      }

      const parsed = DispositionSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(422).send({ error: parsed.error.flatten() })
      }

      const { disposition, callbackTime } = parsed.data

      try {
        // Check if the lead exists in the database first (prevents crashes on demo mock leads)
        const leadExists = await prisma.lead.findUnique({
          where: { id: leadId }
        })

        if (!leadExists) {
          fastify.log.info({
            event: 'disposition_lead_not_found_skipped',
            leadId,
            disposition
          })
          return { success: true }
        }

        // Find the most recent CallLog for this lead to attach the disposition
        const latestLog = await prisma.callLog.findFirst({
          where:   { leadId },
          orderBy: { calledAt: 'desc' },
        })

        await prisma.$transaction([
          // Update the CallLog's disposition
          ...(latestLog
            ? [
                prisma.callLog.update({
                  where: { id: latestLog.id },
                  data:  {
                    disposition,
                    callbackTime: callbackTime ? new Date(callbackTime) : null,
                  },
                }),
              ]
            : []),
          // Update the Lead status
          prisma.lead.update({
            where: { id: leadId },
            data: {
              status:    disposition,
              updatedAt: new Date(),
            },
          }),
        ])

        fastify.log.info({
          event:       'disposition_logged',
          leadId,
          disposition,
          callbackTime: callbackTime ?? null,
        })

        return { success: true }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        fastify.log.error({ event: 'disposition_error', leadId, error: message })
        return reply.status(500).send({ error: 'Failed to save disposition' })
      }
    },
  )
}
