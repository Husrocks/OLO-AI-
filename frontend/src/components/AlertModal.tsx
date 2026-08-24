import { useEffect, useRef, useState } from 'react'
import { PhoneCall, User, Clock, AlertTriangle, PhoneOff, Activity, Check } from 'lucide-react'
import type { LiveHumanPayload } from '@/types'
import { useAgentStore } from '@/store/agentStore'

interface Props {
  lead: LiveHumanPayload
}

function formatWait(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `0:${String(s).padStart(2, '0')}`
}

// Play a short beep using Web Audio API
function playAlertBeep() {
  try {
    const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()
    oscillator.connect(gain)
    gain.connect(ctx.destination)
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(880, ctx.currentTime)
    gain.gain.setValueAtTime(0.3, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3)
    oscillator.start(ctx.currentTime)
    oscillator.stop(ctx.currentTime + 0.3)
    // Double beep
    setTimeout(() => {
      const o2 = ctx.createOscillator()
      const g2 = ctx.createGain()
      o2.connect(g2)
      g2.connect(ctx.destination)
      o2.type = 'sine'
      o2.frequency.setValueAtTime(880, ctx.currentTime)
      g2.gain.setValueAtTime(0.3, ctx.currentTime)
      g2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3)
      o2.start(ctx.currentTime)
      o2.stop(ctx.currentTime + 0.3)
    }, 400)
  } catch {
    // AudioContext not available — silently fail
  }
}

// Request browser notification permission and fire notification
function fireNotification(lead: LiveHumanPayload) {
  const title = 'LIVE HUMAN DETECTED — ANSWER CALL NOW'
  const body = [lead.name, lead.phoneNumber, lead.company].filter(Boolean).join(' · ')

  if (Notification.permission === 'granted') {
    new Notification(title, { body, icon: '/icon.svg' })
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission().then((perm) => {
      if (perm === 'granted') new Notification(title, { body, icon: '/icon.svg' })
    })
  }
}

