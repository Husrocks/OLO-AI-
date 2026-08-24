import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Radio, Lock, Mail, Loader2, ArrowRight } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import api from '@/lib/api'

export function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const login = useAuthStore((s) => s.login)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await api.post('/api/auth/login', { email, password })
      login(res.data.token, res.data.user)
      if (res.data.user.role === 'MANAGER') {
        navigate('/dashboard')
      } else {
        navigate(`/agent/${res.data.user.id}`)
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Invalid credentials — please check email and password')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-canvas-soft flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-ink flex items-center justify-center text-white mx-auto shadow-sm">
          <Radio className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-bold text-ink tracking-tight">OLO AI Call Center</h1>
        <p className="text-xs text-ink-muted">Sign in to access your agent terminal or manager console</p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="card p-6 sm:p-8 space-y-5 shadow-elevated">
          <form className="space-y-4 text-xs" onSubmit={handleSubmit}>
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg font-medium">
                {error}
              </div>
            )}
            
            <div>
              <label className="block font-semibold text-ink mb-1">Email Address</label>
              <div className="relative">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="manager@olo.ai"
                  className="input pl-8"
                />
                <Mail className="w-4 h-4 text-ink-light absolute left-2.5 top-2.5 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-ink mb-1">Password</label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input pl-8"
                />
                <Lock className="w-4 h-4 text-ink-light absolute left-2.5 top-2.5 pointer-events-none" />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary w-full py-2.5 text-xs font-semibold flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Signing in…</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
