import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { RouteGuard } from './components/RouteGuard';
import AppShell from './components/AppShell';
import { applyTheme, getStoredTheme, toggleTheme, type ThemeMode } from './lib/theme';

import FlightOpsBoard from './views/FlightOpsBoard/FlightOpsBoard';
import AircraftGantt from './views/AircraftGantt/AircraftGantt';
import CrewTimeline from './views/CrewTimeline/CrewTimeline';
import AgentConsole from './views/AgentConsole/AgentConsole';
import StationView from './views/StationView/StationView';

function OrbitalLogo() {
  return (
    <div className="orbital-mark" aria-hidden="true">
      <span className="planet" />
    </div>
  );
}

function ThemeToggle({ theme, onToggle }: { theme: ThemeMode; onToggle: () => void }) {
  return (
    <button className="theme-toggle" type="button" onClick={onToggle} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>
      {theme === 'dark' ? 'LIGHT' : 'DARK'}
    </button>
  );
}

function Login() {
  const { login, isAuthenticated } = useAuth();
  const [theme, setTheme] = useState<ThemeMode>(() => getStoredTheme());

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  if (isAuthenticated) return <Navigate to="/dispatch" replace />;

  return (
    <div className="login-container">
      <div className="login-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
          <div>
            <OrbitalLogo />
            <div className="login-kicker">Periapsis Operations Platform</div>
            <h1 className="login-title">Command the live operation.</h1>
            <p className="login-copy">
              Dispatch, crew, maintenance, and station control surfaces tuned for dense operational work.
            </p>
          </div>
          <ThemeToggle theme={theme} onToggle={() => setTheme((current) => toggleTheme(current))} />
        </div>

        <div className="login-actions">
          <button
            className="login-action btn-primary"
            type="button"
            onClick={() => login('dispatcher@test.com', 'password')}
          >
            SIGN IN AS MOCK OPERATOR
          </button>
        </div>

        <div className="login-meta">
          VITE_USE_MOCKS is active. Internal mock auth is enabled.
        </div>
      </div>
    </div>
  );
}

function Unauthorized() {
  return (
    <div className="login-container">
      <div className="login-card" style={{ textAlign: 'left' }}>
        <div className="login-kicker">Access Control</div>
        <h1 className="login-title">Unauthorized access.</h1>
        <p className="login-copy">Your role does not have permission to access this surface.</p>
        <div className="login-meta">Return to the previous module or sign in with a permitted role.</div>
      </div>
    </div>
  );
}

export default function App() {
  useEffect(() => {
    applyTheme(getStoredTheme());
  }, []);

  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/unauthorized" element={<Unauthorized />} />

          <Route path="/" element={<Navigate to="/dispatch" replace />} />

          <Route
            path="/dispatch"
            element={
              <RouteGuard allowedRoles={['DISPATCHER']}>
                <AppShell>
                  <FlightOpsBoard />
                </AppShell>
              </RouteGuard>
            }
          />

          <Route
            path="/gantt"
            element={
              <RouteGuard allowedRoles={['DISPATCHER']}>
                <AppShell>
                  <AircraftGantt />
                </AppShell>
              </RouteGuard>
            }
          />

          <Route
            path="/crew"
            element={
              <RouteGuard allowedRoles={['CREW_SCHEDULER', 'DISPATCHER']}>
                <AppShell>
                  <CrewTimeline />
                </AppShell>
              </RouteGuard>
            }
          />

          <Route
            path="/agents"
            element={
              <RouteGuard allowedRoles={['DISPATCHER']}>
                <AppShell>
                  <AgentConsole />
                </AppShell>
              </RouteGuard>
            }
          />

          <Route
            path="/stations"
            element={
              <RouteGuard allowedRoles={['OPS_COORDINATOR', 'DISPATCHER']}>
                <AppShell>
                  <StationView />
                </AppShell>
              </RouteGuard>
            }
          />

          <Route path="*" element={<Navigate to="/dispatch" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
