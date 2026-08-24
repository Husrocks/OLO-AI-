import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AgentScreen } from '@/pages/AgentScreen'
import { Dashboard } from '@/pages/Dashboard'
import { Setup } from '@/pages/Setup'
import { StatusRules } from '@/pages/StatusRules'
import { CallHistory } from '@/pages/CallHistory'
import { Settings } from '@/pages/Settings'
import { Login } from '@/pages/Login'
import { AIMonitorScreen } from '@/pages/AIMonitorScreen'
import { KnowledgeBase } from '@/pages/KnowledgeBase'
import { CallbacksPage } from '@/pages/CallbacksPage'
// import { useAuthStore } from '@/store/authStore'

// ── AUTH TEMPORARILY DISABLED ────────────────────────────────────────────────
// To re-enable: uncomment useAuthStore import, restore the real token/user check
// inside ProtectedRoute, and change the catch-all redirect back to /login.

function ProtectedRoute({ children }: { children: React.ReactNode, requireManager?: boolean }) {
  // const { token, user } = useAuthStore()
  const _location = useLocation()

  // if (!token || !user) {
  //   return <Navigate to="/login" state={{ from: location }} replace />
  // }

  // if (requireManager && user.role !== 'MANAGER') {
  //   return <Navigate to={`/agent/${user.id}`} replace />
  // }

  return <>{children}</>
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />

        {/* Agent Routes */}
        <Route path="/agent/:id" element={<ProtectedRoute><AgentScreen /></ProtectedRoute>} />

        {/* Shared Routes */}
        <Route path="/calls" element={<ProtectedRoute><CallHistory /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />

        {/* Manager Routes */}
        <Route path="/dashboard" element={<ProtectedRoute requireManager><Dashboard /></ProtectedRoute>} />
        <Route path="/setup" element={<ProtectedRoute requireManager><Setup /></ProtectedRoute>} />
        <Route path="/status-rules" element={<ProtectedRoute requireManager><StatusRules /></ProtectedRoute>} />
        <Route path="/monitor" element={<ProtectedRoute requireManager><AIMonitorScreen /></ProtectedRoute>} />
        <Route path="/knowledge" element={<ProtectedRoute requireManager><KnowledgeBase /></ProtectedRoute>} />
        <Route path="/callbacks" element={<ProtectedRoute requireManager><CallbacksPage /></ProtectedRoute>} />

        {/* Default Redirect — changed from /login while auth is disabled */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

