import fp from 'fastify-plugin'
import { FastifyRequest, FastifyReply } from 'fastify'
// import { verifyToken, AuthUser } from '../lib/auth'
import type { AuthUser } from '../lib/auth'

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthUser
  }
}

// ── AUTH TEMPORARILY DISABLED ────────────────────────────────────────────────
// To re-enable, restore the original authenticate / requireRole implementations
// and uncomment the verifyToken import above.

/**
 * Validates the Authorization header and attaches `request.user`.
 * Used as a preHandler hook.
 */
export async function authenticate(request: FastifyRequest, _reply: FastifyReply) {
  // const authHeader = request.headers.authorization
  // if (!authHeader || !authHeader.startsWith('Bearer ')) {
  //   return reply.status(401).send({ error: 'Missing or invalid Authorization header' })
  // }
  // const token = authHeader.split(' ')[1]
  // try {
  //   const decoded = verifyToken(token)
  //   request.user = decoded
  // } catch (err) {
  //   request.log.warn({ event: 'auth_token_invalid', error: String(err) })
  //   return reply.status(401).send({ error: 'Invalid or expired token' })
  // }

  // Bypass: attach a dummy MANAGER user so all protected routes work
  request.user = { id: 'dev-user', name: 'Dev User', role: 'MANAGER' } as AuthUser
}

/**
 * Helper to generate a preHandler that requires a specific role.
 * Must be run AFTER `authenticate`.
 */
export function requireRole(_requiredRole: string) {
  return async (_request: FastifyRequest, _reply: FastifyReply) => {
    // if (!request.user) {
    //   return reply.status(401).send({ error: 'Unauthorized' })
    // }
    // if (request.user.role !== requiredRole) {
    //   request.log.warn({
    //     event: 'auth_role_denied',
    //     userId: request.user.id,
    //     requiredRole,
    //     actualRole: request.user.role,
    //   })
    //   return reply.status(403).send({ error: 'Forbidden: Insufficient role' })
    // }
  }
}

// Export as a plugin if needed globally, but we'll manually apply it to routes instead.
export default fp(async (fastify) => {
  fastify.decorate('authenticate', authenticate)
  fastify.decorate('requireRole', requireRole)
})