export function AlertModal({ lead }: Props) {
  const { waitSeconds, tickWaitTimer, onCallEnded } = useAgentStore()
  const [isAnswered, setIsAnswered] = useState(false)
  const [callSecs, setCallSecs] = useState(0)

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const callTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const isUrgent = waitSeconds >= 10

  // Start wait timer
  useEffect(() => {
    if (!isAnswered) {
      timerRef.current = setInterval(tickWaitTimer, 1000)
    } else {
      if (timerRef.current) clearInterval(timerRef.current)
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [tickWaitTimer, isAnswered])

  // Start active call timer when accepted
  useEffect(() => {
    if (isAnswered) {
      callTimerRef.current = setInterval(() => {
        setCallSecs((s) => s + 1)
      }, 1000)
    } else {
      if (callTimerRef.current) clearInterval(callTimerRef.current)
    }
    return () => {
      if (callTimerRef.current) clearInterval(callTimerRef.current)
    }
  }, [isAnswered])

  // Play beep + notification on mount
  const hasAlerted = useRef(false)
  useEffect(() => {
    if (!hasAlerted.current) {
      hasAlerted.current = true
      playAlertBeep()
      fireNotification(lead)
    }
  }, [lead])

  const displayName = lead.name ?? 'Live Caller'

  return (
    <>
      {/* Dim overlay */}
      <div
        className="fixed inset-0 z-40 bg-ink/70 backdrop-blur-sm animate-fade-overlay"
        aria-hidden="true"
      />

      {/* Modal */}
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label="Live human detected"
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
      >
        <div className={`w-full max-w-md bg-white rounded-2xl shadow-modal border-2 ${isAnswered ? 'border-emerald-600' : 'border-red-600'} overflow-hidden animate-slide-up transition-colors duration-300`}>
          {/* Header */}
          <div className={`${isAnswered ? 'bg-emerald-600' : 'bg-red-600'} px-6 py-4 flex items-center justify-between text-white transition-colors duration-300`}>
            <div className="flex items-center gap-2 font-bold text-sm tracking-tight uppercase">
              {isAnswered ? (
                <>
                  <Activity className="w-4 h-4 animate-pulse" />
                  <span>Call In Progress</span>
                </>
              ) : (
                <>
                  <PhoneCall className="w-4 h-4 animate-bounce" />
                  <span>Live Customer Ready</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1 bg-black/20 px-2 py-0.5 rounded text-xs font-mono font-semibold">
              <Clock className="w-3.5 h-3.5" />
              <span>{isAnswered ? formatWait(callSecs) : formatWait(waitSeconds)}</span>
            </div>
          </div>

          {/* Pulse Animation Indicator */}
          <div className="flex justify-center pt-6 pb-2">
            <PulseRings isAnswered={isAnswered} />
          </div>

          {/* Lead info */}
          <div className="px-6 pb-4 text-center space-y-1.5">
            <p className="font-bold text-ink text-2xl tracking-tight">
              {displayName}
            </p>
            <p className="font-mono text-ink-muted text-base font-medium">
              {lead.phoneNumber}
            </p>
            {lead.company && (
              <p className="text-xs text-ink-muted">{lead.company}</p>
            )}
            {lead.notes && (
              <div className="text-xs text-ink bg-canvas-soft rounded-lg p-3 border border-hairline text-left mt-3">
                <span className="font-semibold text-ink-muted uppercase text-[10px] block mb-0.5">Notes</span>
                {lead.notes}
              </div>
            )}
          </div>

          {/* Action controls */}
          <div className="p-4 bg-canvas-soft border-t border-hairline flex flex-col sm:flex-row items-center justify-between gap-3">
            {!isAnswered ? (
              <>
                <button
                  onClick={() => onCallEnded(0)}
                  className="btn btn-secondary px-3.5 py-2 text-sm font-bold border border-red-200 text-red-600 bg-red-50 hover:bg-red-100 flex items-center gap-1.5 w-full sm:flex-1 justify-center"
                  id="alert-decline-btn"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>Decline / Skip</span>
                </button>
                <button
                  onClick={() => setIsAnswered(true)}
                  className="btn btn-primary px-3.5 py-2 text-sm font-bold bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white flex items-center gap-1.5 w-full sm:flex-1 justify-center animate-pulse"
                  id="alert-accept-btn"
                >
                  <Check className="w-4 h-4" />
                  <span>Accept Call</span>
                </button>
              </>
            ) : (
              <button
                onClick={() => onCallEnded(callSecs)}
                className="btn btn-primary px-3.5 py-2 text-sm font-bold bg-red-600 hover:bg-red-700 border-red-600 text-white flex items-center gap-1.5 w-full justify-center"
                id="alert-end-btn"
              >
                <PhoneOff className="w-4 h-4" />
                <span>End Call</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

function PulseRings({ isAnswered }: { isAnswered: boolean }) {
  const color = isAnswered ? '16,185,129' : '220,38,38'
  const bgClass = isAnswered ? 'bg-emerald-500' : 'bg-red-600'
  return (
    <div className="relative flex items-center justify-center w-20 h-20">
      <span
        className="absolute rounded-full animate-ping-ring"
        style={{
          width: 80, height: 80,
          border: `2px solid rgba(${color},0.25)`,
          animationDelay: '0.6s',
        }}
      />
      <span
        className="absolute rounded-full animate-ping-ring"
        style={{
          width: 56, height: 56,
          border: `2px solid rgba(${color},0.4)`,
          animationDelay: '0.3s',
        }}
      />
      <span
        className="absolute rounded-full animate-ping-ring"
        style={{
          width: 36, height: 36,
          border: `2px solid rgba(${color},0.6)`,
        }}
      />
      <span className={`relative rounded-full w-5 h-5 ${bgClass} ${isAnswered ? 'animate-pulse' : 'animate-pulse-red'}`} />
    </div>
  )
}
