import { create } from 'zustand'
import type { Agent, DialerMode, DialerStatus, StatsUpdatePayload } from '@/types'

interface AgentStat {
  id: number
  name: string
  extension?: string
  status: Agent['status']
  dialed: number
  humans: number
  interested: number
}

interface DialerStore {
  status: DialerStatus
  /// Current dialing mode — locked once a session is running
  mode: DialerMode
  stats: {
    totalDialed: number
    humansFound: number
    callsLive: number
    queueLeft: number
  }
  agents: AgentStat[]
  sessionStart: Date | null
  callGap: number // seconds
  isDemoMode: boolean // Demo vs Production RingOut mode

  // Actions
  onStatsUpdate: (payload: StatsUpdatePayload) => void
  onDialerStatusChange: (status: DialerStatus) => void
  setSessionStart: (date: Date | null) => void
  setCallGap: (seconds: number) => void
  setMode: (mode: DialerMode) => void
  setIsDemoMode: (isDemo: boolean) => void
}

export const useDialerStore = create<DialerStore>((set) => ({
  status: 'idle',
  mode: 'SCREENER',
  stats: {
    totalDialed: 0,
    humansFound: 0,
    callsLive: 0,
    queueLeft: 0,
  },
  agents: [],
  sessionStart: null,
  callGap: 3,
  isDemoMode: true, // Default to demo

  onStatsUpdate: (payload) =>
    set((s) => ({
      stats: {
        totalDialed: payload.totalDialed,
        humansFound: payload.humansFound,
        callsLive: payload.callsLive,
        queueLeft: payload.queueLeft,
      },
      mode: payload.mode || s.mode,
      agents: payload.agents.map((a) => ({
        id: a.id,
        name: a.name,
        status: a.status,
        dialed: a.dialed ?? 0,
        humans: a.humans ?? 0,
        interested: a.interested ?? 0,
      })),
    })),

  onDialerStatusChange: (status) =>
    set((s) => ({
      status,
      sessionStart:
        status === 'running' && s.sessionStart == null
          ? new Date()
          : status === 'stopped'
          ? null
          : s.sessionStart,
    })),

  setSessionStart: (date) => set({ sessionStart: date }),
  setCallGap: (seconds) => set({ callGap: seconds }),
  setMode: (mode) => set({ mode }),
  setIsDemoMode: (isDemo) => set({ isDemoMode: isDemo }),
}))
