import type { DialerMode } from '@/types'
import { ShieldCheck, Bot, Sparkles } from 'lucide-react'

interface ModeSelectorProps {
  mode: DialerMode
  onChange: (mode: DialerMode) => void
  disabled?: boolean
}

export function ModeSelector({ mode, onChange, disabled }: ModeSelectorProps) {
  return (
    <div className="inline-flex items-center p-1 rounded-xl bg-slate-100/80 border border-slate-200 shadow-inner">
      <button
        id="mode-screener-btn"
        disabled={disabled}
        onClick={() => onChange('SCREENER')}
        className={`
          flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200
          ${mode === 'SCREENER'
            ? 'bg-white text-slate-900 shadow-sm border border-slate-200/80'
            : 'text-slate-500 hover:text-slate-800'
          }
          ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
        `}
      >
        <ShieldCheck className={`w-4 h-4 ${mode === 'SCREENER' ? 'text-blue-600' : 'text-slate-400'}`} />
        <span>Screener Mode</span>
        {mode === 'SCREENER' && (
          <span className="w-1.5 h-1.5 rounded-full bg-blue-600 ml-0.5 shadow-[0_0_6px_rgba(37,99,235,0.6)]" />
        )}
      </button>

      <button
        id="mode-ai-agent-btn"
        disabled={disabled}
        onClick={() => onChange('AI_AGENT')}
        className={`
          flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200
          ${mode === 'AI_AGENT'
            ? 'bg-white text-slate-900 shadow-sm border border-slate-200/80'
            : 'text-slate-500 hover:text-slate-800'
          }
          ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
        `}
      >
        <Bot className={`w-4 h-4 ${mode === 'AI_AGENT' ? 'text-indigo-600' : 'text-slate-400'}`} />
        <span>AI Agent Mode</span>
        {mode === 'AI_AGENT' && (
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 ml-0.5 shadow-[0_0_6px_rgba(99,102,241,0.6)]" />
        )}
      </button>
    </div>
  )
}
