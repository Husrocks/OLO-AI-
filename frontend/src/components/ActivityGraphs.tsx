import { useEffect, useState } from 'react'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts'
import { PhoneCall, Clock, TrendingUp } from 'lucide-react'
import api from '@/lib/api'
import type { ActivityDay, ActivityResponse } from '@/types'

// ── Helpers ────────────────────────────────────────────────────────────────

function shortDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  })
}

function sparseLabel(value: string, index: number, total: number): string {
  const step = total <= 14 ? 1 : total <= 21 ? 2 : 3
  return index % step === 0 ? value : ''
}

function formatDuration(seconds: number): string {
  if (seconds <= 0) return '0s'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

function toMinutes(seconds: number): number {
  return Math.round((seconds / 60) * 10) / 10
}

// ── Tooltips ───────────────────────────────────────────────────────────────

interface CallsTooltipProps {
  active?: boolean
  payload?: Array<{ value: number }>
  label?: string
}
function CallsTooltip({ active, payload, label }: CallsTooltipProps) {
  if (!active || !payload?.length) return null
  const n = payload[0].value
  return (
    <div className="bg-white border border-hairline rounded-lg shadow-card px-3 py-2 text-xs">
      <p className="font-semibold text-ink mb-1">{label}</p>
      <p className="text-accent font-bold">{n} call{n !== 1 ? 's' : ''}</p>
    </div>
  )
}

interface TimeTooltipProps {
  active?: boolean
  payload?: Array<{ value: number; payload: { totalSeconds: number } }>
  label?: string
}
function TimeTooltip({ active, payload, label }: TimeTooltipProps) {
  if (!active || !payload?.length) return null
  const rawSec = payload[0].payload.totalSeconds
  const mins = payload[0].value
  return (
    <div className="bg-white border border-hairline rounded-lg shadow-card px-3 py-2 text-xs">
      <p className="font-semibold text-ink mb-1">{label}</p>
      <p className="text-indigo-600 font-bold">{formatDuration(rawSec)}</p>
      <p className="text-ink-muted mt-0.5">{mins} min</p>
    </div>
  )
}

// ── Empty/Error placeholder ────────────────────────────────────────────────

function GraphPlaceholder({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: React.FC<{ className?: string }>
  title: string
  subtitle: string
}) {
  return (
    <div className="h-48 flex flex-col items-center justify-center text-center gap-2 select-none">
      <Icon className="w-8 h-8 text-ink-light opacity-40" />
      <p className="text-xs font-semibold text-ink">{title}</p>
      <p className="text-[11px] text-ink-muted max-w-[200px]">{subtitle}</p>
    </div>
  )
}

// ── ActivityGraphs ─────────────────────────────────────────────────────────

export function ActivityGraphs() {
  const [data, setData] = useState<ActivityDay[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    let mounted = true

    const load = async () => {
      try {
        const res = await api.get<ActivityResponse>('/api/dashboard/activity')
        if (mounted) {
          setData(res.data.activity ?? [])
          setError(false)
        }
      } catch {
        if (mounted) setError(true)
      } finally {
        if (mounted) setLoading(false)
      }
    }

    load()
    const id = setInterval(load, 5 * 60 * 1000) // refresh every 5 min
    return () => {
      mounted = false
      clearInterval(id)
    }
  }, [])

  const chartData = data.map((d) => ({
    ...d,
    label: shortDate(d.date),
    minutes: toMinutes(d.totalSeconds),
  }))

  const totalCalls   = data.reduce((s, d) => s + d.callCount,    0)
  const totalSeconds = data.reduce((s, d) => s + d.totalSeconds, 0)
  const hasCallData  = totalCalls > 0
  const hasTimeData  = totalSeconds > 0
  const n            = chartData.length
  const wrapClass    = loading ? 'opacity-50 animate-pulse pointer-events-none' : ''

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

      {/* ── Chart 1: Calls Per Day ─────────────────────────────────────── */}
      <div className={`card p-5 flex flex-col ${wrapClass}`}>
        <div className="flex items-start justify-between mb-4 pb-3 border-b border-hairline">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-accent/10 flex items-center justify-center flex-shrink-0">
              <PhoneCall className="w-4 h-4 text-accent" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-ink leading-tight">Calls Per Day</h3>
              <p className="text-[11px] text-ink-muted">Last 30 days · live call logs</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xl font-bold text-ink tabular-nums leading-tight">
              {totalCalls.toLocaleString()}
            </p>
            <p className="text-[11px] text-ink-muted flex items-center gap-1 justify-end mt-0.5">
              <TrendingUp className="w-3 h-3" />
              Total calls
            </p>
          </div>
        </div>

        {error ? (
          <GraphPlaceholder
            icon={PhoneCall}
            title="Unable to load call data"
            subtitle="Check backend connection and try refreshing"
          />
        ) : !hasCallData ? (
          <GraphPlaceholder
            icon={PhoneCall}
            title="No call activity yet"
            subtitle="Data will appear as calls are placed"
          />
        ) : (
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 6, right: 4, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradCalls" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="var(--color-accent)" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="var(--color-accent)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--color-hairline)"
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: 'var(--color-ink-muted)' }}
                  dy={6}
                  tickFormatter={(_v, i) => sparseLabel(_v, i, n)}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: 'var(--color-ink-muted)' }}
                  allowDecimals={false}
                />
                <Tooltip content={<CallsTooltip />} />
                <Area
                  type="monotone"
                  dataKey="callCount"
                  stroke="var(--color-accent)"
                  strokeWidth={2}
                  fill="url(#gradCalls)"
                  dot={false}
                  activeDot={{ r: 4, fill: 'var(--color-accent)', strokeWidth: 0 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* ── Chart 2: Total Call Time Per Day ───────────────────────────── */}
      <div className={`card p-5 flex flex-col ${wrapClass}`}>
        <div className="flex items-start justify-between mb-4 pb-3 border-b border-hairline">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center flex-shrink-0">
              <Clock className="w-4 h-4 text-indigo-600" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-ink leading-tight">Call Time Per Day</h3>
              <p className="text-[11px] text-ink-muted">Last 30 days · live call logs</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xl font-bold text-ink tabular-nums leading-tight">
              {formatDuration(totalSeconds)}
            </p>
            <p className="text-[11px] text-ink-muted flex items-center gap-1 justify-end mt-0.5">
              <TrendingUp className="w-3 h-3" />
              Cumulative time
            </p>
          </div>
        </div>

        {error ? (
          <GraphPlaceholder
            icon={Clock}
            title="Unable to load time data"
            subtitle="Check backend connection and try refreshing"
          />
        ) : !hasTimeData ? (
          <GraphPlaceholder
            icon={Clock}
            title="No call durations logged"
            subtitle="Time data will appear once calls complete"
          />
        ) : (
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 6, right: 4, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradTime" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#6366f1" stopOpacity={0.9} />
                    <stop offset="95%" stopColor="#818cf8" stopOpacity={0.65} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--color-hairline)"
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: 'var(--color-ink-muted)' }}
                  dy={6}
                  tickFormatter={(_v, i) => sparseLabel(_v, i, n)}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: 'var(--color-ink-muted)' }}
                  unit="m"
                  allowDecimals={false}
                />
                <Tooltip content={<TimeTooltip />} />
                <Bar
                  dataKey="minutes"
                  fill="url(#gradTime)"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

    </div>
  )
}
