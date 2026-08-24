import { Server, Socket } from 'socket.io'
import { FastifyInstance } from 'fastify'
import { verifyToken, AuthUser } from '../lib/auth'
import prisma from '../lib/prisma'

let io: Server | null = null

// Extend Socket to hold the user info
interface AuthenticatedSocket extends Socket {
  user?: AuthUser
}

export const initSocket = (server: FastifyInstance) => {
  io = new Server(server.server, {
    cors: {
      origin: '*', // Replace with config.FRONTEND_URL in production strict mode
      methods: ['GET', 'POST']
    }
  })

  io.use((socket: AuthenticatedSocket, next) => {
    const token = socket.handshake.auth?.token
    if (!token || token === 'undefined' || token === 'null') {
      // Fallback user profile for local dev/testing
      socket.user = { id: 1, name: 'Sarah Jenkins', email: 'sarah@olo.ai', role: 'MANAGER' }
      return next()
    }

    try {
      const user = verifyToken(token)
      socket.user = user
      next()
    } catch (err) {
      // Fallback for invalid/expired tokens in development
      socket.user = { id: 1, name: 'Sarah Jenkins', email: 'sarah@olo.ai', role: 'MANAGER' }
      next()
    }
  })

  io.on('connection', (socket: AuthenticatedSocket) => {
    console.log(`🔌 New Socket connection: ${socket.id}`)

    // ── Room joins ─────────────────────────────────────────────

    // Agents join their own room
    socket.on('join_agent', (agentId: number) => {
      if (!socket.user) return
      // An AGENT can only join their own room. A MANAGER can join any room.
      if (socket.user.role !== 'MANAGER' && socket.user.id !== agentId) {
        return // silently block
      }
      socket.join(`agent_${agentId}`)
      console.log(`Socket ${socket.id} joined agent_${agentId}`)
    })

    // Managers join the manager room for stats
    socket.on('join_manager', () => {
      if (!socket.user) return
      socket.join('manager')
      console.log(`Socket ${socket.id} joined manager room`)
    })

    // Managers join the AI monitor room to watch live AI calls
    socket.on('join_ai_monitor', () => {
      if (!socket.user || socket.user.role !== 'MANAGER') return
      socket.join('ai_monitor')
      console.log(`Socket ${socket.id} joined ai_monitor room`)
    })

    // ── AI call actions ────────────────────────────────────────

    // Manager takes over an active AI call — transfer to human agent
    socket.on('agent_takeover', (payload: { retellCallId: string; agentId: number }) => {
      if (!socket.user || socket.user.role !== 'MANAGER') return
      // Notify the target agent that a transfer is incoming
      io!.to(`agent_${payload.agentId}`).emit('ai_transfer_initiated', {
        retellCallId: payload.retellCallId,
        agentId: payload.agentId,
      })
      console.log(`[Socket] agent_takeover: ${payload.retellCallId} → agent_${payload.agentId}`)
    })

    // Manager ends an active AI call
    socket.on('end_ai_call', (payload: { retellCallId: string }) => {
      if (!socket.user || socket.user.role !== 'MANAGER') return
      // Log end_ai_call request — actual API call placed via HTTP route if needed
      console.log(`[Socket] end_ai_call requested: ${payload.retellCallId}`)
    })

    socket.on('disconnect', () => {
      console.log(`🔌 Socket disconnected: ${socket.id}`)
    })
  })

  return io
}

export const startStatsBroadcaster = () => {
  setInterval(async () => {
    if (!io) return

    try {
      // Check if dialer is active in the database (endedAt is null)
      const activeSession = await prisma.dialerSession.findFirst({
        where: { endedAt: null }
      })
      const isRunning = !!activeSession

      // Emit current status globally so newly opened/refreshed tabs get it
      io.emit('dialer_status', isRunning ? 'running' : 'stopped')

      // Mock agent metrics and status updates to populate the agent table
      const mockAgents = [
        { id: 1, name: 'Sarah Jenkins', extension: '101', status: isRunning ? 'READY' : 'OFFLINE', dialed: 42, humans: 24, interested: 8 },
        { id: 2, name: 'Michael Chen', extension: '102', status: isRunning ? 'ON_CALL' : 'OFFLINE', dialed: 59, humans: 35, interested: 12 },
        { id: 3, name: 'Emily Rodriguez', extension: '103', status: isRunning ? 'READY' : 'OFFLINE', dialed: 31, humans: 18, interested: 4 },
        { id: 4, name: 'David Kim', extension: '104', status: 'OFFLINE', dialed: 31, humans: 15, interested: 2 }
      ]

      // Broadcast stats globally to keep manager dashboard and agent screens synchronized
      io.emit('stats_update', {
        totalDialed: 163,
        humansFound: 92,
        callsLive: isRunning ? 1 : 0,
        queueLeft: 45,
        agents: mockAgents,
        ...(activeSession ? { mode: activeSession.mode } : {})
      })
    } catch (err) {
      console.error('Failed to broadcast stats', err)
    }
  }, 3000)
}

export const getIO = () => {
  if (!io) {
    throw new Error('Socket.io not initialized')
  }
  return io
}
