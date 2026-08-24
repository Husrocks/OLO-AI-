import { useEffect, useState } from 'react'
import { X, Sparkles, Volume2, ShieldCheck, ArrowRight } from 'lucide-react'

interface WaterDropletLoaderProps {
  isOpen: boolean
  onClose: () => void
  autoDismissMs?: number
}

export function WaterDropletLoader({
  isOpen,
  onClose,
  autoDismissMs = 3200,
}: WaterDropletLoaderProps) {
  const [progress, setProgress] = useState(0)
  const [statusIndex, setStatusIndex] = useState(0)

  const statusMessages = [
    'Forming Liquid Voice Connection...',
    'Synthesizing Neural Speech Pipeline...',
    'Calibrating Telephony Stream Buffers...',
    'OLO AI Screener Engine Online',
  ]

  useEffect(() => {
    if (!isOpen) {
      setProgress(0)
      setStatusIndex(0)
      return
    }

    // Smooth simulated load curve
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval)
          return 100
        }
        const next = prev + Math.floor(Math.random() * 12) + 6
        return Math.min(next, 100)
      })
    }, 180)

    return () => clearInterval(interval)
  }, [isOpen])

  useEffect(() => {
    if (progress > 25 && statusIndex === 0) setStatusIndex(1)
    if (progress > 60 && statusIndex === 1) setStatusIndex(2)
    if (progress >= 98 && statusIndex === 2) setStatusIndex(3)
  }, [progress, statusIndex])

  useEffect(() => {
    if (!isOpen || autoDismissMs <= 0) return
    const timer = setTimeout(() => {
      onClose()
    }, autoDismissMs)
    return () => clearTimeout(timer)
  }, [isOpen, autoDismissMs, onClose])

  if (!isOpen) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 bg-slate-950/90 backdrop-blur-2xl animate-curtain-down text-white overflow-hidden"
    >
      {/* Top Drawer Controls */}
      <div className="absolute top-6 right-6 flex items-center gap-3">
        <button
          onClick={onClose}
          className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white border border-white/10 transition-all text-xs flex items-center gap-1.5"
          title="Dismiss splash screen"
        >
          <X className="w-4 h-4" />
          <span className="hidden sm:inline font-medium">Skip Animation</span>
        </button>
      </div>

      {/* Decorative Ambient Radial Glows */}
      <div className="absolute w-96 h-96 rounded-full bg-blue-600/20 blur-[100px] pointer-events-none -top-20" />
      <div className="absolute w-96 h-96 rounded-full bg-cyan-500/15 blur-[120px] pointer-events-none -bottom-20" />

      {/* Main Animated Water Droplet Stage */}
      <div className="relative flex flex-col items-center justify-center max-w-md w-full text-center space-y-8 z-10">
        
        {/* Animated Droplet + Concentric Acoustic Ripples */}
        <div className="relative flex items-center justify-center w-48 h-48">
          
          {/* Expanding Concentric Water Ripples */}
          <div
            className="absolute rounded-full border border-blue-400/40 animate-ripple"
            style={{ width: 140, height: 140, animationDelay: '0s' }}
          />
          <div
            className="absolute rounded-full border border-cyan-400/30 animate-ripple"
            style={{ width: 140, height: 140, animationDelay: '0.6s' }}
          />
          <div
            className="absolute rounded-full border border-indigo-400/25 animate-ripple"
            style={{ width: 140, height: 140, animationDelay: '1.2s' }}
          />

          {/* Morphing Water Droplet SVG */}
          <div className="relative z-10 animate-droplet-fall animate-droplet-glow">
            <svg
              width="110"
              height="130"
              viewBox="0 0 110 130"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="drop-shadow-2xl"
            >
              <defs>
                {/* Liquid Body Gradient */}
                <linearGradient id="dropletGrad" x1="55" y1="4" x2="55" y2="126" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="45%" stopColor="#2563eb" />
                  <stop offset="100%" stopColor="#1e3a8a" />
                </linearGradient>

                {/* Fluid Surface Specular Highlight */}
                <linearGradient id="dropletHighlight" x1="45" y1="15" x2="65" y2="80" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.8" />
                  <stop offset="50%" stopColor="#ffffff" stopOpacity="0.15" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </linearGradient>

                {/* Inner Core Glow */}
                <radialGradient id="coreGlow" cx="55" cy="85" r="30" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
                  <stop offset="60%" stopColor="#60a5fa" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#2563eb" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Water Droplet Body Shape */}
              <path
                d="M55 6 C55 6 98 62 98 88 C98 110.091 78.748 126 55 126 C31.252 126 12 110.091 12 88 C12 62 55 6 55 6 Z"
                fill="url(#dropletGrad)"
                stroke="#60a5fa"
                strokeWidth="1.5"
              />

              {/* Surface Reflection Gloss */}
              <path
                d="M55 14 C55 14 84 62 84 84 C84 94 77 104 65 108 C68 98 68 84 55 58 C46 76 43 92 46 102 C35 98 26 90 26 84 C26 62 55 14 55 14 Z"
                fill="url(#dropletHighlight)"
              />

              {/* Central Glowing Orb Core */}
              <circle cx="55" cy="88" r="22" fill="url(#coreGlow)" />

              {/* ── (( o )) Emblem integrated directly inside the droplet ── */}
              
              {/* Left Outer Wave (( */}
              <path
                d="M36 76 C31 82 31 94 36 100"
                stroke="#ffffff"
                strokeWidth="2.8"
                strokeLinecap="round"
                className="animate-olo-wave-l"
              />
              <path
                d="M42 81 C39 85 39 91 42 95"
                stroke="#93c5fd"
                strokeWidth="2.2"
                strokeLinecap="round"
                className="animate-olo-wave-l"
              />

              {/* Center Core Node 'o' */}
              <circle
                cx="55"
                cy="88"
                r="6.5"
                fill="#ffffff"
                stroke="#38bdf8"
                strokeWidth="2"
                className="animate-pulse"
              />

              {/* Right Outer Wave )) */}
              <path
                d="M68 81 C71 85 71 91 68 95"
                stroke="#93c5fd"
                strokeWidth="2.2"
                strokeLinecap="round"
                className="animate-olo-wave-r"
              />
              <path
                d="M74 76 C79 82 79 94 74 100"
                stroke="#ffffff"
                strokeWidth="2.8"
                strokeLinecap="round"
                className="animate-olo-wave-r"
              />
            </svg>
          </div>
        </div>

        {/* Brand Title & Typography */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-400/30 text-blue-300 text-xs font-semibold tracking-wider uppercase">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span>AI Voice & Screener Architecture</span>
          </div>
          
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white flex items-center justify-center gap-2">
            <span>OLO</span>
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500">
              AI DIALER
            </span>
          </h1>

          <p className="text-xs sm:text-sm text-slate-400 max-w-xs mx-auto font-medium">
            Ultra-low latency human detection & conversational intelligence
          </p>
        </div>

        {/* Progress Bar & Status Feed */}
        <div className="w-full space-y-3 bg-white/5 p-4 rounded-2xl border border-white/10 backdrop-blur-md">
          <div className="flex items-center justify-between text-xs font-medium text-slate-300">
            <span className="flex items-center gap-1.5 text-cyan-300">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
              {statusMessages[statusIndex]}
            </span>
            <span className="font-mono font-bold text-white">{progress}%</span>
          </div>

          {/* Fluid Cyan/Blue Gradient Bar */}
          <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden p-0.5 border border-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-500 via-cyan-400 to-sky-300 transition-all duration-300 shadow-[0_0_12px_rgba(56,189,248,0.6)]"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Enter Platform Button */}
        <button
          onClick={onClose}
          className="btn px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-semibold text-sm shadow-lg shadow-blue-500/25 flex items-center gap-2 transition-all hover:scale-105"
        >
          <span>Enter Dashboard</span>
          <ArrowRight className="w-4 h-4" />
        </button>

      </div>
    </div>
  )
}
