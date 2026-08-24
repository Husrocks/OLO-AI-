import { useState } from 'react'
import { X, Check } from 'lucide-react'
import type { KnowledgeBase } from '@/types'

interface KBEditorProps {
  entry: KnowledgeBase | null
  onSave: (data: { title: string; content: string; isActive: boolean }) => void
  onClose: () => void
}

export function KBEditor({ entry, onSave, onClose }: KBEditorProps) {
  const [title, setTitle]     = useState(entry?.title ?? '')
  const [content, setContent] = useState(entry?.content ?? '')
  const [isActive, setIsActive] = useState(entry?.isActive ?? true)
  const [error, setError]     = useState('')

  const handleSave = () => {
    if (!title.trim()) { setError('Title is required'); return }
    if (!content.trim()) { setError('Content is required'); return }
    onSave({ title: title.trim(), content: content.trim(), isActive })
  }

  return (
    <div className="fixed inset-0 bg-ink/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-modal w-full max-w-xl overflow-hidden border border-hairline animate-slide-up">
        {/* Header */}
        <div className="px-6 py-4 border-b border-hairline flex justify-between items-center bg-canvas-soft/40">
          <h2 className="text-sm font-semibold text-ink">
            {entry ? `Edit: ${entry.title}` : 'New Knowledge Item'}
          </h2>
          <button onClick={onClose} className="p-1 rounded-md text-ink-muted hover:text-ink hover:bg-canvas-soft transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 text-xs">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg">{error}</div>
          )}

          <div>
            <label className="block font-semibold text-ink mb-1.5">Title / Subject</label>
            <input
              id="kb-editor-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Standard Pricing & Discounts"
              className="input w-full"
            />
          </div>

          <div>
            <label className="block font-semibold text-ink mb-1.5">Context & Response Script</label>
            <textarea
              id="kb-editor-content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Provide exact facts, pricing, or instructions for the AI voice assistant…"
              rows={7}
              className="input w-full resize-y font-mono text-xs leading-relaxed"
            />
            <p className="text-[11px] text-ink-muted mt-1 text-right">{content.length} characters</p>
          </div>

          <label className="flex items-center gap-2 cursor-pointer pt-1">
            <input
              id="kb-editor-active"
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-hairline-dark text-accent focus:ring-accent"
            />
            <span className="text-xs text-ink font-medium">Enable for live AI conversations</span>
          </label>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-hairline bg-canvas-soft/40 flex justify-end gap-2.5">
          <button onClick={onClose} className="btn btn-secondary text-xs py-1.5 px-3.5">
            Cancel
          </button>
          <button id="kb-editor-save-btn" onClick={handleSave} className="btn btn-primary text-xs py-1.5 px-4 flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5" />
            <span>Save Item</span>
          </button>
        </div>
      </div>
    </div>
  )
}
