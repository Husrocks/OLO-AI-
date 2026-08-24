import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { BarChart3 } from 'lucide-react'
import { useDialerStore } from '@/store/dialerStore'
import { useEffect, useState } from 'react'
import api from '@/lib/api'
import type { DashboardSession } from '@/types'

export function CallsChart() {
  const { sessionStart } = useDialerStore()
  const [data, setData] = useState<{ hour: string; count: number }[]>([])

  useEffect(() => {
    let mounted = true
    const fetchSessionData = async () => {
      try {
        const res = await api.get<DashboardSession>('/api/dashboard/session')
        if (mounted && res.data?.hourlyBuckets) {
          setData(res.data.hourlyBuckets)
        }
      } catch {
        // Fallback silently
      }
    }
    fetchSessionData()
    const interval = setInterval(fetchSessionData, 60000)
    return () => {
      mounted = false
      clearInterval(interval)
    }
  }, [sessionStart])

  if (data.length === 0) {
    return (
      <div className="card p-6 h-64 flex flex-col items-center justify-center text-center">
        <BarChart3 className="w-8 h-8 text-ink-light opacity-50 mb-2" />
        <p className="text-xs font-semibold text-ink">Hourly Call Volume</p>
        <p className="text-[11px] text-ink-muted mt-0.5">Live analytics will chart here as calls are dialed</p>
      </div>
    )
  }

  return (
    <div className="card p-5 h-64 flex flex-col">
      <div className="flex items-center justify-between mb-4 border-b border-hairline pb-2.5">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-accent" />
          <h3 className="text-sm font-semibold text-ink">Hourly Call Volume</h3>
        </div>
        <span className="text-[11px] font-medium text-ink-muted bg-canvas-soft px-2 py-0.5 rounded-full border border-hairline">
          Today
        </span>
      </div>
      <div className="flex-1 min-h-0 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorCalls" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-accent)" stopOpacity={0.2} />
                <stop offset="95%" stopColor="var(--color-accent)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="hour"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }}
              dy={8}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }}
            />
            <Tooltip
              contentStyle={{
                borderRadius: '8px',
                border: '1px solid var(--color-hairline)',
                boxShadow: 'var(--shadow-card)',
                fontSize: '12px',
                backgroundColor: '#ffffff'
              }}
              itemStyle={{ color: 'var(--color-accent)', fontWeight: 600 }}
              labelStyle={{ color: 'var(--color-ink-muted)', marginBottom: '4px' }}
            />
            <Area
              type="monotone"
              dataKey="count"
              name="Calls"
              stroke="var(--color-accent)"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorCalls)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
