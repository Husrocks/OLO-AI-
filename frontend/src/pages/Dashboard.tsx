import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Navbar } from '@/components/Navbar'
import { StatsPanel } from '@/components/StatsPanel'
import { DialerControls } from '@/components/DialerControls'
import { AgentTable } from '@/components/AgentTable'
import { CallsChart } from '@/components/CallsChart'
import { ActivityGraphs } from '@/components/ActivityGraphs'
import { LeadUpload } from '@/components/LeadUpload'
import { LeadQueueTable } from '@/components/LeadQueueTable'
import { ToastContainer } from '@/components/ToastContainer'
import { ModeSelector } from '@/components/ModeSelector'
import { HotLeadBanner } from '@/components/HotLeadBanner'
import { CallbacksPanel } from '@/components/CallbacksPanel'
import { ClassificationFeed } from '@/components/ClassificationFeed'
import { useToastStore } from '@/store/toastStore'
import { useSocket } from '@/hooks/useSocket'
import { useDialerStore } from '@/store/dialerStore'
import { useCallbackStore } from '@/store/callbackStore'
import { useAIMonitorStore } from '@/store/aiMonitorStore'
import { Sliders, Sparkles, Activity } from 'lucide-react'
import type { HotLeadPayload, StatusUpdatedPayload, CallbackDuePayload } from '@/types'

export function Dashboard() {
  const navigate = useNavigate()
  const { addToast } = useToastStore()
  const { onStatsUpdate, onDialerStatusChange, mode, setMode, status } = useDialerStore()
  const { todayCallbacks, fetchToday, markDone, addDueAlert } = useCallbackStore()
  const { classificationFeed, addClassification } = useAIMonitorStore()

  const [hotLeads, setHotLeads] = useState<HotLeadPayload[]>([])

  useEffect(() => {
    document.title = 'Dashboard — OLO AI Call Center'
    fetchToday()
  }, [fetchToday])

  // Join manager room and handle all manager socket events
  useSocket({
    room: 'manager',
    onStatsUpdate,
    onDialerStatus: onDialerStatusChange,
    onQueueEmpty: () => {
      addToast('Dialer queue is empty! Dialer paused.', 'info')
    },
    onHotLead: (payload: HotLeadPayload) => {
      setHotLeads((prev) => [payload, ...prev.filter((h) => h.lead.id !== payload.lead.id)])
      addToast(`Hot lead detected: ${payload.lead.name ?? payload.lead.phoneNumber}`, 'success')
    },
    onStatusUpdated: (payload: StatusUpdatedPayload) => {
      addClassification(payload)
    },
    onCallbackDue: (payload: CallbackDuePayload) => {
      addDueAlert(payload)
      addToast(
        `Callback due in ${payload.minutesUntilDue} min: ${payload.lead.name ?? payload.lead.phoneNumber}`,
        'info',
      )
    },
  })

  const dismissHotLead = (leadId: number) =>
    setHotLeads((prev) => prev.filter((h) => h.lead.id !== leadId))

  return (
    <div className="min-h-screen bg-slate-50/60 flex flex-col pb-16 font-sans text-slate-900">
      {/* Top Navbar */}
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full mt-6 space-y-6 flex-1">

        {/* Hot Lead Alerts */}
        {hotLeads.length > 0 && (
          <HotLeadBanner
            leads={hotLeads}
            onDismiss={dismissHotLead}
            onView={(id) => navigate(`/calls?leadId=${id}`)}
          />
        )}

        {/* Dialer Session Control Hero Card */}
        <div className="card p-5 sm:p-6 space-y-5 rounded-2xl border border-slate-200/80 bg-white shadow-sm hover:shadow-md transition-all">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200/80 flex items-center justify-center text-blue-600 shadow-sm">
                <Sliders className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
                  <span>Dialer Session Control</span>
                  {status === 'running' && (
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                  )}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 font-medium">
                  Select engine mode and control outbound calling queue
                </p>
              </div>
            </div>

            <ModeSelector
              mode={mode}
              onChange={setMode}
              disabled={status === 'running'}
            />
          </div>

          <div className="border-t border-slate-100 pt-4">
            <DialerControls onError={(msg) => addToast(msg, 'error')} />
          </div>
        </div>

        {/* Key Metrics Stats Row */}
        <StatsPanel />

        {/* Main Analytics Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Left Column (2/3) — Visual Charts & Agent Fleet */}
          <div className="lg:col-span-2 space-y-6">
            <ActivityGraphs />
            <CallsChart />
            <AgentTable />
          </div>

          {/* Right Column (1/3) — Queue Management & Classification */}
          <div className="space-y-6">
            <LeadUpload />
            <LeadQueueTable />

            {/* Callbacks Due Today */}
            <CallbacksPanel
              callbacks={todayCallbacks}
              onMarkDone={markDone}
              onDial={(phone) => addToast(`Dialing ${phone}…`, 'info')}
            />

            {/* AI Classification Feed (shown in AI mode or if entries exist) */}
            {(mode === 'AI_AGENT' || classificationFeed.length > 0) && (
              <ClassificationFeed items={classificationFeed.slice(0, 10)} />
            )}
          </div>
        </div>
      </main>

      <ToastContainer />
    </div>
  )
}
