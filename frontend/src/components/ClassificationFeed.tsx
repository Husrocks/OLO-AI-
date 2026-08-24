import type { StatusUpdatedPayload } from '@/types'
import {
  CheckCircle2,
  Calendar,
  Ban,
  Voicemail,
  MinusCircle,
  HelpCircle,
  Sparkles,
} from 'lucide-react'

interface ClassificationFeedProps {
  items: StatusUpdatedPayload[]
}

const OUTCOME_CONFIG: Record<string, { icon: React.ComponentType<{ className?: string }>; cls: string; label: string }> = {
  INTERESTED:     { icon: CheckCircle2, cls: 'text-emerald-800 bg-emerald-50 border-emerald-200', label: 'Interested' },
  CALLBACK:       { icon: Calendar,     cls: 'text-blue-800 bg-blue-50 border-blue-200',       label: 'Callback' },
  DNC:            { icon: Ban,          cls: 'text-red-800 bg-red-50 border-red-200',          label: 'Do Not Call' },
  JUNK:           { icon: MinusCircle,  cls: 'text-gray-700 bg-gray-50 border-gray-200',        label: 'Junk / Wrong' },
  VOICEMAIL:      { icon: Voicemail,    cls: 'text-amber-800 bg-amber-50 border-amber-200',     label: 'Voicemail' },
  NO_ENGAGEMENT:  { icon: MinusCircle,  cls: 'text-gray-600 bg-gray-50 border-gray-200',        label: 'No Engagement' },
}

export function ClassificationFeed({ items }: ClassificationFeedProps) {
  if (items.length === 0) {
    return (
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-3 border-b border-hairline pb-2.5">
          <Sparkles className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-semibold text-ink">AI Live Classification</h3>
        </div>
        <p className="text-xs text-ink-muted italic text-center py-5">
          Real-time AI call outcomes will stream here.
        </p>
      </div>
    )
  }

  return (
    <div className="card p-5 space-y-3">
      <div className="flex items-center justify-between border-b border-hairline pb-2.5">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-semibold text-ink">AI Live Classification</h3>
        </div>
        <span className="text-[11px] font-medium text-ink-muted bg-canvas-soft px-2 py-0.5 rounded-full border border-hairline">
          {items.length} recent
        </span>
      </div>

      <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
        {items.map((item, i) => {
          const cfg = OUTCOME_CONFIG[item.outcome] ?? { icon: HelpCircle, cls: 'text-gray-700 bg-gray-50 border-gray-200', label: item.outcome }
          const Icon = cfg.icon
          const confPct = Math.round(item.confidence * 100)

          return (
            <div
              key={`${item.leadId}-${i}`}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs ${cfg.cls} animate-slide-up`}
            >
              <Icon className="w-3.5 h-3.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <span className="font-semibold text-xs">{cfg.label}</span>
                <span className="opacity-75 font-mono text-[11px] ml-1.5">Lead #{item.leadId}</span>
              </div>
              <div className="flex-shrink-0 flex items-center gap-1.5">
                <div className="w-12 h-1.5 bg-black/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-current rounded-full transition-all"
                    style={{ width: `${confPct}%` }}
                  />
                </div>
                <span className="font-mono text-[10px] font-semibold">{confPct}%</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
