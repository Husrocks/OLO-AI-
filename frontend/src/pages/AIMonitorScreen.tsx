import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bot, Radio, ArrowLeft } from 'lucide-react'
import { Navbar } from '@/components/Navbar'
import { ToastContainer } from '@/components/ToastContainer'
import { useAIMonitorStore } from '@/store/aiMonitorStore'
import { useSocket } from '@/hooks/useSocket'
import { useToastStore } from '@/store/toastStore'
import { AICallCard } from '@/components/AICallCard'
import { ClassificationFeed } from '@/components/ClassificationFeed'
import type { AICallStartedPayload, AITranscriptUpdatePayload, StatusUpdatedPayload, HotLeadPayload } from '@/types'

export function AIMonitorScreen() {
  const navigate = useNavigate()
  const { addToast } = useToastStore()
  const {
    activeCalls,
    classificationFeed,
    addActiveCall,
    updateTranscript,
    removeCall,
    addClassification,
  } = useAIMonitorStore()

  // Subscribe to AI monitor socket events
  useSocket({
    room: 'ai_monitor',
    onAICallStarted: (payload: AICallStartedPayload) => {
      addActiveCall({
        leadId:      payload.leadId,
        retellCallId: payload.retellCallId,
        lead:        payload.lead,
        transcript:  '',
        duration:    0,
        status:      'DIALING',
      })
    },
    onAITranscriptUpdate: (payload: AITranscriptUpdatePayload) => {
      updateTranscript(payload.leadId, payload.transcript, payload.duration)
    },
    onStatusUpdated: (payload: StatusUpdatedPayload) => {
      addClassification(payload)
      removeCall(payload.leadId)
    },
    onHotLead: (payload: HotLeadPayload) => {
      addToast(
        `Hot Lead: ${payload.lead.name ?? payload.lead.phoneNumber} — ${payload.interestLevel} interest`,
        'success',
      )
    },
  })

  useEffect(() => {
    document.title = 'AI Monitor — OLO Call Center'
  }, [])

  const handleTakeOver = (retellCallId: string) => {
    addToast(`Transfer initiated for call ${retellCallId}`, 'info')
  }

  const handleEndCall = (retellCallId: string) => {
    addToast(`Ending call ${retellCallId}…`, 'info')
  }

  return (
    <div className="min-h-screen bg-canvas-soft flex flex-col pb-12">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full mt-6 space-y-6 flex-1">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-ink tracking-tight flex items-center gap-2">
              <Bot className="w-5 h-5 text-indigo-600" />
              <span>AI Agent Monitor</span>
            </h1>
            <p className="text-xs text-ink-muted mt-0.5">
              Live call transcription, real-time supervision, and human agent takeover
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border ${
              activeCalls.length > 0
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-canvas-soft text-ink-muted border-hairline'
            }`}>
              <span
                className={`w-2 h-2 rounded-full ${activeCalls.length > 0 ? 'bg-emerald-500 animate-pulse-dot' : 'bg-gray-300'}`}
              />
              <span>{activeCalls.length > 0 ? `${activeCalls.length} Active AI Call${activeCalls.length > 1 ? 's' : ''}` : 'No Active AI Calls'}</span>
            </div>

            <button
              id="monitor-back-btn"
              onClick={() => navigate('/dashboard')}
              className="btn btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Active Calls Panel (2/3) */}
          <div className="lg:col-span-2 space-y-4">
            {activeCalls.length === 0 ? (
              <div className="card p-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center mx-auto text-indigo-600 border border-indigo-100">
                  <Radio className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-ink">No Active AI Calls</h2>
                  <p className="text-xs text-ink-muted max-w-sm mx-auto mt-1">
                    Start the dialer in <strong>AI Agent Mode</strong> from the Dashboard. Live audio streams and transcripts will appear here.
                  </p>
                </div>
                <div>
                  <button
                    onClick={() => navigate('/dashboard')}
                    className="btn btn-primary text-xs py-2 px-4 mt-2"
                  >
                    Go to Dashboard
                  </button>
                </div>
              </div>
            ) : (
              activeCalls.map((call) => (
                <AICallCard
                  key={call.retellCallId}
                  call={call}
                  onTakeOver={handleTakeOver}
                  onEndCall={handleEndCall}
                />
              ))
            )}
          </div>

          {/* Right Col: Feed & Stats */}
          <div className="space-y-6">
            <ClassificationFeed items={classificationFeed} />

            {/* Session Stats */}
            <div className="card p-5 space-y-3">
              <h3 className="text-sm font-semibold text-ink border-b border-hairline pb-2.5">Session Overview</h3>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between items-center py-1">
                  <span className="text-ink-muted">Active In Call</span>
                  <span className="font-mono font-bold text-ink">{activeCalls.length}</span>
                </div>
                <div className="flex justify-between items-center py-1 border-t border-hairline/60">
                  <span className="text-ink-muted">Total Classified</span>
                  <span className="font-mono font-bold text-ink">{classificationFeed.length}</span>
                </div>
                <div className="flex justify-between items-center py-1 border-t border-hairline/60">
                  <span className="text-ink-muted">Interested Outcomes</span>
                  <span className="font-mono font-bold text-emerald-700">
                    {classificationFeed.filter((c) => c.outcome === 'INTERESTED').length}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <ToastContainer />
    </div>
  )
}
