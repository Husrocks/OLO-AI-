import { useEffect, useState } from 'react'
import {
  BookOpen,
  Building2,
  DollarSign,
  FileText,
  ShieldAlert,
  ArrowRightLeft,
  RefreshCw,
  Plus,
  Edit2,
  Trash2,
  Layers,
} from 'lucide-react'
import { Navbar } from '@/components/Navbar'
import { ToastContainer } from '@/components/ToastContainer'
import { useKnowledgeStore } from '@/store/knowledgeStore'
import { useToastStore } from '@/store/toastStore'
import { KBEditor } from '@/components/KBEditor'
import type { KBSection, KnowledgeBase as KBType } from '@/types'

const SECTIONS: { key: KBSection; label: string; icon: React.ComponentType<{ className?: string }>; desc: string }[] = [
  { key: 'company',    label: 'Company',    icon: Building2,      desc: 'Company background, mission, and general context' },
  { key: 'pricing',    label: 'Pricing',    icon: DollarSign,     desc: 'Service tiers, pricing structures, and special offers' },
  { key: 'script',     label: 'Pitch & Script', icon: FileText,   desc: 'Opening statements, qualifying questions, and script flow' },
  { key: 'objections', label: 'Objections', icon: ShieldAlert,    desc: 'Counter-arguments, common questions, and rebuttals' },
  { key: 'transfers',  label: 'Transfers',  icon: ArrowRightLeft, desc: 'Rules and triggers for transferring to human closers' },
]

export function KnowledgeBase() {
  const { addToast } = useToastStore()
  const {
    sections,
    isLoading,
    isSyncing,
    lastSyncedAt,
    error,
    fetchAll,
    create,
    update,
    remove,
    syncToRetell,
    clearError,
  } = useKnowledgeStore()

  const [activeSection, setActiveSection] = useState<KBSection>('company')
  const [editing, setEditing] = useState<KBType | null | 'new'>(null)

  useEffect(() => {
    document.title = 'AI Knowledge Base — OLO'
    fetchAll()
  }, [fetchAll])

  useEffect(() => {
    if (error) {
      addToast(error, 'error')
      clearError()
    }
  }, [error, addToast, clearError])

  const handleSync = async () => {
    try {
      await syncToRetell()
      addToast('Knowledge base synced to Retell AI successfully', 'success')
    } catch {
      // error already set in store
    }
  }

  const handleSave = async (data: { title: string; content: string; isActive: boolean }) => {
    try {
      if (editing === 'new') {
        await create({ section: activeSection, ...data })
        addToast('Knowledge entry created', 'success')
      } else if (editing) {
        await update(editing.id, data)
        addToast('Knowledge entry updated', 'success')
      }
      setEditing(null)
    } catch {
      // error already set in store
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this entry? It will no longer be referenced by the AI.')) return
    try {
      await remove(id)
      addToast('Entry removed', 'info')
    } catch {
      // error already set in store
    }
  }

  const currentEntries = sections[activeSection] ?? []

  return (
    <div className="min-h-screen bg-canvas-soft flex flex-col pb-12">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 w-full mt-6 space-y-6 flex-1">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-ink tracking-tight flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-indigo-600" />
              <span>AI Knowledge Base</span>
            </h1>
            <p className="text-xs text-ink-muted mt-0.5">
              {lastSyncedAt
                ? `Last synchronized with Retell AI at ${new Date(lastSyncedAt).toLocaleTimeString()}`
                : 'Not yet synchronized to Retell AI engine'}
            </p>
          </div>

          <button
            id="kb-sync-btn"
            onClick={handleSync}
            disabled={isSyncing}
            className="btn btn-primary text-xs py-2 px-3.5 flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 border-indigo-600 self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Syncing to Engine…' : 'Sync to Retell AI'}</span>
          </button>
        </div>

        {/* Section Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {SECTIONS.map((s) => {
            const Icon = s.icon
            const isSelected = activeSection === s.key
            const count = sections[s.key]?.filter((e) => e.isActive).length ?? 0

            return (
              <button
                key={s.key}
                id={`kb-tab-${s.key}`}
                onClick={() => setActiveSection(s.key)}
                className={`flex flex-col items-start p-3 rounded-lg border text-left transition-all ${
                  isSelected
                    ? 'bg-white border-indigo-600 shadow-sm ring-1 ring-indigo-600/20'
                    : 'bg-white border-hairline hover:bg-canvas-soft text-ink-muted'
                }`}
              >
                <div className="flex items-center justify-between w-full mb-1">
                  <Icon className={`w-4 h-4 ${isSelected ? 'text-indigo-600' : 'text-ink-muted'}`} />
                  {count > 0 && (
                    <span className={`text-[10px] font-semibold px-1.5 py-0.2 rounded-full ${
                      isSelected ? 'bg-indigo-50 text-indigo-700' : 'bg-canvas-muted text-ink-muted'
                    }`}>
                      {count}
                    </span>
                  )}
                </div>
                <span className={`text-xs font-semibold ${isSelected ? 'text-ink' : 'text-ink-muted'}`}>
                  {s.label}
                </span>
              </button>
            )
          })}
        </div>

        {/* Section Sub-header */}
        <div className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-canvas-soft/40">
          <p className="text-xs text-ink-muted font-medium">
            {SECTIONS.find((s) => s.key === activeSection)?.desc}
          </p>
          <button
            id="kb-add-entry-btn"
            onClick={() => setEditing('new')}
            className="btn btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Knowledge Item</span>
          </button>
        </div>

        {/* Entries List */}
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="card p-5 animate-pulse space-y-2">
                <div className="h-4 bg-canvas-muted rounded w-1/4" />
                <div className="h-3 bg-canvas-muted rounded w-full" />
                <div className="h-3 bg-canvas-muted rounded w-3/4" />
              </div>
            ))}
          </div>
        ) : currentEntries.length === 0 ? (
          <div className="card p-12 text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-canvas-soft flex items-center justify-center mx-auto text-ink-muted border border-hairline">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-sm text-ink">No entries in this section</h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Add content here and the AI will reference it during voice conversations.
              </p>
            </div>
            <div>
              <button onClick={() => setEditing('new')} className="btn btn-secondary text-xs py-1.5 px-3.5 mt-2">
                Add First Item
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {currentEntries.map((entry) => (
              <div
                key={entry.id}
                id={`kb-entry-${entry.id}`}
                className={`card p-5 transition-all ${!entry.isActive ? 'opacity-60 bg-canvas-soft/40' : ''}`}
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-sm text-ink">{entry.title}</h3>
                    {!entry.isActive && (
                      <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded bg-canvas-muted text-ink-muted border border-hairline">
                        Inactive
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      id={`kb-edit-btn-${entry.id}`}
                      onClick={() => setEditing(entry)}
                      className="btn btn-ghost text-xs py-1 px-2 text-ink-muted hover:text-ink flex items-center gap-1"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      id={`kb-delete-btn-${entry.id}`}
                      onClick={() => handleDelete(entry.id)}
                      className="btn btn-ghost text-xs py-1 px-2 text-red-600 hover:bg-red-50 flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
                <p className="text-xs text-ink-muted whitespace-pre-line leading-relaxed">
                  {entry.content}
                </p>
                <p className="text-[11px] font-mono text-ink-light mt-3 border-t border-hairline pt-2">
                  Updated {new Date(entry.updatedAt).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Editor Modal */}
      {editing !== null && (
        <KBEditor
          entry={editing === 'new' ? null : editing}
          onSave={handleSave}
          onClose={() => setEditing(null)}
        />
      )}

      <ToastContainer />
    </div>
  )
}
