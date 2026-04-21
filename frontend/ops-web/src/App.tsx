import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { RouteGuard } from './components/RouteGuard';
import AppShell from './components/AppShell';

// Views
import FlightOpsBoard from './views/FlightOpsBoard/FlightOpsBoard';
import AircraftGantt from './views/AircraftGantt/AircraftGantt';
import CrewTimeline from './views/CrewTimeline/CrewTimeline';
import AgentConsole from './views/AgentConsole/AgentConsole';
import StationView from './views/StationView/StationView';

function Login() {
  const { login, isAuthenticated } = useAuth();
  if (isAuthenticated) return <Navigate to="/dispatch" replace />;

  return (
    <div className="login-container">
      <div className="login-card">
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div className="logo-mark" style={{ margin: '0 auto 16px', width: 12, height: 48 }} />
          <h1 className="view-title">Periapsis</h1>
          <p className="view-subtitle">Airline Operations Agentic Platform</p>
        </div>
        
        <button 
          className="nav-item active" 
          style={{ width: '100%', justifyContent: 'center', cursor: 'pointer', border: 'none' }}
          onClick={() => login('dispatcher@test.com', 'password')}
        >
          Sign in as Mock Operator
        </button>
        
        <div style={{ marginTop: 24, fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
          VITE_USE_MOCKS is active. Using internal mock auth.
        </div>
      </div>
    </div>
  );
}

function Unauthorized() {
  return (
    <div className="view-container">
      <h1 className="view-title">Unauthorized access</h1>
      <p className="view-subtitle">Your role does not have permission to access this view.</p>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/unauthorized" element={<Unauthorized />} />
          
          <Route path="/" element={<Navigate to="/dispatch" replace />} />
          
          <Route path="/dispatch" element={
            <RouteGuard allowedRoles={['DISPATCHER']}>
              <AppShell><FlightOpsBoard /></AppShell>
            </RouteGuard>
          } />
          
          <Route path="/gantt" element={
            <RouteGuard allowedRoles={['DISPATCHER']}>
              <AppShell><AircraftGantt /></AppShell>
            </RouteGuard>
          } />
          
          <Route path="/crew" element={
            <RouteGuard allowedRoles={['CREW_SCHEDULER', 'DISPATCHER']}>
              <AppShell><CrewTimeline /></AppShell>
            </RouteGuard>
          } />
          
          <Route path="/agents" element={
            <RouteGuard allowedRoles={['DISPATCHER']}>
              <AppShell><AgentConsole /></AppShell>
            </RouteGuard>
          } />
          
          <Route path="/stations" element={
            <RouteGuard allowedRoles={['OPS_COORDINATOR', 'DISPATCHER']}>
              <AppShell><StationView /></AppShell>
            </RouteGuard>
          } />

          <Route path="*" element={<Navigate to="/dispatch" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
