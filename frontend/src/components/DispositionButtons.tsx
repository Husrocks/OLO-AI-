import { useState } from 'react'
import { CheckCircle2, Calendar, Ban, MinusCircle, Clock, Check } from 'lucide-react'
import api from '@/lib/api'
import type { DispositionType, DispositionRequest } from '@/types'
import { useAgentStore } from '@/store/agentStore'

interface Props {
  leadId: number
  callDuration: number
  leadName: string | null
}

const DISPOSITIONS: Array<{
  type: DispositionType
  label: string
  icon: React.ComponentType<{ className?: string }>
  description: string
  colorClass: string
  iconClass: string
}> = [
  {
    type: 'INTERESTED',
    label: 'Interested Lead',
    icon: CheckCircle2,
    description: 'Wants product info / quote',
    colorClass: 'border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/80 text-emerald-950',
    iconClass: 'text-emerald-600',
  },
  {
    type: 'CALLBACK',
    label: 'Schedule Callback',
    icon: Calendar,
    description: 'Requested follow-up call',
    colorClass: 'border-blue-200 bg-blue-50/70 hover:bg-blue-100/80 text-blue-950',
    iconClass: 'text-blue-600',
  },
  {
    type: 'DNC',
    label: 'Not Interested / DNC',
    icon: Ban,
    description: 'Do not contact again',
    colorClass: 'border-red-200 bg-red-50/70 hover:bg-red-100/80 text-red-950',
    iconClass: 'text-red-600',
  },
  {
    type: 'JUNK',
    label: 'No Engagement',
    icon: MinusCircle,
    description: 'Wrong number / silent / hung up',
    colorClass: 'border-gray-200 bg-gray-50/80 hover:bg-gray-100 text-gray-950',
    iconClass: 'text-gray-600',
  },
]

export function DispositionButtons({ leadId, callDuration, leadName }: Props) {
  const { onDispositionLogged } = useAgentStore()
  const [selected, setSelected] = useState<DispositionType | null>(null)
  const [callbackTime, setCallbackTime] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const minutes = Math.floor(callDuration / 60)
  const seconds = callDuration % 60
  const durationLabel =
    minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`

  async function handleSubmit(type: DispositionType) {
    setSelected(type)
    if (type === 'CALLBACK' && !callbackTime) return

    setLoading(true)
    setError(null)

    const body: DispositionRequest = {
      disposition: type,
      ...(type === 'CALLBACK' && callbackTime
        ? { callbackTime: new Date(callbackTime).toISOString() }
        : {}),
    }

    try {
      await api.patch(`/api/leads/${leadId}/disposition`, body)
      onDispositionLogged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save outcome — tap to retry')
      setLoading(false)
      setSelected(null)
    }
  }

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="text-center space-y-1">
        <h2 className="font-semibold text-ink text-base">Call Ended — Select Outcome</h2>
        <p className="text-xs text-ink-muted flex items-center justify-center gap-1.5 font-mono">
          <span>{leadName ?? 'Unknown Lead'}</span>
          <span>·</span>
          <Clock className="w-3.5 h-3.5" />
          <span>{durationLabel}</span>
        </p>
      </div>

      {/* Disposition grid */}
      <div className="grid grid-cols-2 gap-3">
        {DISPOSITIONS.map((d) => {
          const Icon = d.icon
          return (
            <button
              key={d.type}
              onClick={() => handleSubmit(d.type)}
              disabled={loading}
              className={`
                flex flex-col items-start gap-1.5 p-3.5 rounded-lg border text-left
                transition-all duration-150 active:scale-[0.98]
                ${d.colorClass}
                ${selected === d.type ? 'ring-2 ring-accent border-transparent' : ''}
                disabled:opacity-50 disabled:cursor-not-allowed
              `}
            >
              <Icon className={`w-5 h-5 ${d.iconClass}`} />
              <div>
                <span className="font-semibold text-xs text-ink block">{d.label}</span>
                <span className="text-[11px] text-ink-muted block mt-0.5 leading-snug">{d.description}</span>
              </div>
            </button>
          )
        })}
      </div>

      {/* Callback datetime picker */}
      {selected === 'CALLBACK' && (
        <div className="space-y-3 p-4 bg-canvas-soft rounded-lg border border-hairline animate-fade-in">
          <label className="block text-xs font-semibold text-ink">
            Schedule Callback Date & Time
          </label>
          <input
            type="datetime-local"
            value={callbackTime}
            onChange={(e) => setCallbackTime(e.target.value)}
            className="input text-xs"
            min={new Date().toISOString().slice(0, 16)}
          />
          <button
            onClick={() => handleSubmit('CALLBACK')}
            disabled={!callbackTime || loading}
            className="btn btn-primary w-full text-xs py-2 flex items-center justify-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{loading ? 'Saving…' : 'Confirm Callback'}</span>
          </button>
        </div>
      )}

      {/* Error toast */}
      {error && (
        <p
          className="text-xs text-center text-red-700 bg-red-50 border border-red-200 rounded-md p-2.5 animate-fade-in cursor-pointer"
          onClick={() => setError(null)}
        >
          {error}
        </p>
      )}
    </div>
  )
}
