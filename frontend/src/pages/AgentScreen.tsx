import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { PhoneCall, Bot, Clock, User, PhoneOff, Check, AlertCircle } from 'lucide-react'
import { useAgentStore } from '@/store/agentStore'
import { useDialerStore } from '@/store/dialerStore'
import { useSocket } from '@/hooks/useSocket'
import { ScreeningStatus } from '@/components/ScreeningStatus'
import { AlertModal } from '@/components/AlertModal'
import { DispositionButtons } from '@/components/DispositionButtons'
import type { AITransferInitiatedPayload } from '@/types'

export function AgentScreen() {
  const { id } = useParams<{ id: string }>()
  const agentId = parseInt(id ?? '0', 10)

  const {
    screenState,
    currentLead,
    callDuration,
    inboundCall,
    setAgentId,
    setScreenState,
    onHumanDetected,
    onCallEnded,
    onInboundCall,
    onInboundAccepted,
    onInboundRejected,
  } = useAgentStore()

  const { onStatsUpdate, onDialerStatusChange, status, mode } = useDialerStore()

  // Ringing timer for inbound state
  const [ringingSeconds, setRingingSeconds] = useState(0)
  const ringingRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Set agent ID on mount
  useEffect(() => {
    if (agentId) setAgentId(agentId)
    document.title = `Agent #${agentId} Screen — OLO`
  }, [agentId, setAgentId])

  // Start/stop ringing timer
  useEffect(() => {
    if (screenState === 'inbound') {
      setRingingSeconds(0)
      ringingRef.current = setInterval(() => {
        setRingingSeconds((s) => s + 1)
      }, 1000)
    } else {
      if (ringingRef.current) clearInterval(ringingRef.current)
    }
    return () => {
      if (ringingRef.current) clearInterval(ringingRef.current)
    }
  }, [screenState])

  // Infinite repeated mock call loop for demonstration mode
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null

    const DEMO_PEOPLE = [
      { name: 'John Doe (Demo)', phoneNumber: '+12065551101', company: 'Initech', notes: 'Looking for voice prompt migration details' },
      { name: 'Sarah Conner (Demo)', phoneNumber: '+14155552671', company: 'Cyberdyne Systems', notes: 'Interested in AI screener auto-routing rules' },
      { name: 'Bruce Wayne (Demo)', phoneNumber: '+16505556677', company: 'Wayne Enterprises', notes: 'Needs high-volume inbound callback queues' },
      { name: 'Tony Stark (Demo)', phoneNumber: '+13105559988', company: 'Stark Industries', notes: 'Wants multi-agent scaling configurations' },
      { name: 'Clark Kent (Demo)', phoneNumber: '+12125554433', company: 'Daily Planet', notes: 'Checking pricing for custom AI workflows' }
    ]

    if (status === 'running' && mode === 'SCREENER' && screenState === 'screening') {
      // Dial repeatedly: Wait 6 seconds, then trigger the next mock caller
      timer = setTimeout(() => {
        const nextPerson = DEMO_PEOPLE[Math.floor(Math.random() * DEMO_PEOPLE.length)]
        onHumanDetected({
          retellCallId: `mock_call_${Math.random().toString(36).substring(2, 11)}`,
          leadId: Math.floor(Math.random() * 1000) + 500,
          ...nextPerson
        })
      }, 6000)
    }

    return () => {
      if (timer) clearTimeout(timer)
    }
  }, [status, mode, screenState, onHumanDetected])

  const formatRinging = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

  // Socket.io — agent room
  useSocket({
    room: String(agentId),
    onLiveHuman: (payload) => {
      onHumanDetected(payload)
    },
    onCallEnded: (payload) => {
      onCallEnded(payload.duration)
    },
    onDialerStatus: (status) => {
      onDialerStatusChange(status)
      if (status === 'running' && mode === 'SCREENER' && screenState === 'idle') {
        setScreenState('screening')
      }
      if (status === 'stopped' || status === 'idle' || mode === 'AI_AGENT') {
        if (screenState === 'screening') setScreenState('idle')
      }
    },
    onAITransferInitiated: (payload: AITransferInitiatedPayload) => {
      if (payload.agentId === agentId) {
        onInboundCall({
          retellCallId:  payload.retellCallId,
          agentId:       payload.agentId,
          fromTransfer:  true,
        })
      }
    },
    onStatsUpdate,
  })

  return (
    <main className="relative min-h-screen bg-canvas-soft flex flex-col">
      {/* ── IDLE ── */}
      {screenState === 'idle' && (
        <div className="flex flex-col items-center justify-center min-h-screen gap-4 p-8">
          <div className="w-16 h-16 rounded-2xl bg-white shadow-card border border-hairline flex items-center justify-center text-xl font-bold text-ink">
            <User className="w-8 h-8 text-accent" />
          </div>
          <div className="text-center space-y-1">
            <h1 className="text-lg font-bold text-ink">Agent Terminal #{agentId}</h1>
            <p className="text-xs text-ink-muted max-w-xs">
              Waiting for supervisor to launch the dialer session. Keep your softphone open.
            </p>
          </div>
          <span className="badge badge-pending font-mono">STANDBY / OFFLINE</span>
        </div>
      )}

      {/* ── SCREENING ── (shown as blurred background when alert is active) */}
      {(screenState === 'screening' ||
        screenState === 'live_human' ||
        screenState === 'disposition') && (
        <div
          className={
            screenState !== 'screening'
              ? 'filter blur-sm pointer-events-none select-none'
              : ''
          }
        >
          <ScreeningStatus />
        </div>
      )}

      {/* ── LIVE HUMAN ALERT ── */}
      {screenState === 'live_human' && currentLead && (
        <AlertModal lead={currentLead} />
      )}

      {/* ── DISPOSITION MODAL ── */}
      {screenState === 'disposition' && currentLead && (
        <>
          <div
            className="fixed inset-0 z-40 bg-ink/50 backdrop-blur-sm"
            aria-hidden="true"
          />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="w-full max-w-md card animate-slide-up overflow-hidden shadow-modal">
              <DispositionButtons
                leadId={currentLead.leadId}
                callDuration={callDuration}
                leadName={currentLead.name}
              />
            </div>
          </div>
        </>
      )}

      {/* ── STATE 5: INBOUND / AI TRANSFER ── */}
      {screenState === 'inbound' && inboundCall && (
        <>
          <div
            className="fixed inset-0 z-40 bg-ink/70 backdrop-blur-sm"
            aria-hidden="true"
          />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="w-full max-w-sm card overflow-hidden shadow-modal animate-slide-up border-2 border-indigo-600">
              {/* Header */}
              <div className="px-6 py-4 text-white text-center bg-indigo-600">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center mx-auto mb-2 text-white">
                  <PhoneCall className="w-5 h-5 animate-bounce" />
                </div>
                <h2 className="text-base font-bold tracking-tight uppercase">Incoming Call Transfer</h2>
                <p className="text-xs text-white/80 mt-0.5">
                  {inboundCall.fromTransfer ? 'AI Agent handoff to closer' : 'Direct inbound caller'}
                </p>
              </div>

              <div className="p-6 text-center space-y-3">
                {inboundCall.fromTransfer && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-50 text-indigo-800 text-xs font-semibold rounded-full border border-indigo-200">
                    <Bot className="w-3.5 h-3.5 text-indigo-600" />
                    <span>AI qualified customer</span>
                  </div>
                )}
                <p className="text-xs text-ink-muted">Customer is on the line…</p>
                <p className="font-mono text-2xl font-bold text-ink tabular-nums flex items-center justify-center gap-1.5">
                  <Clock className="w-5 h-5 text-indigo-600" />
                  <span>{formatRinging(ringingSeconds)}</span>
                </p>
              </div>

              <div className="px-6 pb-6 flex gap-3">
                <button
                  id="inbound-reject-btn"
                  onClick={onInboundRejected}
                  className="btn btn-secondary flex-1 py-2.5 text-xs font-semibold text-red-600 border-red-200 hover:bg-red-50 flex items-center justify-center gap-1.5"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                  <span>Decline</span>
                </button>
                <button
                  id="inbound-accept-btn"
                  onClick={onInboundAccepted}
                  className="btn btn-primary flex-1 py-2.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 border-emerald-600 flex items-center justify-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Accept Call</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </main>
  )
}
