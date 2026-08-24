import { NavLink, Link } from 'react-router-dom'
import {
  Activity,
  Bot,
  BookOpen,
  Calendar,
  Sliders,
  Settings,
  History,
} from 'lucide-react'
import { useDialerStore } from '@/store/dialerStore'
import { useCallbackStore } from '@/store/callbackStore'

interface NavbarProps {
  currentRole?: string
}

export function Navbar({ currentRole = 'MANAGER' }: NavbarProps) {
  const { status, mode } = useDialerStore()
  const { todayCallbacks } = useCallbackStore()

  const isRunning = status === 'running'
  const isPaused = status === 'paused'

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: Activity },
    { to: '/monitor', label: 'AI Monitor', icon: Bot },
    { to: '/calls', label: 'Call Logs', icon: History },
    { to: '/callbacks', label: 'Callbacks', icon: Calendar, badge: todayCallbacks.length || undefined },
    { to: '/knowledge', label: 'Knowledge Base', icon: BookOpen },
    { to: '/status-rules', label: 'Rules', icon: Sliders },
    { to: '/settings', label: 'Settings', icon: Settings },
  ]

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-xl border-b border-hairline transition-all shadow-subtle">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand & Logo */}
          <div className="flex items-center gap-4 sm:gap-6">
            <Link to="/dashboard" className="flex items-center gap-3 group">
              {/* OLO Acoustic ((o)) Logo Icon */}
              <div className="w-10 h-10 flex items-center justify-center group-hover:scale-105 transition-all">
                <img src="/logo.svg" alt="OLO Logo" className="w-full h-full object-contain" />
              </div>

              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-base tracking-tight text-slate-900 leading-none">
                    OLO
                  </span>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200">
                    AI DIALER
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 font-medium mt-0.5 leading-none">
                  {mode === 'AI_AGENT' ? 'AI Voice Agent Engine' : 'Screener Platform'}
                </span>
              </div>
            </Link>

            {/* Session Status Pill */}
            {(isRunning || isPaused) && (
              <div
                className={`hidden md:flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border shadow-sm transition-all ${
                  isRunning
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300/80'
                    : 'bg-amber-50 text-amber-700 border-amber-300/80'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isRunning ? 'bg-emerald-500 animate-pulse-dot shadow-[0_0_8px_rgba(16,185,129,0.8)]' : 'bg-amber-500'
                  }`}
                />
                <span>{isRunning ? 'Dialer Running' : 'Dialer Paused'}</span>
              </div>
            )}
          </div>

          {/* Navigation Links & Actions */}
          <div className="flex items-center gap-2">
            <nav className="flex items-center gap-1 overflow-x-auto py-1 scrollbar-none">
              {navItems.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-slate-900 text-white font-semibold shadow-sm'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                    {item.badge !== undefined && (
                      <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-blue-500 text-white">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                )
              })}
            </nav>
          </div>
        </div>
      </div>
    </header>
  )
}
