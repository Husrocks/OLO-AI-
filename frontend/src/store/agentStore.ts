import { create } from 'zustand'
import type { LiveHumanPayload } from '@/types'

type AgentScreenState = 'idle' | 'screening' | 'live_human' | 'disposition' | 'inbound'

interface InboundCallPayload {
  retellCallId: string
  agentId: number
  fromTransfer?: boolean
}

interface AgentStore {
  agentId: number | null
  screenState: AgentScreenState
  currentLead: LiveHumanPayload | null
  inboundCall: InboundCallPayload | null
  waitSeconds: number      // counts up from when alert fired
  callDuration: number     // counts up from when call was answered (post-disposition)

  // Actions
  setAgentId: (id: number) => void
  setScreenState: (state: AgentScreenState) => void
  onHumanDetected: (lead: LiveHumanPayload) => void
  onCallEnded: (duration: number) => void
  onDispositionLogged: () => void
  onInboundCall: (payload: InboundCallPayload) => void
  onInboundAccepted: () => void
  onInboundRejected: () => void
  tickWaitTimer: () => void
  tickCallTimer: () => void
  resetTimers: () => void
}

export const useAgentStore = create<AgentStore>((set) => ({
  agentId: null,
  screenState: 'idle',
  currentLead: null,
  inboundCall: null,
  waitSeconds: 0,
  callDuration: 0,

  setAgentId: (id) => set({ agentId: id }),

  setScreenState: (state) => set({ screenState: state }),

  onHumanDetected: (lead) =>
    set({
      currentLead:  lead,
      screenState:  'live_human',
      waitSeconds:  0,
      callDuration: 0,
    }),

  onCallEnded: (duration) =>
    set((s) => ({
      screenState:  s.screenState === 'live_human' ? 'disposition' : s.screenState,
      callDuration: duration,
    })),

  onDispositionLogged: () =>
    set({
      screenState:  'screening',
      currentLead:  null,
      waitSeconds:  0,
      callDuration: 0,
    }),

  // STATE 5 — Inbound / AI Transfer
  onInboundCall: (payload) =>
    set({
      inboundCall: payload,
      screenState: 'inbound',
    }),

  onInboundAccepted: () =>
    set({
      inboundCall:  null,
      screenState:  'live_human', // agent is now on the call
      callDuration: 0,
    }),

  onInboundRejected: () =>
    set({
      inboundCall: null,
      screenState: 'screening',
    }),

  tickWaitTimer: () => set((s) => ({ waitSeconds: s.waitSeconds + 1 })),
  tickCallTimer: () => set((s) => ({ callDuration: s.callDuration + 1 })),
  resetTimers:   () => set({ waitSeconds: 0, callDuration: 0 }),
}))
