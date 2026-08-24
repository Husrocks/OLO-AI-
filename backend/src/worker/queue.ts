import { Queue } from 'bullmq'
import { redis } from '../lib/redis'

export interface DialJob {
  leadId:      number
  phoneNumber: string
  agentId?:    number
  /** Dialer mode for this job — determines which Retell agent is used */
  mode:        'SCREENER' | 'AI_AGENT'
  /** DialerSession.id this job belongs to */
  sessionId?:  number
}

// Queue definition
export const dialerQueue = new Queue<DialJob>('dialer-queue', {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: 100,
    removeOnFail: 1000,
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 5000,
    }
  }
})
