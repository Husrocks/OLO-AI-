/**
 * index.ts — OLO AI Call Center Platform — Fastify entry point
 *
 * Route structure:
 *   /api/dialer/*          — session control (start/pause/stop/config)
 *   /api/leads/*           — lead queue + CSV import + disposition
 *   /api/agents/*          — agent list + RC sync
 *   /api/knowledge/*       — knowledge base CRUD + Retell sync
 *   /api/callbacks/*       — callback queue management
 *   /api/webhooks/retell   — Retell AI call event webhook (MUST stay before other parsers)
 *   /api/status-rules/*    — auto-classification rules
 *   /api/dashboard/*       — session stats
 *   /api/auth/*            — login + me
 *   /api/settings/*        — platform settings
 *   /health                — health check
 */

import fastify from 'fastify'
import cors from '@fastify/cors'
import multipart from '@fastify/multipart'
import { config } from './config'
import prisma from './lib/prisma'
import { redis } from './lib/redis'

import { initSocket, startStatsBroadcaster, getIO } from './socket'
import { startCallbackChecker } from './lib/callback-checker'
import './worker/processor' // Start the BullMQ worker

// ── Route handlers ───────────────────────────────────────────────
import dialerRoutes       from './routes/dialer.routes'
import leadsRoutes        from './routes/leads.routes'
import agentsRoutes       from './routes/agents.routes'
import retellRoutes       from './routes/retell.routes'
import statusRulesRoutes  from './routes/status-rules.routes'
import callLogsRoutes     from './routes/call-logs.routes'
import dashboardRoutes    from './routes/dashboard.routes'
import authRoutes         from './routes/auth.routes'
import settingsRoutes     from './routes/settings.routes'
import knowledgeRoutes    from './routes/knowledge.routes'
import callbacksRoutes    from './routes/callbacks.routes'

// ─── Server setup ─────────────────────────────────────────────────

const server = fastify({
  logger: {
    // Structured JSON logging so events are grep-able by callId / leadId / event
    transport:
      process.env.NODE_ENV === 'production'
        ? undefined // raw JSON in production
        : { target: 'pino-pretty', options: { colorize: true } },
  },
})

// ── Plugins ──────────────────────────────────────────────────────

server.register(cors, { origin: config.FRONTEND_URL })
server.register(multipart)

// ── Socket.io ────────────────────────────────────────────────────

initSocket(server)
startStatsBroadcaster()

// ── Routes ───────────────────────────────────────────────────────
//
// IMPORTANT: retellRoutes registers its own raw content-type parser for
// /api/webhooks/retell (needed for Retell.verify()). It must be registered
// BEFORE any global JSON parser or body pre-parser would conflict.
//
// The other routes receive ordinary parsed JSON bodies as usual.

server.register(retellRoutes)  // First — owns raw body parsing for /api/webhooks/retell
server.register(dialerRoutes)
server.register(leadsRoutes)
server.register(agentsRoutes)
server.register(statusRulesRoutes)
server.register(callLogsRoutes)
server.register(dashboardRoutes)
server.register(authRoutes)
server.register(settingsRoutes)
server.register(knowledgeRoutes)
server.register(callbacksRoutes)

// ── Health check ─────────────────────────────────────────────────

server.get('/health', async () => {
  return { status: 'ok', timestamp: new Date(), mode: config.TELEPHONY_MODE }
})

// ── Graceful shutdown ─────────────────────────────────────────────

const listeners = ['SIGINT', 'SIGTERM']
listeners.forEach((signal) => {
  process.on(signal, async () => {
    server.log.info({ event: 'server_shutting_down', signal })
    await server.close()
    await prisma.$disconnect()
    redis.quit()
    process.exit(0)
  })
})

// ── Start ─────────────────────────────────────────────────────────

const start = async () => {
  try {
    // Clean up any stale active dialer sessions and leads from previous crash/restart
    await prisma.dialerSession.updateMany({
      where: { endedAt: null },
      data: { endedAt: new Date() }
    })
    await prisma.lead.updateMany({
      where: { status: 'DIALING' },
      data: { status: 'PENDING' }
    })
    server.log.info({ event: 'startup_stale_dialer_cleanup_completed' })

    await server.listen({ port: config.PORT, host: '0.0.0.0' })
    server.log.info({
      event:          'server_started',
      port:           config.PORT,
      telephonyMode:  config.TELEPHONY_MODE,
      webhookUrl:     config.RETELL_WEBHOOK_URL,
    })

    // Start background callback checker — emits 'callback_due' to manager/agent rooms
    startCallbackChecker(getIO())
  } catch (err) {
    server.log.error({ event: 'server_start_failed', error: (err as Error).message })
    process.exit(1)
  }
}

start()
