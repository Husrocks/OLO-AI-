import { useEffect, useRef } from 'react'
import { Radio, Phone, Activity } from 'lucide-react'
import { useDialerStore } from '@/store/dialerStore'

interface Props {
  currentNumber?: string | null
}

function formatElapsed(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}h ${m}m active`
  if (m > 0) return `${m}m ${s}s active`
  return `${s}s active`
}

function CountUpNumber({ value }: { value: number }) {
  const prevRef = useRef(value)
  const key = value !== prevRef.current ? value : undefined
  prevRef.current = value
  return (
    <span key={key} className="stat-number animate-count-up text-ink">
      {value.toLocaleString()}
    </span>
  )
}

export function ScreeningStatus({ currentNumber }: Props) {
  const { stats, sessionStart, mode } = useDialerStore()
  const elapsedRef = useRef(0)
  const elapsedDisplayRef = useRef<HTMLSpanElement>(null)

  const modeLabel = mode === 'AI_AGENT' ? 'AI Voice Agent Calling' : 'Automated Call Screening'

  useEffect(() => {
    if (!sessionStart) return
    const tick = () => {
      elapsedRef.current = Math.floor((Date.now() - sessionStart.getTime()) / 1000)
      if (elapsedDisplayRef.current) {
        elapsedDisplayRef.current.textContent = formatElapsed(elapsedRef.current)
      }
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [sessionStart])

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-canvas-soft px-4">
      <div className="card p-8 sm:p-10 w-full max-w-lg text-center space-y-6 shadow-elevated">
        {/* Status header */}
        <div className="flex items-center justify-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-accent animate-pulse-dot" />
          <h1 className="text-base font-bold tracking-tight text-ink uppercase">
            {modeLabel}
          </h1>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-3 gap-3">
          <div className="flex flex-col items-center gap-1 p-3.5 rounded-lg bg-canvas-soft border border-hairline">
            <CountUpNumber value={stats.totalDialed} />
            <span className="stat-label">Dialed</span>
          </div>
          <div className="flex flex-col items-center gap-1 p-3.5 rounded-lg bg-canvas-soft border border-hairline">
            <CountUpNumber value={stats.humansFound} />
            <span className="stat-label text-accent">Connected</span>
          </div>
          <div className="flex flex-col items-center gap-1 p-3.5 rounded-lg bg-canvas-soft border border-hairline">
            <CountUpNumber value={stats.queueLeft} />
            <span className="stat-label">In Queue</span>
          </div>
        </div>

        {/* Current dial */}
        <div className="p-3 bg-canvas-soft rounded-lg border border-hairline flex items-center justify-center gap-2 text-xs">
          <Phone className="w-3.5 h-3.5 text-accent animate-pulse" />
          <span className="text-ink-muted">
            {currentNumber ? (
              <>
                Calling <strong className="font-mono text-ink">{currentNumber}</strong>…
              </>
            ) : (
              'Queueing next phone number…'
            )}
          </span>
        </div>

        {/* Session time */}
        <div className="pt-2 border-t border-hairline text-xs font-mono text-ink-muted flex items-center justify-center gap-1.5">
          <Activity className="w-3.5 h-3.5 opacity-60" />
          {sessionStart ? (
            <span>
              Session started {sessionStart.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · <span ref={elapsedDisplayRef}>{formatElapsed(0)}</span>
            </span>
          ) : (
            <span>Session idle</span>
          )}
        </div>
      </div>
    </div>
  )
}
