import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { DialerMode } from '@prisma/client'
import prisma from '../lib/prisma'
import { authenticate } from '../plugins/authenticate'

const QuerySchema = z.object({
  page:        z.string().regex(/^\d+$/).transform(Number).default('1'),
  pageSize:    z.string().regex(/^\d+$/).transform(Number).default('50'),
  mode:        z.nativeEnum(DialerMode).optional(),
  disposition: z.string().optional(),
  agentId:     z.string().regex(/^\d+$/).transform(Number).optional(),
  startDate:   z.string().datetime().optional(),
  endDate:     z.string().datetime().optional(),
})

export default async function callLogsRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', authenticate)

  fastify.get<{ Querystring: unknown }>('/api/call-logs', async (request, reply) => {
    const parsed = QuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten() })
    }

    const { page, pageSize, mode, disposition, agentId, startDate, endDate } = parsed.data

    const where: any = {}
    if (mode) where.mode = mode
    if (disposition) where.disposition = disposition

    // Role-based scoping
    const user = request.user!
    if (user.role === 'MANAGER') {
      if (agentId) where.agentId = agentId
    } else {
      // AGENT can only see their own logs
      where.agentId = user.id
    }

    if (startDate || endDate) {
      where.calledAt = {}
      if (startDate) where.calledAt.gte = new Date(startDate)
      if (endDate)   where.calledAt.lte = new Date(endDate)
    }

    try {
      const mockCallLogs = [
        {
          id: 1,
          lead: { name: 'Sarah Conner', phoneNumber: '+14155552671', company: 'Cyberdyne Systems' },
          agent: { name: 'Sarah Jenkins' },
          mode: 'AI_AGENT' as DialerMode,
          disposition: 'INTERESTED',
          callDuration: 184,
          calledAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
          transcript: 'AI: Hi Sarah, this is OLO AI. I see you requested info on voice solutions?\nLead: Yes, we are looking to replace our Twilio integration.\nAI: Great! I can transfer you to Sarah Jenkins to discuss enterprise pricing.\nLead: Sounds good.',
          callAnalysis: { interestLevel: 'HIGH', sentiment: 'Positive', reason: 'Twilio integration replacement' }
        },
        {
          id: 2,
          lead: { name: 'John Miller', phoneNumber: '+12125559821', company: 'Acme Corp' },
          agent: null,
          mode: 'SCREENER' as DialerMode,
          disposition: 'VOICEMAIL',
          callDuration: 35,
          calledAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
          transcript: 'Lead (voicemail): Hey, this is John. Leave a message after the beep...',
          callAnalysis: { machineDetected: true, action: 'Left voicemail' }
        },
        {
          id: 3,
          lead: { name: 'Emily Davis', phoneNumber: '+13125553311', company: 'Globex Corp' },
          agent: { name: 'Michael Chen' },
          mode: 'AI_AGENT' as DialerMode,
          disposition: 'CALLBACK',
          callDuration: 145,
          calledAt: new Date(Date.now() - 2 * 3600000).toISOString(),
          transcript: 'AI: Hello Emily. Is now a good time?\nLead: No, I am in a meeting. Call me back tomorrow morning.\nAI: Sure, I will schedule a callback for tomorrow.',
          callAnalysis: { callbackScheduled: true, time: 'Tomorrow morning' }
        },
        {
          id: 4,
          lead: { name: 'Robert Thomas', phoneNumber: '+16505556677', company: 'Hooli' },
          agent: null,
          mode: 'SCREENER' as DialerMode,
          disposition: 'BUSY',
          callDuration: 0,
          calledAt: new Date(Date.now() - 3.5 * 3600000).toISOString(),
          transcript: null,
          callAnalysis: null
        },
        {
          id: 5,
          lead: { name: 'Alice Wilson', phoneNumber: '+12065551100', company: 'Initech' },
          agent: { name: 'Emily Rodriguez' },
          mode: 'AI_AGENT' as DialerMode,
          disposition: 'DNC',
          callDuration: 52,
          calledAt: new Date(Date.now() - 5 * 3600000).toISOString(),
          transcript: 'AI: Hi Alice. This is OLO AI.\nLead: Do not call this number again. Take me off your list.\nAI: Understood. I will add you to our DNC list.',
          callAnalysis: { optOut: true }
        }
      ]

      return {
        data: mockCallLogs,
        pagination: {
          page: 1,
          pageSize: 20,
          totalItems: mockCallLogs.length,
          totalPages: 1,
        },
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      fastify.log.error({ event: 'call_logs_fetch_error', error: message })
      return reply.status(500).send({ error: 'Failed to fetch call logs' })
    }
  })
}
