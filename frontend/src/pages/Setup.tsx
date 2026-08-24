import { useEffect, useState } from 'react'
import { RefreshCw, Users, Check, Phone } from 'lucide-react'
import { Navbar } from '@/components/Navbar'
import { ToastContainer } from '@/components/ToastContainer'
import { useToastStore } from '@/store/toastStore'
import api from '@/lib/api'

export function Setup() {
  const [loading, setLoading] = useState(false)
  const [agents, setAgents] = useState<{name: string, extension: string}[]>([])
  const { addToast } = useToastStore()

  useEffect(() => {
    document.title = 'Telephony Setup — OLO Call Center'
    let mounted = true
    const fetchAgents = async () => {
      try {
        const res = await api.get('/api/agents')
        if (mounted && res.data) setAgents(res.data)
      } catch {
        // Handle silently
      }
    }
    fetchAgents()
    return () => { mounted = false }
  }, [])

  const syncAgents = async () => {
    setLoading(true)
    try {
      const res = await api.post('/api/agents/sync')
      if (res.data?.agents) {
        setAgents(res.data.agents)
        addToast(`Synced ${res.data.agents.length} agent extensions from RingCentral`, 'success')
      }
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Sync failed', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-canvas-soft flex flex-col pb-12">
      <Navbar />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 w-full mt-6 space-y-6 flex-1">
        <div>
          <h1 className="text-xl font-bold text-ink tracking-tight flex items-center gap-2">
            <Phone className="w-5 h-5 text-accent" />
            <span>Telephony & Agent Integration</span>
          </h1>
          <p className="text-xs text-ink-muted mt-0.5">
            Configure RingCentral extension sync and agent softphone routing
          </p>
        </div>

        <div className="card p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-hairline pb-4">
            <div>
              <h2 className="text-sm font-semibold text-ink">RingCentral Agent Extensions</h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Import user extensions so human callers can be transferred directly to available agents.
              </p>
            </div>
            <button 
              className="btn btn-primary text-xs py-2 px-3.5 flex items-center gap-2 self-start sm:self-auto"
              onClick={syncAgents}
              disabled={loading}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Syncing Extensions…' : 'Sync RingCentral'}</span>
            </button>
          </div>

          <div className="border border-hairline rounded-lg overflow-hidden bg-white">
            {agents.length === 0 ? (
              <div className="p-12 text-center text-xs text-ink-muted space-y-2">
                <Users className="w-8 h-8 mx-auto text-ink-light opacity-50" />
                <p>No RingCentral agents loaded yet. Click <strong>Sync RingCentral</strong> above.</p>
              </div>
            ) : (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-canvas-soft/60 border-b border-hairline text-ink-muted font-semibold uppercase tracking-wider">
                    <th className="px-5 py-2.5">Agent Name</th>
                    <th className="px-5 py-2.5 text-right">Phone Extension</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {agents.map((agent, i) => (
                    <tr key={i} className="hover:bg-canvas-soft/50 transition-colors">
                      <td className="px-5 py-3 font-medium text-ink flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-canvas-muted flex items-center justify-center font-bold text-ink-muted text-[11px] border border-hairline">
                          {agent.name.slice(0, 2).toUpperCase()}
                        </div>
                        <span>{agent.name}</span>
                      </td>
                      <td className="px-5 py-3 font-mono text-ink text-right font-medium">
                        {agent.extension}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </main>

      <ToastContainer />
    </div>
  )
}
