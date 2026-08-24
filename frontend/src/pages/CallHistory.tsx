import { useState, useEffect } from 'react'
import { History, Search, FileText, ChevronLeft, ChevronRight, X, Clock, Shield, Bot } from 'lucide-react'
import { Navbar } from '@/components/Navbar'
import { ToastContainer } from '@/components/ToastContainer'
import api from '@/lib/api'
import type { CallLogEntry, PaginatedResponse } from '@/types'

export function CallHistory() {
  const [logs, setLogs] = useState<CallLogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [totalItems, setTotalItems] = useState(0)
  const [page, setPage] = useState(1)
  
  // Filter state
  const [modeFilter, setModeFilter] = useState('')
  const [viewFilter, setViewFilter] = useState('all')
  
  // Detail modal state
  const [selectedLog, setSelectedLog] = useState<CallLogEntry | null>(null)

  useEffect(() => {
    document.title = 'Call Logs — OLO Call Center'
    fetchLogs()
  }, [page, modeFilter, viewFilter])

  const fetchLogs = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.append('page', page.toString())
      params.append('pageSize', '20')
      
      if (modeFilter) params.append('mode', modeFilter)
      if (viewFilter === 'mine') {
        params.append('agentId', '1') 
      }
      
      const res = await api.get<PaginatedResponse<CallLogEntry>>(`/api/call-logs?${params.toString()}`)
      setLogs(res.data.data)
      setTotalItems(res.data.pagination.totalItems)
    } catch (err) {
      console.error('Failed to fetch logs:', err)
    } finally {
      setLoading(false)
    }
  }

  const formatDuration = (seconds: number | null) => {
    if (seconds === null) return '--'
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  return (
    <div className="min-h-screen bg-canvas-soft flex flex-col pb-12">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full mt-6 space-y-6 flex-1">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-ink tracking-tight flex items-center gap-2">
              <History className="w-5 h-5 text-ink-muted" />
              <span>Call History & Logs</span>
            </h1>
            <p className="text-xs text-ink-muted mt-0.5">
              Review completed calls, disposition classifications, and conversation transcripts
            </p>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="card p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <select 
              className="input text-xs py-1.5 px-2.5 w-auto" 
              value={viewFilter} 
              onChange={(e) => { setViewFilter(e.target.value); setPage(1) }}
            >
              <option value="all">View: All Calls</option>
              <option value="mine">View: My Calls Only</option>
            </select>
            
            <select 
              className="input text-xs py-1.5 px-2.5 w-auto" 
              value={modeFilter} 
              onChange={(e) => { setModeFilter(e.target.value); setPage(1) }}
            >
              <option value="">All Dialing Modes</option>
              <option value="SCREENER">Screener Mode</option>
              <option value="AI_AGENT">AI Agent Mode</option>
            </select>
          </div>

          <span className="text-xs text-ink-muted font-medium">
            Total Calls: <strong className="text-ink font-mono">{totalItems}</strong>
          </span>
        </div>

        {/* Call Logs Table */}
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-canvas-soft/60 border-b border-hairline text-ink-muted font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Lead Contact</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4">Outcome</th>
                  <th className="py-3 px-4 text-right">Duration</th>
                  <th className="py-3 px-4 text-right">Transcript</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {loading && logs.length === 0 ? (
                  <tr><td colSpan={6} className="py-12 text-center text-ink-muted">Loading call logs…</td></tr>
                ) : logs.length === 0 ? (
                  <tr><td colSpan={6} className="py-12 text-center text-ink-muted">No calls recorded yet.</td></tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-canvas-soft/50 transition-colors">
                      <td className="py-3 px-4 text-ink font-mono">
                        {new Date(log.calledAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-ink">{log.lead.name || 'Unknown'}</div>
                        <div className="font-mono text-ink-muted text-[11px]">{log.lead.phoneNumber}</div>
                      </td>
                      <td className="py-3 px-4">
                        {log.mode && (
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                            log.mode === 'SCREENER' 
                              ? 'bg-blue-50 text-blue-700 border-blue-200' 
                              : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                          }`}>
                            {log.mode === 'SCREENER' ? <Shield className="w-3 h-3" /> : <Bot className="w-3 h-3" />}
                            <span>{log.mode === 'SCREENER' ? 'Screener' : 'AI Agent'}</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-semibold text-ink">
                        {log.disposition ? (
                          <span className="badge badge-pending text-[10px] uppercase font-mono">
                            {log.disposition}
                          </span>
                        ) : (
                          <span className="text-ink-muted">--</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right text-ink font-mono">
                        {formatDuration(log.callDuration)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button 
                          onClick={() => setSelectedLog(log)}
                          className="btn btn-secondary text-xs py-1 px-2.5 inline-flex items-center gap-1"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          
          {/* Pagination */}
          <div className="p-3.5 border-t border-hairline bg-canvas-soft/40 flex items-center justify-between">
            <span className="text-xs text-ink-muted">
              Page {page} of {Math.max(1, Math.ceil(totalItems / 20))}
            </span>
            <div className="flex gap-2">
              <button 
                className="btn btn-secondary py-1 px-2.5 text-xs flex items-center gap-1" 
                disabled={page === 1} 
                onClick={() => setPage(p => p - 1)}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>
              <button 
                className="btn btn-secondary py-1 px-2.5 text-xs flex items-center gap-1" 
                disabled={logs.length < 20} 
                onClick={() => setPage(p => p + 1)}
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </main>

      {selectedLog && (
        <TranscriptModal log={selectedLog} onClose={() => setSelectedLog(null)} />
      )}

      <ToastContainer />
    </div>
  )
}

function TranscriptModal({ log, onClose }: { log: CallLogEntry; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-ink/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-modal w-full max-w-2xl max-h-[85vh] flex flex-col border border-hairline animate-slide-up">
        <div className="px-6 py-4 border-b border-hairline flex justify-between items-center bg-canvas-soft/40 rounded-t-xl">
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Call Log: {log.lead.name || log.lead.phoneNumber}
            </h2>
            <p className="text-xs text-ink-muted font-mono mt-0.5">
              {new Date(log.calledAt).toLocaleString()} · {log.disposition || 'No Outcome'} · {log.mode}
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded-md text-ink-muted hover:text-ink hover:bg-canvas-soft transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          <div>
            <h3 className="font-semibold text-ink mb-2 uppercase tracking-wider text-[11px] text-ink-muted">
              Conversation Transcript
            </h3>
            <div className="bg-canvas-soft border border-hairline rounded-lg p-4 font-mono text-xs whitespace-pre-wrap text-ink leading-relaxed max-h-64 overflow-y-auto">
              {log.transcript || <span className="italic text-ink-muted">No transcript available for this call.</span>}
            </div>
          </div>
          
          {log.callAnalysis && (
            <div>
              <h3 className="font-semibold text-ink mb-2 uppercase tracking-wider text-[11px] text-ink-muted">
                AI Classification Analysis
              </h3>
              <pre className="bg-ink text-gray-100 p-4 rounded-lg font-mono text-[11px] overflow-x-auto">
                {JSON.stringify(log.callAnalysis, null, 2)}
              </pre>
            </div>
          )}
        </div>
        
        <div className="px-6 py-3.5 border-t border-hairline bg-canvas-soft/40 rounded-b-xl flex justify-end">
          <button onClick={onClose} className="btn btn-secondary text-xs py-1.5 px-4">
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
