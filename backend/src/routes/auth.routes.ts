import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import prisma from '../lib/prisma'
import { verifyPassword, signToken } from '../lib/auth'
import { authenticate } from '../plugins/authenticate'

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

export default async function authRoutes(fastify: FastifyInstance) {
  // ── POST /api/auth/login ───────────────────────────────────────
  fastify.post<{ Body: unknown }>('/api/auth/login', async (request, reply) => {
    const parsed = LoginSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(422).send({ error: parsed.error.flatten() })
    }

    const { email, password } = parsed.data

    try {
      const agent = await prisma.agent.findUnique({ where: { email } })
      
      if (!agent) {
        return reply.status(401).send({ error: 'Invalid email or password' })
      }

      if (!agent.isActive) {
        return reply.status(403).send({ error: 'Account is deactivated' })
      }

      const isValid = await verifyPassword(password, agent.passwordHash)
      if (!isValid) {
        return reply.status(401).send({ error: 'Invalid email or password' })
      }

      const token = signToken({ id: agent.id, role: agent.role })

      fastify.log.info({ event: 'auth_login_success', agentId: agent.id, role: agent.role })
      
      return reply.status(200).send({
        token,
        user: {
          id: agent.id,
          name: agent.name,
          email: agent.email,
          role: agent.role,
        }
      })
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      fastify.log.error({ event: 'auth_login_error', error: message })
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // ── GET /api/auth/me ───────────────────────────────────────────
  fastify.get(
    '/api/auth/me',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const userId = request.user?.id
      if (!userId) return reply.status(401).send({ error: 'Unauthorized' })

      try {
        const agent = await prisma.agent.findUnique({
          where: { id: userId },
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            extension: true,
            isActive: true,
            notifyBeep: true,
            notifyBrowser: true,
          }
        })
        
        if (!agent) return reply.status(404).send({ error: 'User not found' })
        
        return agent
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        fastify.log.error({ event: 'auth_me_error', error: message })
        return reply.status(500).send({ error: 'Internal server error' })
      }
    }
  )
}
