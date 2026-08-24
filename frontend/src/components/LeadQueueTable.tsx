import { useState, useEffect } from 'react'
import { ListOrdered, Phone } from 'lucide-react'
import api from '@/lib/api'
import type { Lead } from '@/types'

export function LeadQueueTable() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    const fetchLeads = async () => {
      try {
        const res = await api.get('/api/leads/queue?limit=10')
        if (mounted && res.data) setLeads(res.data.data || res.data)
      } catch (err) {
        // silent fallback
      } finally {
        if (mounted) setLoading(false)
      }
    }
    fetchLeads()
    return () => { mounted = false }
  }, [])

  if (loading) {
    return (
      <div className="card p-5 space-y-3 animate-pulse">
        <div className="h-4 bg-canvas-muted rounded w-1/3"></div>
        <div className="space-y-2">
          {[1,2,3].map(i => <div key={i} className="h-8 bg-canvas-soft rounded"></div>)}
        </div>
      </div>
    )
  }

  return (
    <div className="card overflow-hidden">
      <div className="px-5 py-3.5 border-b border-hairline flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ListOrdered className="w-4 h-4 text-ink-muted" />
          <h3 className="text-sm font-semibold text-ink">Upcoming In Queue</h3>
        </div>
        <span className="text-[11px] font-medium text-ink-muted bg-canvas-soft px-2 py-0.5 rounded-full border border-hairline">
          Next 10
        </span>
      </div>
      {leads.length === 0 ? (
        <div className="p-8 text-center text-xs text-ink-muted">
          <Phone className="w-6 h-6 mx-auto mb-1.5 text-ink-light opacity-50" />
          <span>Queue is currently empty</span>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-canvas-soft/60 border-b border-hairline text-ink-muted font-semibold uppercase tracking-wider">
                <th className="px-5 py-2.5">Name</th>
                <th className="px-4 py-2.5">Phone</th>
                <th className="px-5 py-2.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {leads.map((lead) => (
                <tr key={lead.id} className="hover:bg-canvas-soft/50 transition-colors">
                  <td className="px-5 py-2.5 text-ink font-medium whitespace-nowrap">
                    {lead.name || <span className="text-ink-muted italic">Unknown</span>}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-ink text-[11px] whitespace-nowrap">{lead.phoneNumber}</td>
                  <td className="px-5 py-2.5 text-right">
                    <span className="badge badge-pending text-[10px] uppercase font-mono">{lead.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
