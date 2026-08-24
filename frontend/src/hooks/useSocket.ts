import { useEffect, useRef } from 'react'
import { io, Socket } from 'socket.io-client'
import { useAuthStore } from '@/store/authStore'
import type {
  LiveHumanPayload,
  StatsUpdatePayload,
  CallEndedPayload,
  DialerStatus,
  AICallStartedPayload,
  AITranscriptUpdatePayload,
  AITransferInitiatedPayload,
  StatusUpdatedPayload,
  HotLeadPayload,
  CallbackDuePayload,
  KnowledgeSyncedPayload,
} from '@/types'

const SOCKET_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

type SocketEvents = {
  live_human:              (payload: LiveHumanPayload) => void
  stats_update:            (payload: StatsUpdatePayload) => void
  call_ended:              (payload: CallEndedPayload) => void
  queue_empty:             () => void
  dialer_status:           (status: DialerStatus) => void
  ai_call_started:         (payload: AICallStartedPayload) => void
  ai_transcript_update:    (payload: AITranscriptUpdatePayload) => void
  ai_transfer_initiated:   (payload: AITransferInitiatedPayload) => void
  status_updated:          (payload: StatusUpdatedPayload) => void
  hot_lead:                (payload: HotLeadPayload) => void
  callback_due:            (payload: CallbackDuePayload) => void
  knowledge_synced:        (payload: KnowledgeSyncedPayload) => void
  lead_interested:         (payload: LiveHumanPayload) => void
}

export interface UseSocketOptions {
  room: string // 'manager' | 'ai_monitor' | agentId as string
  onLiveHuman?:            (payload: LiveHumanPayload) => void
  onStatsUpdate?:          (payload: StatsUpdatePayload) => void
  onCallEnded?:            (payload: CallEndedPayload) => void
  onQueueEmpty?:           () => void
  onDialerStatus?:         (status: DialerStatus) => void
  onAICallStarted?:        (payload: AICallStartedPayload) => void
  onAITranscriptUpdate?:   (payload: AITranscriptUpdatePayload) => void
  onAITransferInitiated?:  (payload: AITransferInitiatedPayload) => void
  onStatusUpdated?:        (payload: StatusUpdatedPayload) => void
  onHotLead?:              (payload: HotLeadPayload) => void
  onCallbackDue?:          (payload: CallbackDuePayload) => void
  onKnowledgeSynced?:      (payload: KnowledgeSyncedPayload) => void
}

let sharedSocket: Socket | null = null

function getSocket(): Socket {
  if (!sharedSocket) {
    const token = useAuthStore.getState().token
    sharedSocket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      auth: { token }, // real JWT — required by server middleware
    })

    // Re-attach token on reconnect in case it changed
    sharedSocket.on('connect_error', (err) => {
      console.error('[Socket] Connection error:', err.message)
    })
  }
  return sharedSocket
}

/** Destroy the shared socket (call on logout) */
export function disconnectSocket(): void {
  if (sharedSocket) {
    sharedSocket.disconnect()
    sharedSocket = null
  }
}

export function useSocket(options: UseSocketOptions): void {
  const socketRef = useRef<Socket | null>(null)
  const optionsRef = useRef(options)
  optionsRef.current = options

  useEffect(() => {
    const socket = getSocket()
    socketRef.current = socket

    // Join the appropriate room
    const { room } = options
    if (room === 'manager') {
      socket.emit('join_manager')
    } else if (room === 'ai_monitor') {
      socket.emit('join_manager')   // join manager room too
      socket.emit('join_ai_monitor')
    } else {
      // Numeric agentId room
      socket.emit('join_agent', parseInt(room, 10))
    }

    const handlers: Partial<SocketEvents> = {
      live_human:            (p) => optionsRef.current.onLiveHuman?.(p),
      stats_update:          (p) => optionsRef.current.onStatsUpdate?.(p),
      call_ended:            (p) => optionsRef.current.onCallEnded?.(p),
      queue_empty:           () => optionsRef.current.onQueueEmpty?.(),
      dialer_status:         (s) => optionsRef.current.onDialerStatus?.(s),
      ai_call_started:       (p) => optionsRef.current.onAICallStarted?.(p),
      ai_transcript_update:  (p) => optionsRef.current.onAITranscriptUpdate?.(p),
      ai_transfer_initiated: (p) => optionsRef.current.onAITransferInitiated?.(p),
      status_updated:        (p) => optionsRef.current.onStatusUpdated?.(p),
      hot_lead:              (p) => optionsRef.current.onHotLead?.(p),
      callback_due:          (p) => optionsRef.current.onCallbackDue?.(p),
      knowledge_synced:      (p) => optionsRef.current.onKnowledgeSynced?.(p),
    }

    // Register listeners
    ;(Object.entries(handlers) as [keyof SocketEvents, SocketEvents[keyof SocketEvents]][]).forEach(
      ([event, handler]) => {
        socket.on(event, handler as never)
      },
    )

    return () => {
      // Cleanup listeners but keep socket alive (shared instance)
      ;(Object.entries(handlers) as [keyof SocketEvents, SocketEvents[keyof SocketEvents]][]).forEach(
        ([event, handler]) => {
          socket.off(event, handler as never)
        },
      )
    }
  }, [options.room])
}
