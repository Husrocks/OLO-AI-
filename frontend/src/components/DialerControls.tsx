import { useState, useCallback } from 'react'
import { Play, Pause, Square, Loader2, SlidersHorizontal, Mic } from 'lucide-react'
import api from '@/lib/api'
import { useDialerStore } from '@/store/dialerStore'
import type { DialerStatus } from '@/types'

function useDebouncedCallback<T extends unknown[]>(
  fn: (...args: T) => void,
  delay: number,
) {
  const timerRef = { current: 0 as ReturnType<typeof setTimeout> }
  return useCallback(
    (...args: T) => {
      clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => fn(...args), delay)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fn, delay],
  )
}

interface Props {
  onError?: (msg: string) => void
}

export function DialerControls({ onError }: Props) {
  const { status, mode, callGap, setCallGap, onDialerStatusChange } =
    useDialerStore()
  const [confirming, setConfirming] = useState(false)
  const [loading, setLoading] = useState<DialerStatus | null>(null)

  const isRunning = status === 'running'
  const isPaused = status === 'paused'
  const isIdle = status === 'idle' || status === 'stopped'

  async function sendCommand(command: 'start' | 'pause' | 'stop') {
    setLoading(command as unknown as DialerStatus)
    try {
      await api.post(`/api/dialer/${command}`, command === 'start' ? { mode } : undefined)
      // Optimistic update — socket will confirm
      if (command === 'start') {
        onDialerStatusChange('running')
        if (mode === 'SCREENER') {
          // Open the agent standby terminal automatically in a new tab
          window.open('/agent/1', '_blank')
        }
      }
      if (command === 'pause') onDialerStatusChange('paused')
      if (command === 'stop') onDialerStatusChange('stopped')
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Command failed')
    } finally {
      setLoading(null)
      setConfirming(false)
    }
  }

  const handleGapChange = useDebouncedCallback(async (val: number) => {
    setCallGap(val)
    try {
      await api.patch('/api/dialer/config', { callGap: val })
    } catch {
      // silent — non-critical
    }
  }, 500)

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      {/* ── Transport Controls ── */}
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Start / Resume */}
        <button
          className={`btn px-4 py-2 text-sm font-semibold rounded-lg shadow-sm transition-all duration-200 ${
            isRunning
              ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
              : 'btn-droplet btn-droplet-blue hover:scale-[1.02] shadow-blue-500/25'
          }`}
          disabled={isRunning || !!loading}
          onClick={() => sendCommand('start')}
          id="dialer-start-btn"
        >
          {loading === ('running' as unknown as DialerStatus) ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Play className="w-4 h-4 fill-current" />
          )}
          <span>{isPaused ? 'Resume Calling' : 'Start Dialer'}</span>
        </button>

        {/* Talk to AI Agent (WebRTC Demo) */}
        <a
          href="https://dashboard.retellai.com/agents/agent_284e3f2ca3ab358169500482e6?test_panel=open&test_mode=audio"
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-droplet btn-droplet-indigo-outline group px-3.5 py-2 text-sm font-semibold rounded-lg shadow-sm flex items-center gap-2 hover:scale-[1.02]"
          id="dialer-talk-agent-btn"
        >
          <div className="w-2 h-2 rounded-full bg-indigo-600 animate-ping group-hover:bg-white" />
          <Mic className="w-4 h-4 text-indigo-600 group-hover:text-white transition-colors duration-300" />
          <span className="group-hover:text-white transition-colors duration-300">Talk to AI Agent</span>
        </a>

        {/* Pause */}
        <button
          className="btn px-3.5 py-2 text-sm font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shadow-sm transition-all disabled:opacity-40"
          disabled={!isRunning || !!loading}
          onClick={() => sendCommand('pause')}
          id="dialer-pause-btn"
        >
          {loading === ('paused' as unknown as DialerStatus) ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Pause className="w-4 h-4" />
          )}
          <span>Pause</span>
        </button>

        {/* Stop — with confirmation */}
        {!confirming ? (
          <button
            className="btn px-3.5 py-2 text-sm font-semibold rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 shadow-sm transition-all disabled:opacity-40"
            disabled={isIdle || !!loading}
            onClick={() => setConfirming(true)}
            id="dialer-stop-btn"
          >
            <Square className="w-4 h-4" />
            <span>Stop</span>
          </button>
        ) : (
          <div className="flex items-center gap-2 bg-rose-50 p-1 pl-3 rounded-lg border border-rose-200 animate-slide-up shadow-sm">
            <span className="text-xs font-semibold text-rose-900">Stop dialing queue?</span>
            <button
              className="btn text-xs py-1 px-3 bg-rose-600 text-white hover:bg-rose-700 font-semibold rounded-md shadow-sm"
              onClick={() => sendCommand('stop')}
              id="dialer-stop-confirm-btn"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Yes, Stop'}
            </button>
            <button
              className="btn text-xs py-1 px-2 text-slate-600 hover:bg-slate-200/60 rounded-md"
              onClick={() => setConfirming(false)}
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      {/* ── Call Gap Setting ── */}
      <div className="flex items-center gap-3 bg-slate-50 px-3.5 py-1.5 rounded-xl border border-slate-200 shadow-inner">
        <SlidersHorizontal className="w-4 h-4 text-slate-500" />
        <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">Interval</span>
        <input
          type="range"
          min={2}
          max={10}
          step={1}
          defaultValue={callGap}
          onChange={(e) => handleGapChange(Number(e.target.value))}
          className="w-20 accent-blue-600 cursor-pointer"
          disabled={!isRunning}
          title={`${callGap}s between calls`}
          id="dialer-gap-slider"
          aria-label={`Call gap: ${callGap} seconds`}
        />
        <span className="font-mono text-xs font-bold text-slate-900 bg-white px-2 py-0.5 rounded-md border border-slate-200 shadow-sm w-8 text-center">
          {callGap}s
        </span>
      </div>
    </div>
  )
}
