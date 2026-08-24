import type { HotLeadPayload } from '@/types'
import { Flame, ArrowRight, X } from 'lucide-react'

interface HotLeadBannerProps {
  leads: HotLeadPayload[]
  onDismiss: (leadId: number) => void
  onView: (leadId: number) => void
}

const INTEREST_STYLES = {
  HIGH:   { border: 'border-red-300', bg: 'bg-red-50/80', badge: 'bg-red-100 text-red-800 border-red-200', text: 'text-red-900', iconText: 'text-red-600' },
  MEDIUM: { border: 'border-amber-300', bg: 'bg-amber-50/80', badge: 'bg-amber-100 text-amber-800 border-amber-200', text: 'text-amber-900', iconText: 'text-amber-600' },
  LOW:    { border: 'border-blue-300', bg: 'bg-blue-50/80', badge: 'bg-blue-100 text-blue-800 border-blue-200', text: 'text-blue-900', iconText: 'text-blue-600' },
}

export function HotLeadBanner({ leads, onDismiss, onView }: HotLeadBannerProps) {
  if (leads.length === 0) return null

  return (
    <div className="space-y-2.5">
      {leads.map((payload) => {
        const style = INTEREST_STYLES[payload.interestLevel] || INTEREST_STYLES.HIGH
        return (
          <div
            key={payload.lead.id}
            id={`hot-lead-banner-${payload.lead.id}`}
            className={`relative overflow-hidden rounded-xl p-4 border ${style.border} ${style.bg} backdrop-blur-sm shadow-subtle animate-slide-up flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
          >
            <div className="flex items-start gap-3 min-w-0">
              <div className="p-2 rounded-lg bg-white shadow-subtle border border-hairline flex-shrink-0">
                <Flame className={`w-5 h-5 ${style.iconText}`} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-sm text-ink">
                    Hot Lead: {payload.lead.name ?? payload.lead.phoneNumber}
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider ${style.badge}`}>
                    {payload.interestLevel} Priority
                  </span>
                </div>
                {payload.keyMoment && (
                  <p className="text-xs text-ink-muted italic mt-0.5 truncate max-w-xl">
                    "{payload.keyMoment}"
                  </p>
                )}
                <p className="text-xs font-mono text-ink-muted mt-0.5">{payload.lead.phoneNumber}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-center">
              <button
                id={`hot-lead-view-btn-${payload.lead.id}`}
                onClick={() => onView(payload.lead.id)}
                className="btn btn-primary text-xs py-1.5 px-3 flex items-center gap-1"
              >
                <span>View Details</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                id={`hot-lead-dismiss-btn-${payload.lead.id}`}
                onClick={() => onDismiss(payload.lead.id)}
                className="btn btn-ghost text-xs py-1.5 px-2 text-ink-muted hover:text-ink"
                title="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
