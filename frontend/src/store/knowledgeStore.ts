import { create } from 'zustand'
import type { KnowledgeBase, KBSection } from '@/types'
import api from '@/lib/api'

interface KnowledgeStore {
  sections: Partial<Record<KBSection, KnowledgeBase[]>>
  isLoading: boolean
  isSyncing: boolean
  lastSyncedAt: string | null
  error: string | null

  fetchAll: () => Promise<void>
  create: (data: { section: KBSection; title: string; content: string }) => Promise<void>
  update: (id: number, data: Partial<Pick<KnowledgeBase, 'title' | 'content' | 'isActive'>>) => Promise<void>
  remove: (id: number) => Promise<void>
  syncToRetell: () => Promise<void>
  clearError: () => void
}

export const useKnowledgeStore = create<KnowledgeStore>((set) => ({
  sections:    {},
  isLoading:   false,
  isSyncing:   false,
  lastSyncedAt: null,
  error:       null,

  fetchAll: async () => {
    set({ isLoading: true, error: null })
    try {
      const res = await api.get<{ sections: Record<KBSection, KnowledgeBase[]> }>('/api/knowledge')
      set({ sections: res.data.sections })
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : 'Failed to fetch knowledge base' })
    } finally {
      set({ isLoading: false })
    }
  },

  create: async (data) => {
    try {
      await api.post('/api/knowledge', data)
      // Refresh all sections after create
      const res = await api.get<{ sections: Record<KBSection, KnowledgeBase[]> }>('/api/knowledge')
      set({ sections: res.data.sections })
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : 'Failed to create entry' })
      throw err
    }
  },

  update: async (id, data) => {
    try {
      await api.put(`/api/knowledge/${id}`, data)
      const res = await api.get<{ sections: Record<KBSection, KnowledgeBase[]> }>('/api/knowledge')
      set({ sections: res.data.sections })
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : 'Failed to update entry' })
      throw err
    }
  },

  remove: async (id) => {
    try {
      await api.delete(`/api/knowledge/${id}`)
      const res = await api.get<{ sections: Record<KBSection, KnowledgeBase[]> }>('/api/knowledge')
      set({ sections: res.data.sections })
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : 'Failed to delete entry' })
      throw err
    }
  },

  syncToRetell: async () => {
    set({ isSyncing: true, error: null })
    try {
      await api.post('/api/knowledge/sync-to-retell')
      set({ lastSyncedAt: new Date().toISOString() })
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : 'Failed to sync to Retell' })
      throw err
    } finally {
      set({ isSyncing: false })
    }
  },

  clearError: () => set({ error: null }),
}))
