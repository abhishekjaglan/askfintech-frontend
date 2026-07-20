import './App.css'
import { useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import Home from './pages/Home'
import ProtectedRoute from './components/ProtectedRoute'
import { ThemeProvider } from './contexts/ThemeContext'
import { useAuthStore } from './stores/authStore'
import { useAccessRequestStore } from './stores/accessRequestStore'
import NotificationPanel from './components/NotificationPanel'
import { getCurrentUser } from './services/api'
import Login from './pages/Login'
// import Signup from './pages/Signup' // Disabled — SSO-only flow
import SSOCallback from './pages/SSOCallback'
import MJEDashboard from './pages/MJEDashboard'
import MJEDrilldown from './pages/MJEDrilldown'
import RevProDashboard from './pages/RevProDashboard'
import RevProDrilldown from './pages/RevProDrilldown'
import Reconciliation from './pages/Reconciliation'
import UserManagement from './pages/UserManagement'
import { ATRDashboard, ATRDrilldown } from './components/atr'
import SnapshotsView from './components/atr/SnapshotsView'
import JiraIntake from './pages/JiraIntake'

const PERMISSION_REFRESH_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

function App() {
  const { token, setUser, setLoading, logout, isAuthenticated } = useAuthStore();
  const fetchPending = useAccessRequestStore(s => s.fetchPending);
  const syncWithPermissions = useAccessRequestStore(s => s.syncWithPermissions);

  useEffect(() => {
    const initAuth = async () => {
      if (token && !isAuthenticated) {
        setLoading(true);
        try {
          const user = await getCurrentUser(token);
          setUser(user);
        } catch (error) {
          console.error('Failed to fetch user:', error);
          logout(); // Clear invalid token
        } finally {
          setLoading(false);
        }
      }
    };

    initAuth();
  }, [token, isAuthenticated, setUser, setLoading, logout]);

  // Fetch pending access requests once authenticated
  useEffect(() => {
    if (isAuthenticated) {
      fetchPending();
    }
  }, [isAuthenticated, fetchPending]);

  // Periodically refresh permissions so approvals/rejections take effect
  // without requiring a re-login. Runs every 5 minutes while authenticated.
  useEffect(() => {
    if (!isAuthenticated || !token) return;

    const refresh = async () => {
      try {
        const user = await getCurrentUser(token);
        setUser(user);
        syncWithPermissions(user.permissions ?? []);
      } catch {
        // Silently ignore — full auth failure is handled by the axios interceptor
      }
    };

    const interval = setInterval(refresh, PERMISSION_REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isAuthenticated, token, setUser, syncWithPermissions]);

  return (
    <ThemeProvider>
      <Router>
        <div className="App min-h-screen">
          <NotificationPanel />
          <Routes>
            <Route path="/login" element={<Login />} />
            {/* <Route path="/signup" element={<Signup />} /> */} {/* Disabled — SSO-only flow */}
            <Route path="/sso/callback" element={<SSOCallback />} />
            <Route 
              path="/" 
              element={
                <ProtectedRoute>
                  <Home />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/chat" 
              element={
                <ProtectedRoute>
                  <Home />
                </ProtectedRoute>
              } 
            />
            <Route
              path="/reconciliation"
              element={
                <ProtectedRoute>
                  <Reconciliation />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reconciliation/mje"
              element={
                <ProtectedRoute requiredPermission="dashboard:mje">
                  <MJEDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reconciliation/mje/drilldown"
              element={
                <ProtectedRoute requiredPermission="dashboard:mje">
                  <MJEDrilldown />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reconciliation/atr"
              element={
                <ProtectedRoute requiredPermission="dashboard:atr">
                  <ATRDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reconciliation/atr/drilldown"
              element={
                <ProtectedRoute requiredPermission="dashboard:atr">
                  <ATRDrilldown />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reconciliation/atr/snapshots"
              element={
                <ProtectedRoute requiredPermission="dashboard:atr">
                  <SnapshotsView />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reconciliation/revpro"
              element={
                <ProtectedRoute requiredPermission="dashboard:revpro">
                  <RevProDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reconciliation/revpro/drilldown"
              element={
                <ProtectedRoute requiredPermission="dashboard:revpro">
                  <RevProDrilldown />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/mje"
              element={
                <ProtectedRoute requiredPermission="dashboard:mje">
                  <MJEDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/mje/drilldown"
              element={
                <ProtectedRoute requiredPermission="dashboard:mje">
                  <MJEDrilldown />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/atr"
              element={
                <ProtectedRoute requiredPermission="dashboard:atr">
                  <ATRDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/atr/drilldown"
              element={
                <ProtectedRoute requiredPermission="dashboard:atr">
                  <ATRDrilldown />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/atr/snapshots"
              element={
                <ProtectedRoute requiredPermission="dashboard:atr">
                  <SnapshotsView />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute requiredPermission={["admin:assign_roles", "admin:approve_requests"]}>
                  <UserManagement />
                </ProtectedRoute>
              }
            />
            <Route
              path="/jira-intake"
              element={
                <ProtectedRoute requiredPermission="jira_intake:submit">
                  <JiraIntake />
                </ProtectedRoute>
              }
            />
            {/* <Route path="/" element={<Home />}/> */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </Router>
    </ThemeProvider>
  )
}

export default App
