import type { Callback } from '@/types'
import { Calendar, Clock, Phone, Check, AlertCircle } from 'lucide-react'

interface CallbacksPanelProps {
  callbacks: Callback[]
  onMarkDone: (id: number) => void
  onDial: (phoneNumber: string) => void
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function isOverdue(iso: string): boolean {
  return new Date(iso) < new Date()
}

export function CallbacksPanel({ callbacks, onMarkDone, onDial }: CallbacksPanelProps) {
  const sorted = [...callbacks].sort(
    (a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime(),
  )

  return (
    <div className="card p-5 space-y-3.5">
      <div className="flex items-center justify-between border-b border-hairline pb-3">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-accent" />
          <h3 className="text-sm font-semibold text-ink">Callbacks Today</h3>
        </div>
        {sorted.length > 0 && (
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/20">
            {sorted.length} Due
          </span>
        )}
      </div>

      {sorted.length === 0 ? (
        <p className="text-xs text-ink-muted italic text-center py-4">
          No callbacks scheduled for today.
        </p>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
          {sorted.map((cb) => {
            const overdue = isOverdue(cb.scheduledFor)
            return (
              <div
                key={cb.id}
                id={`callback-item-${cb.id}`}
                className={`flex items-center gap-2.5 p-2.5 rounded-lg border transition-all ${
                  overdue
                    ? 'border-red-200 bg-red-50/70'
                    : 'border-hairline bg-canvas-soft hover:bg-canvas-muted'
                }`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-semibold text-ink truncate">
                      {cb.lead.name ?? cb.lead.phoneNumber}
                    </p>
                    {overdue && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-red-700 bg-red-100 px-1.5 py-0.2 rounded">
                        <AlertCircle className="w-2.5 h-2.5" />
                        Late
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-mono text-ink-muted">{cb.lead.phoneNumber}</p>
                  <p className={`text-[11px] font-mono mt-0.5 flex items-center gap-1 ${overdue ? 'text-red-700 font-semibold' : 'text-ink-muted'}`}>
                    <Clock className="w-3 h-3" />
                    <span>{formatTime(cb.scheduledFor)}</span>
                  </p>
                </div>

                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    id={`callback-dial-btn-${cb.id}`}
                    onClick={() => onDial(cb.lead.phoneNumber)}
                    className="p-1.5 text-xs font-medium rounded-md bg-accent text-white hover:bg-accent-hover transition-colors shadow-subtle"
                    title="Dial Now"
                  >
                    <Phone className="w-3.5 h-3.5" />
                  </button>
                  <button
                    id={`callback-done-btn-${cb.id}`}
                    onClick={() => onMarkDone(cb.id)}
                    className="p-1.5 text-xs font-medium rounded-md bg-white border border-emerald-300 text-emerald-700 hover:bg-emerald-50 transition-colors"
                    title="Mark Done"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
