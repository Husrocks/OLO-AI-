import { useState, useRef, useEffect } from 'react'
import {
  PhoneCall,
  User,
  Bot,
  PhoneForwarded,
  PhoneOff,
  Flame,
  Zap,
  Activity,
  Volume2,
} from 'lucide-react'
import type { AILiveCall } from '@/types'

interface AICallCardProps {
  call: AILiveCall
  onTakeOver: (retellCallId: string) => void
  onEndCall: (retellCallId: string) => void
}

const STATUS_CONFIG: Record<AILiveCall['status'], { label: string; cls: string; icon: React.ComponentType<{ className?: string }> }> = {
  DIALING:      { label: 'Dialing',      cls: 'bg-blue-50 text-blue-700 border-blue-200',      icon: PhoneCall },
  CONNECTED:    { label: 'Connected',    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: Activity },
  PITCHING:     { label: 'Pitching',     cls: 'bg-amber-50 text-amber-700 border-amber-200',   icon: Flame },
  CLOSING:      { label: 'Closing',      cls: 'bg-indigo-50 text-indigo-700 border-indigo-200', icon: Zap },
  TRANSFERRING: { label: 'Transferring', cls: 'bg-purple-50 text-purple-700 border-purple-200', icon: PhoneForwarded },
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function parseTranscriptLines(transcript: string) {
  return transcript.split('\n').filter(Boolean).map((line, i) => {
    const isAI = line.startsWith('Agent:') || line.startsWith('AI:')
    return { id: i, line: line.replace(/^(Agent:|AI:|User:|Human:)\s*/i, ''), isAI }
  })
}

export function AICallCard({ call, onTakeOver, onEndCall }: AICallCardProps) {
  const transcriptRef = useRef<HTMLDivElement>(null)
  const [confirmEnd, setConfirmEnd] = useState(false)

  // Auto-scroll transcript to bottom as it updates
  useEffect(() => {
    if (transcriptRef.current) {
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight
    }
  }, [call.transcript])

  const lines = parseTranscriptLines(call.transcript)
  const statusCfg = STATUS_CONFIG[call.status] ?? STATUS_CONFIG.CONNECTED
  const StatusIcon = statusCfg.icon

  return (
    <div className="card overflow-hidden border border-hairline shadow-subtle animate-slide-up">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-hairline bg-canvas-soft/40 flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-xs shadow-sm">
            {call.lead.name?.[0]?.toUpperCase() ?? <User className="w-4 h-4" />}
          </div>
          <div>
            <p className="font-semibold text-ink text-sm leading-tight">
              {call.lead.name ?? 'Unknown Lead'}
            </p>
            <p className="text-xs font-mono text-ink-muted">{call.lead.phoneNumber}</p>
            {call.lead.company && (
              <p className="text-[11px] text-ink-muted">{call.lead.company}</p>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end gap-1">
          <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full border ${statusCfg.cls}`}>
            <StatusIcon className="w-3 h-3" />
            <span>{statusCfg.label}</span>
          </span>
          <span className="text-xs text-ink-muted font-mono font-medium">{formatDuration(call.duration)}</span>
        </div>
      </div>

      {/* Live Transcript */}
      <div
        ref={transcriptRef}
        className="p-4 space-y-2.5 overflow-y-auto bg-canvas-soft/30 font-sans text-xs"
        style={{ minHeight: '130px', maxHeight: '200px' }}
      >
        {lines.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-6 text-ink-muted gap-1 animate-pulse">
            <Volume2 className="w-5 h-5 opacity-40" />
            <p className="text-xs italic">Live audio connection established — waiting for voice input…</p>
          </div>
        ) : (
          lines.map(({ id, line, isAI }) => (
            <div key={id} className={`flex items-start gap-2 ${isAI ? '' : 'flex-row-reverse'}`}>
              <div className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 text-[10px] ${
                isAI ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-200 text-gray-700'
              }`}>
                {isAI ? <Bot className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
              </div>
              <p
                className={`leading-relaxed px-3 py-2 rounded-xl max-w-[80%] ${
                  isAI
                    ? 'bg-indigo-50/90 text-indigo-950 border border-indigo-100 rounded-tl-none'
                    : 'bg-white text-ink border border-hairline rounded-tr-none shadow-subtle'
                }`}
              >
                {line}
              </p>
            </div>
          ))
        )}
      </div>

      {/* Actions */}
      <div className="px-5 py-3 border-t border-hairline bg-canvas-soft/20 flex items-center justify-between gap-3">
        <button
          id={`takeover-btn-${call.leadId}`}
          onClick={() => onTakeOver(call.retellCallId)}
          className="btn btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 border-indigo-600"
        >
          <PhoneForwarded className="w-3.5 h-3.5" />
          <span>Transfer / Take Over</span>
        </button>

        {confirmEnd ? (
          <div className="flex items-center gap-1.5 animate-fade-in">
            <button
              onClick={() => setConfirmEnd(false)}
              className="btn btn-secondary text-xs py-1 px-2.5"
            >
              Cancel
            </button>
            <button
              id={`end-call-confirm-btn-${call.leadId}`}
              onClick={() => { setConfirmEnd(false); onEndCall(call.retellCallId) }}
              className="btn btn-danger text-xs py-1 px-2.5 bg-red-600 text-white hover:bg-red-700 border-transparent"
            >
              End Call Now
            </button>
          </div>
        ) : (
          <button
            id={`end-call-btn-${call.leadId}`}
            onClick={() => setConfirmEnd(true)}
            className="btn btn-danger text-xs py-1.5 px-3 flex items-center gap-1.5"
          >
            <PhoneOff className="w-3.5 h-3.5" />
            <span>End Call</span>
          </button>
        )}
      </div>
    </div>
  )
}
