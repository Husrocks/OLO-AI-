import { create } from 'zustand'
import type { AILiveCall, StatusUpdatedPayload, DialerMode } from '@/types'

interface AIMonitorStore {
  activeCalls: AILiveCall[]
  mode: DialerMode
  classificationFeed: StatusUpdatedPayload[]

  setMode: (mode: DialerMode) => void
  addActiveCall: (call: AILiveCall) => void
  updateTranscript: (leadId: number, transcript: string, duration: number) => void
  removeCall: (leadId: number) => void
  addClassification: (c: StatusUpdatedPayload) => void
  clearFeed: () => void
}

export const useAIMonitorStore = create<AIMonitorStore>((set) => ({
  activeCalls:       [],
  mode:              'SCREENER',
  classificationFeed: [],

  setMode: (mode) => set({ mode }),

  addActiveCall: (call) =>
    set((s) => {
      // Avoid duplicates by leadId
      const exists = s.activeCalls.some((c) => c.leadId === call.leadId)
      if (exists) return s
      return { activeCalls: [...s.activeCalls, call] }
    }),

  updateTranscript: (leadId, transcript, duration) =>
    set((s) => ({
      activeCalls: s.activeCalls.map((c) =>
        c.leadId === leadId
          ? { ...c, transcript, duration, status: 'PITCHING' as const }
          : c,
      ),
    })),

  removeCall: (leadId) =>
    set((s) => ({
      activeCalls: s.activeCalls.filter((c) => c.leadId !== leadId),
    })),

  addClassification: (c) =>
    set((s) => ({
      // Keep last 20 classifications
      classificationFeed: [c, ...s.classificationFeed].slice(0, 20),
    })),

  clearFeed: () => set({ classificationFeed: [] }),
}))
