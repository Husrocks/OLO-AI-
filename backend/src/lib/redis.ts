import { Redis } from 'ioredis'
import { config } from '../config'

// ioredis natively parses redis:// and rediss:// (TLS) URLs.
// Upstash → use rediss://  (TLS, port 6380)
// Local   → redis://localhost:6379  (default fallback)
export const redis = new Redis(config.REDIS_URL, {
  maxRetriesPerRequest: null, // Required by BullMQ
  tls: config.REDIS_URL.startsWith('rediss://') ? {} : undefined,
})

redis.on('error', (err) => {
  console.error('❌ Redis connection error:', err)
})

redis.on('connect', () => {
  console.log('✅ Connected to Redis')
})
