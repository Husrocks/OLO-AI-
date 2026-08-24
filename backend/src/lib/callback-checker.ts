/**
 * callback-checker.ts — Background job that checks for due callbacks every 60 seconds
 * and emits 'callback_due' socket events to the manager room.
 *
 * Convention: Use setInterval here (not BullMQ) because this is a lightweight
 * polling check, not a dialing action. The BullMQ-only rule applies to the dialer.
 */

import { Server } from 'socket.io'
import prisma from './prisma'

export function startCallbackChecker(io: Server): void {
  setInterval(async () => {
    try {
      const now = new Date()
      // Find callbacks due in the next 10 minutes that are still PENDING
      const soonMs = 10 * 60 * 1000
      const cutoff = new Date(now.getTime() + soonMs)

      const dueSoon = await prisma.callbackQueue.findMany({
        where: {
          status:       'PENDING',
          scheduledFor: { gte: now, lte: cutoff },
        },
        include: {
          lead: { select: { id: true, name: true, phoneNumber: true } },
        },
      })

      for (const cb of dueSoon) {
        const minutesUntilDue = Math.round(
          (cb.scheduledFor.getTime() - now.getTime()) / 60000,
        )

        const room = cb.agentId ? `agent_${cb.agentId}` : 'manager'

        io.to(room).emit('callback_due', {
          callbackId:    cb.id,
          lead:          cb.lead,
          scheduledFor:  cb.scheduledFor.toISOString(),
          minutesUntilDue,
        })
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[CallbackChecker] Error polling callbacks:', message)
    }
  }, 60_000) // every 60 seconds

  console.log('✅ Callback checker started (60s interval)')
}
