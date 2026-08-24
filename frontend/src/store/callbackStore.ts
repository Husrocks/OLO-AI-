import { create } from 'zustand'
import type { Callback, CallbackDuePayload } from '@/types'
import api from '@/lib/api'

interface CallbackStore {
  callbacks: Callback[]
  todayCallbacks: Callback[]
  dueSoonAlerts: CallbackDuePayload[]
  isLoading: boolean
  error: string | null

  fetchCallbacks: () => Promise<void>
  fetchToday: () => Promise<void>
  markDone: (id: number) => Promise<void>
  markMissed: (id: number) => Promise<void>
  addDueAlert: (alert: CallbackDuePayload) => void
  dismissAlert: (callbackId: number) => void
  clearError: () => void
}

export const useCallbackStore = create<CallbackStore>((set) => ({
  callbacks:      [],
  todayCallbacks: [],
  dueSoonAlerts:  [],
  isLoading:      false,
  error:          null,

  fetchCallbacks: async () => {
    set({ isLoading: true, error: null })
    try {
      const res = await api.get<Callback[]>('/api/callbacks')
      set({ callbacks: res.data })
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : 'Failed to fetch callbacks' })
    } finally {
      set({ isLoading: false })
    }
  },

  fetchToday: async () => {
    try {
      const res = await api.get<Callback[]>('/api/callbacks/today')
      set({ todayCallbacks: res.data })
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : 'Failed to fetch today\'s callbacks' })
    }
  },

  markDone: async (id) => {
    try {
      await api.patch(`/api/callbacks/${id}`, { status: 'DONE' })
      set((s) => ({
        callbacks:      s.callbacks.filter((c) => c.id !== id),
        todayCallbacks: s.todayCallbacks.filter((c) => c.id !== id),
      }))
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : 'Failed to mark callback done' })
    }
  },

  markMissed: async (id) => {
    try {
      await api.patch(`/api/callbacks/${id}`, { status: 'MISSED' })
      set((s) => ({
        callbacks:      s.callbacks.filter((c) => c.id !== id),
        todayCallbacks: s.todayCallbacks.filter((c) => c.id !== id),
      }))
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : 'Failed to mark callback missed' })
    }
  },

  addDueAlert: (alert) =>
    set((s) => ({
      dueSoonAlerts: [alert, ...s.dueSoonAlerts.filter((a) => a.callbackId !== alert.callbackId)],
    })),

  dismissAlert: (callbackId) =>
    set((s) => ({
      dueSoonAlerts: s.dueSoonAlerts.filter((a) => a.callbackId !== callbackId),
    })),

  clearError: () => set({ error: null }),
}))
