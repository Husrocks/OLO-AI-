import { useState, useEffect } from 'react'
import { Settings as SettingsIcon, UserPlus, Bell, SlidersHorizontal, Users, Check, Save } from 'lucide-react'
import { Navbar } from '@/components/Navbar'
import { ToastContainer } from '@/components/ToastContainer'
import { useToastStore } from '@/store/toastStore'
import { useAuthStore } from '@/store/authStore'
import { useDialerStore } from '@/store/dialerStore'
import api from '@/lib/api'

interface Agent {
  id: number
  name: string
  email: string
  extension: string
  role: 'AGENT' | 'MANAGER'
  isActive: boolean
}

interface PlatformSettings {
  defaultCallGapSeconds: number
  defaultTimeoutSeconds: number
  defaultOutgoingNumber: string | null
}

export function Settings() {
  const [agents, setAgents] = useState<Agent[]>([])
  const [settings, setSettings] = useState<PlatformSettings>({ defaultCallGapSeconds: 3, defaultTimeoutSeconds: 20, defaultOutgoingNumber: null })
  const [loading, setLoading] = useState(true)
  const [savingSettings, setSavingSettings] = useState(false)
  const [notifyBeep, setNotifyBeep] = useState(true)
  const [notifyBrowser, setNotifyBrowser] = useState(true)
  const { addToast } = useToastStore()
  const { isDemoMode, setIsDemoMode } = useDialerStore()

  const user = useAuthStore((s) => s.user) || { id: 1, role: 'MANAGER' }

  // New Agent Form
  const [newAgent, setNewAgent] = useState({ name: '', email: '', password: '', extension: '', role: 'AGENT' as 'AGENT'|'MANAGER' })

  useEffect(() => {
    document.title = 'Settings — OLO Platform'
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const [agentsRes, settingsRes, meRes] = await Promise.all([
        api.get<Agent[]>('/api/agents').catch(() => ({ data: [] })),
        api.get<PlatformSettings>('/api/settings').catch(() => ({ data: { defaultCallGapSeconds: 3, defaultTimeoutSeconds: 20, defaultOutgoingNumber: null } })),
        api.get('/api/auth/me').catch(() => ({ data: { notifyBeep: true, notifyBrowser: true } }))
      ])
      if (agentsRes.data) setAgents(agentsRes.data)
      if (settingsRes.data) setSettings(settingsRes.data)
      if (meRes.data) {
        setNotifyBeep(meRes.data.notifyBeep ?? true)
        setNotifyBrowser(meRes.data.notifyBrowser ?? true)
      }
    } catch (err) {
      console.error('Failed to fetch settings data', err)
    } finally {
      setLoading(false)
    }
  }

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingSettings(true)
    try {
      await api.put('/api/settings', settings)
      addToast('Platform defaults updated successfully', 'success')
    } catch (err) {
      addToast('Failed to save platform settings', 'error')
    } finally {
      setSavingSettings(false)
    }
  }

  const handleCreateAgent = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/api/agents', newAgent)
      setNewAgent({ name: '', email: '', password: '', extension: '', role: 'AGENT' })
      addToast('Agent invited successfully', 'success')
      fetchData()
    } catch (err: any) {
      addToast(err.response?.data?.error || 'Failed to create agent', 'error')
    }
  }

  const handleUpdateAgent = async (id: number, data: Partial<Agent>) => {
    try {
      await api.patch(`/api/agents/${id}`, data)
      addToast('Agent profile updated', 'success')
      fetchData()
    } catch (err) {
      addToast('Failed to update agent', 'error')
    }
  }

  const handleSaveNotifications = async () => {
    try {
      await api.patch(`/api/agents/${user?.id || 1}`, { notifyBeep, notifyBrowser })
      addToast('Notification preferences saved', 'success')
    } catch (err) {
      addToast('Failed to save notifications', 'error')
    }
  }

  const handleToggleDemoMode = async (demo: boolean) => {
    try {
      await api.patch('/api/dialer/config', { isDemoMode: demo })
      setIsDemoMode(demo)
      addToast(`Switched to ${demo ? 'Demo' : 'Production'} Mode`, 'success')
    } catch (err) {
      addToast('Failed to update telephony mode', 'error')
    }
  }

  return (
    <div className="min-h-screen bg-canvas-soft flex flex-col pb-12">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 w-full mt-6 space-y-6 flex-1">
        <div>
          <h1 className="text-xl font-bold text-ink tracking-tight flex items-center gap-2">
            <SettingsIcon className="w-5 h-5 text-ink-muted" />
            <span>Platform Settings & Administration</span>
          </h1>
          <p className="text-xs text-ink-muted mt-0.5">
            Manage telephony defaults, user access controls, and notification triggers
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          
          {/* Left Col: Platform Defaults & Preferences */}
          <div className="space-y-6">
            <div className="card p-5 space-y-4">
              <div className="flex items-center gap-2 border-b border-hairline pb-3">
                <SlidersHorizontal className="w-4 h-4 text-accent" />
                <h2 className="text-sm font-semibold text-ink">Dialer Defaults</h2>
              </div>
              <form onSubmit={handleSaveSettings} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-semibold text-ink mb-1">Interval Gap (seconds)</label>
                  <input 
                    type="number" 
                    value={settings.defaultCallGapSeconds}
                    onChange={(e) => setSettings({...settings, defaultCallGapSeconds: parseInt(e.target.value) || 3})}
                    className="input w-full font-mono text-xs" 
                    min={1}
                    max={30}
                  />
                  <p className="text-[11px] text-ink-muted mt-0.5">Cooldown between dialed calls</p>
                </div>
                <div>
                  <label className="block font-semibold text-ink mb-1">Ring Timeout (seconds)</label>
                  <input 
                    type="number" 
                    value={settings.defaultTimeoutSeconds}
                    onChange={(e) => setSettings({...settings, defaultTimeoutSeconds: parseInt(e.target.value) || 20})}
                    className="input w-full font-mono text-xs" 
                    min={5}
                    max={60}
                  />
                  <p className="text-[11px] text-ink-muted mt-0.5">Cancel call if unanswered</p>
                </div>
                <div>
                  <label className="block font-semibold text-ink mb-1">Outbound Caller ID (E.164)</label>
                  <input 
                    type="text" 
                    value={settings.defaultOutgoingNumber || ''}
                    onChange={(e) => setSettings({...settings, defaultOutgoingNumber: e.target.value})}
                    placeholder="+1 (555) 000-0000"
                    className="input w-full font-mono text-xs" 
                  />
                  <p className="text-[11px] text-ink-muted mt-0.5">Twilio / Telnyx registered number</p>
                </div>
                <button type="submit" disabled={savingSettings} className="btn btn-primary w-full text-xs py-2 flex items-center justify-center gap-1.5 mt-2">
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingSettings ? 'Saving Defaults…' : 'Save Defaults'}</span>
                </button>
              </form>
            </div>

            <div className="card p-5 space-y-4">
              <div className="flex items-center gap-2 border-b border-hairline pb-3">
                <SlidersHorizontal className="w-4 h-4 text-accent" />
                <h2 className="text-sm font-semibold text-ink">Telephony Environment</h2>
              </div>
              <div className="space-y-3 text-xs">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={!isDemoMode}
                    onChange={(e) => handleToggleDemoMode(!e.target.checked)}
                    className="mt-0.5 rounded border-hairline-dark text-accent focus:ring-accent"
                  />
                  <div>
                    <span className="font-semibold text-ink block">Enable Production Mode (RingCentral RingOut)</span>
                    <span className="text-[11px] text-ink-muted">When enabled, outbound calls are placed via RingCentral API instead of local mocked interception. Ensure RC credentials are set in the backend environment.</span>
                  </div>
                </label>
              </div>
            </div>

            <div className="card p-5 space-y-4">
              <div className="flex items-center gap-2 border-b border-hairline pb-3">
                <Bell className="w-4 h-4 text-accent" />
                <h2 className="text-sm font-semibold text-ink">Alert Preferences</h2>
              </div>
              <div className="space-y-3 text-xs">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={notifyBeep}
                    onChange={(e) => setNotifyBeep(e.target.checked)}
                    className="mt-0.5 rounded border-hairline-dark text-accent focus:ring-accent"
                  />
                  <div>
                    <span className="font-semibold text-ink block">Audio Beep Notification</span>
                    <span className="text-[11px] text-ink-muted">Play alert chime on live human detection</span>
                  </div>
                </label>
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={notifyBrowser}
                    onChange={(e) => setNotifyBrowser(e.target.checked)}
                    className="mt-0.5 rounded border-hairline-dark text-accent focus:ring-accent"
                  />
                  <div>
                    <span className="font-semibold text-ink block">Browser Desktop Alerts</span>
                    <span className="text-[11px] text-ink-muted">Show native system notifications when tab is blurred</span>
                  </div>
                </label>
                <button onClick={handleSaveNotifications} className="btn btn-secondary w-full text-xs py-2 mt-2">
                  Save Preferences
                </button>
              </div>
            </div>
          </div>

          {/* Right Col: Agent Management */}
          <div className="lg:col-span-2 space-y-6">
            <div className="card p-5 space-y-4">
              <div className="flex items-center gap-2 border-b border-hairline pb-3">
                <UserPlus className="w-4 h-4 text-accent" />
                <h2 className="text-sm font-semibold text-ink">Add New Team Member</h2>
              </div>
              <form onSubmit={handleCreateAgent} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-ink mb-1">Full Name</label>
                  <input type="text" required value={newAgent.name} onChange={e => setNewAgent({...newAgent, name: e.target.value})} className="input w-full" placeholder="Jane Doe" />
                </div>
                <div>
                  <label className="block font-semibold text-ink mb-1">Work Email</label>
                  <input type="email" required value={newAgent.email} onChange={e => setNewAgent({...newAgent, email: e.target.value})} className="input w-full" placeholder="jane@company.com" />
                </div>
                <div>
                  <label className="block font-semibold text-ink mb-1">Initial Password</label>
                  <input type="password" required minLength={8} value={newAgent.password} onChange={e => setNewAgent({...newAgent, password: e.target.value})} className="input w-full" placeholder="••••••••" />
                </div>
                <div>
                  <label className="block font-semibold text-ink mb-1">Extension Number</label>
                  <input type="text" required value={newAgent.extension} onChange={e => setNewAgent({...newAgent, extension: e.target.value})} className="input w-full font-mono" placeholder="102" />
                </div>
                <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-end gap-3 pt-1">
                  <div className="flex-1">
                    <label className="block font-semibold text-ink mb-1">Role Permissions</label>
                    <select value={newAgent.role} onChange={e => setNewAgent({...newAgent, role: e.target.value as 'AGENT'|'MANAGER'})} className="input w-full">
                      <option value="AGENT">Agent (Call Taking Screen Only)</option>
                      <option value="MANAGER">Manager (Full Platform Admin)</option>
                    </select>
                  </div>
                  <button type="submit" className="btn btn-primary text-xs py-2 px-4 whitespace-nowrap">
                    Add Team Member
                  </button>
                </div>
              </form>
            </div>

            <div className="card overflow-hidden">
              <div className="px-5 py-3.5 border-b border-hairline flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-ink-muted" />
                  <h3 className="text-sm font-semibold text-ink">User Directory</h3>
                </div>
                <span className="text-xs text-ink-muted font-medium bg-canvas-soft px-2 py-0.5 rounded-full border border-hairline">
                  {agents.length} Users
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-canvas-soft/60 border-b border-hairline text-ink-muted font-semibold uppercase tracking-wider">
                      <th className="py-2.5 px-4">User</th>
                      <th className="py-2.5 px-4">Role</th>
                      <th className="py-2.5 px-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {agents.map((agent) => (
                      <tr key={agent.id} className="hover:bg-canvas-soft/50 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-ink">{agent.name}</div>
                          <div className="text-[11px] text-ink-muted font-mono">{agent.email} · ext. {agent.extension}</div>
                        </td>
                        <td className="py-3 px-4">
                          <select 
                            className="input text-xs py-1 px-2 w-auto"
                            value={agent.role}
                            onChange={(e) => handleUpdateAgent(agent.id, { role: e.target.value as 'AGENT'|'MANAGER' })}
                          >
                            <option value="AGENT">Agent</option>
                            <option value="MANAGER">Manager</option>
                          </select>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleUpdateAgent(agent.id, { isActive: !agent.isActive })}
                            className={`text-xs px-2.5 py-1 rounded-full font-semibold border transition-all ${
                              agent.isActive 
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100' 
                                : 'bg-gray-100 text-gray-700 border-gray-200 hover:bg-gray-200'
                            }`}
                          >
                            {agent.isActive ? 'Active' : 'Disabled'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </main>

      <ToastContainer />
    </div>
  )
}
