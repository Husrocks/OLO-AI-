import { Link } from 'react-router-dom'
import { Users, ExternalLink } from 'lucide-react'
import { useDialerStore } from '@/store/dialerStore'

const STATUS_CONFIG: Record<string, { label: string; dot: string; text: string; bg: string; border: string }> = {
  READY:   { label: 'Ready',   dot: 'bg-accent',      text: 'text-blue-700',  bg: 'bg-blue-50',   border: 'border-blue-200' },
  ON_CALL: { label: 'In Call', dot: 'bg-emerald-500', text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200' },
  OFFLINE: { label: 'Offline', dot: 'bg-gray-400',    text: 'text-gray-600',  bg: 'bg-gray-50',   border: 'border-gray-200' },
}

export function AgentTable() {
  const { agents } = useDialerStore()

  if (agents.length === 0) {
    return (
      <div className="card p-8 text-center">
        <div className="w-10 h-10 rounded-full bg-canvas-soft flex items-center justify-center mx-auto mb-2 text-ink-muted border border-hairline">
          <Users className="w-5 h-5" />
        </div>
        <p className="text-sm font-semibold text-ink">No agents registered</p>
        <p className="text-xs text-ink-muted mt-0.5">Sync extensions from RingCentral to assign calls</p>
        <Link to="/settings" className="btn btn-secondary text-xs mt-3.5 inline-flex items-center gap-1">
          <span>Manage Agents</span>
          <ExternalLink className="w-3 h-3" />
        </Link>
      </div>
    )
  }

  return (
    <div className="card overflow-hidden">
      <div className="px-5 py-3.5 border-b border-hairline flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-ink">Active Agents</h3>
          <span className="text-xs font-medium text-ink-muted bg-canvas-soft px-2 py-0.5 rounded-full border border-hairline">
            {agents.length}
          </span>
        </div>
        <Link to="/settings" className="text-xs text-accent hover:underline font-medium">
          Manage
        </Link>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="bg-canvas-soft/60 border-b border-hairline text-ink-muted text-xs font-semibold uppercase tracking-wider">
              <th className="px-5 py-2.5">Agent</th>
              <th className="px-4 py-2.5 text-right hidden sm:table-cell">Calls Dialed</th>
              <th className="px-4 py-2.5 text-right hidden sm:table-cell">Connected</th>
              <th className="px-5 py-2.5 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {agents.map((agent) => {
              const cfg = STATUS_CONFIG[agent.status] ?? STATUS_CONFIG.OFFLINE
              const isOnCall = agent.status === 'ON_CALL'
              return (
                <tr
                  key={agent.id}
                  className={`transition-colors hover:bg-canvas-soft/50 ${isOnCall ? 'bg-emerald-50/40' : ''}`}
                >
                  <td className="px-5 py-3 font-medium text-ink">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-canvas-muted flex items-center justify-center text-xs font-bold text-ink-muted border border-hairline">
                        {agent.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <span className="font-semibold text-ink">{agent.name}</span>
                        {agent.extension && (
                          <span className="text-xs text-ink-muted font-mono ml-1.5 opacity-80">
                            ext. {agent.extension}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-ink text-xs hidden sm:table-cell">
                    {agent.dialed.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-ink text-xs hidden sm:table-cell">
                    {agent.humans.toLocaleString()}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot} ${isOnCall ? 'animate-pulse-dot' : ''}`} />
                      {cfg.label}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
