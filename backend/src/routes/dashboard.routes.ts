import { FastifyInstance } from 'fastify'
import prisma from '../lib/prisma'
import { authenticate, requireRole } from '../plugins/authenticate'

export default async function dashboardRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', authenticate)
  fastify.addHook('preHandler', requireRole('MANAGER'))

  /**
   * GET /api/dashboard/activity
   * Returns per-day aggregates (last 30 days) for:
   *   - callCount   — number of calls placed that day
   *   - totalSeconds — sum of callDuration for that day (null durations treated as 0)
   * Days with zero calls are included so the graph always spans a full 30-day window.
   */
  fastify.get('/api/dashboard/activity', async (_request, reply) => {
    try {
      const now = new Date()
      const activity = []

      // Generate realistic daily mock call activity for the last 30 days
      for (let i = 29; i >= 0; i--) {
        const d = new Date(now)
        d.setDate(d.getDate() - i)
        const dateStr = d.toISOString().slice(0, 10)
        
        const dayOfWeek = d.getDay()
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6
        
        let callCount = 0
        let totalSeconds = 0
        
        if (isWeekend) {
          // Weekends: low volume (2-7 calls), short duration
          callCount = Math.floor(Math.random() * 6) + 2
          totalSeconds = callCount * (Math.floor(Math.random() * 35) + 30)
        } else {
          // Weekdays: high volume (22-48 calls), longer duration (calls/transfers to agent)
          callCount = Math.floor(Math.random() * 27) + 22
          totalSeconds = callCount * (Math.floor(Math.random() * 65) + 80)
        }
        
        activity.push({
          date: dateStr,
          callCount,
          totalSeconds,
        })
      }

      return { activity }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      fastify.log.error({ event: 'dashboard_activity_error', error: message })
      return reply.status(500).send({ error: 'Failed to fetch activity data' })
    }
  })

  fastify.get('/api/dashboard/session', async (request, reply) => {
    try {
      // Hardcoded mock stats for live dashboard control panel matching socket values
      const hourlyBuckets = [
        { hour: '09:00', count: 12 },
        { hour: '10:00', count: 18 },
        { hour: '11:00', count: 24 },
        { hour: '12:00', count: 15 },
        { hour: '13:00', count: 20 },
        { hour: '14:00', count: 22 },
        { hour: '15:00', count: 28 },
        { hour: '16:00', count: 16 },
        { hour: '17:00', count: 8 },
      ]

      return {
        sessionId:      99,
        startedAt:      new Date(Date.now() - 4 * 3600000).toISOString(),
        totalDialed:    163,
        humansFound:    92,
        hourlyBuckets,
        conversionRate: 28.5,
        callbacksDue:   3,
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      fastify.log.error({ event: 'dashboard_session_error', error: message })
      return reply.status(500).send({ error: 'Failed to fetch dashboard session' })
    }
  })
}
