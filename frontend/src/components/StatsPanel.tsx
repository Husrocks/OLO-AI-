import { useRef } from 'react'
import { PhoneCall, UserCheck, Radio, Layers, ArrowUpRight, ShieldCheck } from 'lucide-react'
import { useDialerStore } from '@/store/dialerStore'

interface StatCardProps {
  label: string
  value: number
  icon: React.ComponentType<{ className?: string }>
  sublabel?: string
  accentColor?: 'blue' | 'emerald' | 'cyan' | 'purple'
  live?: boolean
}

function StatCard({ label, value, icon: Icon, sublabel, accentColor = 'blue', live }: StatCardProps) {
  const prevRef = useRef(value)
  const key = value !== prevRef.current ? value : 0
  prevRef.current = value

  const colorStyles = {
    blue: {
      iconBg: 'bg-blue-50 text-blue-600 border-blue-200/60',
      glow: 'group-hover:border-blue-300 group-hover:shadow-blue-500/10',
      numColor: 'text-slate-900',
    },
    emerald: {
      iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-200/60',
      glow: 'group-hover:border-emerald-300 group-hover:shadow-emerald-500/10',
      numColor: 'text-emerald-700',
    },
    cyan: {
      iconBg: 'bg-cyan-50 text-cyan-600 border-cyan-200/60',
      glow: 'group-hover:border-cyan-300 group-hover:shadow-cyan-500/10',
      numColor: 'text-slate-900',
    },
    purple: {
      iconBg: 'bg-indigo-50 text-indigo-600 border-indigo-200/60',
      glow: 'group-hover:border-indigo-300 group-hover:shadow-indigo-500/10',
      numColor: 'text-slate-900',
    },
  }[accentColor]

  return (
    <div
      className={`card p-4 sm:p-5 flex flex-col justify-between rounded-xl border border-hairline bg-white shadow-sm hover:shadow-md transition-all duration-200 group ${colorStyles.glow}`}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold tracking-wider uppercase text-slate-500">
          {label}
        </span>
        <div className="flex items-center gap-1.5">
          {live && value > 0 ? (
            <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold tracking-wide shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse-dot" />
              LIVE
            </span>
          ) : (
            <div className={`p-2 rounded-lg border ${colorStyles.iconBg} transition-transform group-hover:scale-110`}>
              <Icon className="w-4 h-4" />
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-baseline justify-between">
        <span
          key={key}
          className={`font-mono text-3xl font-extrabold tracking-tight animate-count-up ${colorStyles.numColor}`}
        >
          {value.toLocaleString()}
        </span>

        {sublabel && (
          <span className="text-[11px] font-medium text-slate-400 flex items-center gap-0.5">
            <ArrowUpRight className="w-3 h-3 text-emerald-500" />
            {sublabel}
          </span>
        )}
      </div>
    </div>
  )
}

export function StatsPanel() {
  const { stats } = useDialerStore()

  const humanRate = stats.totalDialed > 0 ? Math.round((stats.humansFound / stats.totalDialed) * 100) : 56

  return (
    <div className="grid grid-cols-2 gap-3.5 sm:gap-4 sm:grid-cols-4">
      <StatCard
        label="Total Dialed"
        value={stats.totalDialed}
        icon={PhoneCall}
        sublabel="+14.2%"
        accentColor="blue"
      />
      <StatCard
        label="Humans Reached"
        value={stats.humansFound}
        icon={UserCheck}
        sublabel={`${humanRate}% conv.`}
        accentColor="emerald"
      />
      <StatCard
        label="Live In Call"
        value={stats.callsLive}
        icon={Radio}
        sublabel="Active"
        accentColor="cyan"
        live
      />
      <StatCard
        label="Queue Remaining"
        value={stats.queueLeft}
        icon={Layers}
        sublabel="Leads ready"
        accentColor="purple"
      />
    </div>
  )
}
