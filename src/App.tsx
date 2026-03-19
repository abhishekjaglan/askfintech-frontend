import './App.css'
import { useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import Home from './pages/Home'
import ProtectedRoute from './components/ProtectedRoute'
import { ThemeProvider } from './contexts/ThemeContext'
import { useAuthStore } from './stores/authStore'
import { getCurrentUser } from './services/api'
import Login from './pages/Login'
import Signup from './pages/Signup'
import MJEDashboard from './pages/MJEDashboard'
import MJEDrilldown from './pages/MJEDrilldown'
import Reconciliation from './pages/Reconciliation'
import { ATRDashboard, ATRDrilldown } from './components/atr'

function App() {
  const { token, setUser, setLoading, logout, isAuthenticated } = useAuthStore();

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

  return (
    <ThemeProvider>
      <Router>
        <div className="App min-h-screen">
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route 
              path="/" 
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
                <ProtectedRoute>
                  <MJEDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reconciliation/atr"
              element={
                <ProtectedRoute>
                  <ATRDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reconciliation/atr/drilldown"
              element={
                <ProtectedRoute>
                  <ATRDrilldown />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/mje"
              element={
                <ProtectedRoute>
                  <MJEDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/mje/drilldown"
              element={
                <ProtectedRoute>
                  <MJEDrilldown />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/atr"
              element={
                <ProtectedRoute>
                  <ATRDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/atr/drilldown"
              element={
                <ProtectedRoute>
                  <ATRDrilldown />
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
