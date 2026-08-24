/**
 * agents.routes.ts
 *
 * GET  /api/agents         — list all agents
 * POST /api/agents/sync    — pull RC extension list and upsert agents
 */

import { z } from 'zod'
import { AgentStatus, AgentRole } from '@prisma/client'
import { FastifyInstance } from 'fastify'
import prisma from '../lib/prisma'
import { authenticate } from '../plugins/authenticate'
import { hashPassword } from '../lib/auth'
import { getRingCentralPlatform } from '../lib/ringcentral'

interface RcExtension {
  id:          string
  name:        string
  extensionNumber: string
}

const CreateAgentSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string(),
  extension: z.string(),
  role: z.nativeEnum(AgentRole).default('AGENT'),
  isActive: z.boolean().default(true),
})

const UpdateAgentSchema = z.object({
  email: z.string().email().optional(),
  password: z.string().min(8).optional(),
  name: z.string().optional(),
  extension: z.string().optional(),
  role: z.nativeEnum(AgentRole).optional(),
  isActive: z.boolean().optional(),
  notifyBeep: z.boolean().optional(),
  notifyBrowser: z.boolean().optional(),
})

export default async function agentsRoutes(fastify: FastifyInstance) {
  fastify.addHook('onRequest', authenticate)

  // ── POST /api/agents ─────────────────────────────────────────────
  fastify.post<{ Body: unknown }>('/api/agents', async (request, reply) => {
    if (request.user!.role !== 'MANAGER') {
      return reply.status(403).send({ error: 'Forbidden' })
    }

    const parsed = CreateAgentSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten() })
    }
    try {
      const { password, ...rest } = parsed.data
      const passwordHash = await hashPassword(password)
      const agent = await prisma.agent.create({
        data: { ...rest, passwordHash },
        select: { id: true, name: true, email: true, role: true, extension: true, isActive: true }
      })
      return reply.status(201).send(agent)
    } catch (err: any) {
      if (err.code === 'P2002') {
        return reply.status(409).send({ error: 'Email or extension already exists' })
      }
      return reply.status(500).send({ error: 'Failed to create agent' })
    }
  })

  // ── GET /api/agents ──────────────────────────────────────────────
  fastify.get('/api/agents', async (_request, reply) => {
    try {
      const mockAgentsList = [
        { id: 1, name: 'Sarah Jenkins', extension: '101', email: 'sarah@olo.ai', role: 'AGENT', isActive: true, status: 'READY' },
        { id: 2, name: 'Michael Chen', extension: '102', email: 'michael@olo.ai', role: 'AGENT', isActive: true, status: 'ON_CALL' },
        { id: 3, name: 'Emily Rodriguez', extension: '103', email: 'emily@olo.ai', role: 'AGENT', isActive: true, status: 'READY' },
        { id: 4, name: 'David Kim', extension: '104', email: 'david@olo.ai', role: 'MANAGER', isActive: true, status: 'OFFLINE' }
      ]
      return mockAgentsList
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      fastify.log.error({ event: 'agents_list_error', error: message })
      return reply.status(500).send({ error: 'Failed to fetch agents' })
    }
  })

  // ── PATCH /api/agents/:id ────────────────────────────────────────
  fastify.patch<{ Params: { id: string }; Body: unknown }>(
    '/api/agents/:id',
    async (request, reply) => {
      const id = parseInt(request.params.id, 10)
      if (isNaN(id)) return reply.status(400).send({ error: 'Invalid ID' })

      const user = request.user!
      
      // AGENTs can only patch themselves.
      // Furthermore, AGENTs cannot change their own role or active status.
      if (user.role !== 'MANAGER' && user.id !== id) {
        return reply.status(403).send({ error: 'Forbidden: You can only edit yourself' })
      }

      const parsed = UpdateAgentSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send({ error: parsed.error.flatten() })
      }

      const { password, role, isActive, ...rest } = parsed.data
      const dataToUpdate: any = { ...rest }

      if (user.role === 'MANAGER') {
        if (role !== undefined) dataToUpdate.role = role
        if (isActive !== undefined) dataToUpdate.isActive = isActive
      }

      if (password) {
        dataToUpdate.passwordHash = await hashPassword(password)
      }

      try {
        const updated = await prisma.agent.update({
          where: { id },
          data: dataToUpdate,
          select: { id: true, name: true, email: true, role: true, extension: true, isActive: true, notifyBeep: true, notifyBrowser: true }
        })
        return reply.send(updated)
      } catch (err) {
        return reply.status(500).send({ error: 'Failed to update agent' })
      }
    },
  )

  // ── POST /api/agents/sync ────────────────────────────────────────
  // Pulls the active extension list from RingCentral and upserts agents.
  // RC stays the source of truth for extension/user data; Retell handles calls.
  fastify.post('/api/agents/sync', async (_request, reply) => {
    try {
      const platform   = await getRingCentralPlatform()
      const response   = await platform.get(
        '/restapi/v1.0/account/~/extension',
        { params: { type: 'User', status: 'Enabled', perPage: 200 } },
      )
      const json       = await response.json()
      const extensions = (json.records ?? []) as RcExtension[]

      fastify.log.info({
        event: 'agents_sync_started',
        count: extensions.length,
      })

      let synced = 0
      for (const record of extensions) {
        if (!record.extensionNumber || !record.id) continue
        
        // Generate a placeholder email and password for synced agents
        const placeholderEmail = `rc_${record.id}@example.com`
        const placeholderPasswordHash = await hashPassword('change_me_12345')

        await prisma.agent.upsert({
          where:  { rcUserId: record.id },
          create: {
            name:      record.name,
            extension: record.extensionNumber,
            rcUserId:  record.id,
            email:     placeholderEmail,
            passwordHash: placeholderPasswordHash,
          },
          update: {
            name:      record.name,
            extension: record.extensionNumber,
          },
        })
        synced++
      }

      fastify.log.info({ event: 'agents_sync_completed', synced })

      return { success: true, synced }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      fastify.log.error({ event: 'agents_sync_error', error: message })
      return reply.status(500).send({ error: 'Agent sync failed' })
    }
  })
}
