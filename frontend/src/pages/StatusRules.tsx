import { useState, useEffect } from 'react'
import { Sliders, Plus, Edit2, Trash2, X, Check, Tag } from 'lucide-react'
import { Navbar } from '@/components/Navbar'
import { ToastContainer } from '@/components/ToastContainer'
import api from '@/lib/api'
import type { StatusRule, RuleAction } from '@/types'

export function StatusRules() {
  const [rules, setRules] = useState<StatusRule[]>([])
  const [loading, setLoading] = useState(true)
  const [editingRule, setEditingRule] = useState<StatusRule | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = 'AI Status Rules — OLO'
    fetchRules()
  }, [])

  const fetchRules = async () => {
    try {
      const res = await api.get<StatusRule[]>('/api/status-rules')
      setRules(res.data)
    } catch (err) {
      setError('Failed to fetch status rules')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async (rule: StatusRule) => {
    try {
      if (rule.id === 0) {
        const { id, ...data } = rule
        await api.post('/api/status-rules', data)
      } else {
        await api.patch(`/api/status-rules/${rule.id}`, rule)
      }
      setEditingRule(null)
      fetchRules()
    } catch (err) {
      setError('Failed to save rule')
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/api/status-rules/${id}`)
      fetchRules()
    } catch (err) {
      setError('Failed to delete rule')
    }
  }

  return (
    <div className="min-h-screen bg-canvas-soft flex flex-col pb-12">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 w-full mt-6 space-y-6 flex-1">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-ink tracking-tight flex items-center gap-2">
              <Sliders className="w-5 h-5 text-accent" />
              <span>AI Classification Rules</span>
            </h1>
            <p className="text-xs text-ink-muted mt-0.5">
              Define how conversation intents automatically categorize outcomes and trigger workflows
            </p>
          </div>
          <button
            onClick={() =>
              setEditingRule({
                id: 0,
                statusKey: 'PENDING',
                label: 'Custom Rule',
                emoji: '',
                keywords: [],
                action: 'NONE',
                isCustom: true,
                isActive: true,
              })
            }
            className="btn btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Rule</span>
          </button>
        </div>

        {error && (
          <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs font-medium">
            {error}
          </div>
        )}

        {/* Rules Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="card p-5 animate-pulse space-y-3">
                <div className="h-4 bg-canvas-muted rounded w-1/3" />
                <div className="h-3 bg-canvas-muted rounded w-1/2" />
                <div className="h-8 bg-canvas-soft rounded" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rules.map((rule) => (
              <div
                key={rule.id}
                className={`card p-5 transition-all flex flex-col justify-between ${
                  !rule.isActive ? 'opacity-60 bg-canvas-soft/40' : ''
                }`}
              >
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-sm text-ink">{rule.label}</h3>
                      {!rule.isActive && (
                        <span className="text-[10px] uppercase font-bold bg-canvas-muted text-ink-muted px-2 py-0.2 rounded border border-hairline">
                          Disabled
                        </span>
                      )}
                      {rule.isCustom && (
                        <span className="text-[10px] font-semibold bg-accent/10 text-accent px-2 py-0.2 rounded border border-accent/20">
                          Custom
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => setEditingRule(rule)}
                      className="btn btn-ghost text-xs py-1 px-2 text-ink-muted hover:text-ink flex items-center gap-1"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div>
                      <span className="text-[10px] text-ink-muted font-semibold uppercase tracking-wider block mb-1">
                        Trigger Action
                      </span>
                      <span className="font-mono text-xs text-ink bg-canvas-soft px-2 py-1 rounded border border-hairline inline-block">
                        {rule.action.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-ink-muted font-semibold uppercase tracking-wider block mb-1">
                        Trigger Keywords & Phrases
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {rule.keywords.length === 0 ? (
                          <span className="text-xs text-ink-muted italic">No custom keywords (default classification)</span>
                        ) : (
                          rule.keywords.map((kw, i) => (
                            <span key={i} className="inline-flex items-center gap-1 text-[11px] bg-canvas-soft border border-hairline text-ink px-2 py-0.5 rounded-md">
                              <Tag className="w-2.5 h-2.5 text-ink-muted opacity-60" />
                              <span>{kw}</span>
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-hairline/60 flex items-center justify-between text-[11px] text-ink-muted font-mono">
                  <span>Key: {rule.statusKey}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {editingRule && (
        <RuleEditModal
          rule={editingRule}
          onClose={() => setEditingRule(null)}
          onSave={handleSave}
          onDelete={editingRule.isCustom && editingRule.id !== 0 ? () => handleDelete(editingRule.id) : undefined}
        />
      )}

      <ToastContainer />
    </div>
  )
}

function RuleEditModal({
  rule,
  onClose,
  onSave,
  onDelete,
}: {
  rule: StatusRule
  onClose: () => void
  onSave: (r: StatusRule) => void
  onDelete?: () => void
}) {
  const [draft, setDraft] = useState<StatusRule>(rule)
  const [newKeyword, setNewKeyword] = useState('')

  const handleAddKeyword = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ((e.type === 'keydown' && (e as React.KeyboardEvent).key !== 'Enter') || !newKeyword.trim()) return
    e.preventDefault()
    setDraft({ ...draft, keywords: [...draft.keywords, newKeyword.trim()] })
    setNewKeyword('')
  }

  const handleRemoveKeyword = (index: number) => {
    const updated = [...draft.keywords]
    updated.splice(index, 1)
    setDraft({ ...draft, keywords: updated })
  }

  return (
    <div className="fixed inset-0 bg-ink/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-modal w-full max-w-lg overflow-hidden border border-hairline animate-slide-up">
        <div className="px-6 py-4 border-b border-hairline flex justify-between items-center bg-canvas-soft/40">
          <h2 className="text-sm font-semibold text-ink">{draft.id === 0 ? 'Create Custom Rule' : 'Edit Rule Settings'}</h2>
          <button onClick={onClose} className="p-1 rounded-md text-ink-muted hover:text-ink hover:bg-canvas-soft transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        
        <div className="p-6 space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-ink mb-1.5">Rule Label</label>
            <input
              type="text"
              value={draft.label}
              onChange={(e) => setDraft({ ...draft, label: e.target.value })}
              className="input w-full"
              readOnly={!draft.isCustom && draft.id !== 0}
            />
          </div>

          <div>
            <label className="block font-semibold text-ink mb-1.5">Automated Action</label>
            <select
              value={draft.action}
              onChange={(e) => setDraft({ ...draft, action: e.target.value as RuleAction })}
              className="input w-full"
            >
              <option value="NONE">None (Log Outcome Only)</option>
              <option value="SKIP_7_DAYS">Snooze Lead (Skip 7 Days)</option>
              <option value="NOTIFY_MANAGER">Notify Manager / Highlight Lead</option>
              <option value="SCHEDULE_CALLBACK">Schedule Automatic Callback</option>
              <option value="BLACKLIST">Blacklist / Do Not Call</option>
              <option value="REMOVE_FROM_QUEUE">Remove from Queue (Junk)</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-ink mb-1.5">Keywords & Trigger Phrases</label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={newKeyword}
                onChange={(e) => setNewKeyword(e.target.value)}
                onKeyDown={handleAddKeyword}
                placeholder="Type word or phrase and press Enter…"
                className="input flex-1"
              />
              <button onClick={handleAddKeyword} className="btn btn-secondary text-xs py-1.5 px-3">
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 border border-hairline rounded-md bg-canvas-soft">
              {draft.keywords.map((kw, i) => (
                <span key={i} className="flex items-center gap-1 bg-white border border-hairline text-ink px-2 py-0.5 rounded text-xs shadow-subtle">
                  <span>{kw}</span>
                  <button onClick={() => handleRemoveKeyword(i)} className="text-ink-muted hover:text-red-600 ml-0.5">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              {draft.keywords.length === 0 && <span className="text-xs text-ink-muted italic p-1">No keywords added yet.</span>}
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer pt-2">
            <input
              type="checkbox"
              id="isActive"
              checked={draft.isActive}
              onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
              className="rounded border-hairline-dark text-accent focus:ring-accent"
            />
            <span className="text-xs text-ink font-medium">Rule is active and evaluated in calls</span>
          </label>
        </div>

        <div className="px-6 py-3.5 border-t border-hairline bg-canvas-soft/40 flex justify-between items-center">
          <div>
            {onDelete && (
              <button onClick={onDelete} className="btn btn-danger text-xs py-1 px-3">
                Delete Rule
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button onClick={onClose} className="btn btn-secondary text-xs py-1.5 px-3">
              Cancel
            </button>
            <button onClick={() => onSave(draft)} className="btn btn-primary text-xs py-1.5 px-3.5 flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              <span>Save Rule</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
