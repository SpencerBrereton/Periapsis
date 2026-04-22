import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useWebSocket } from '../hooks/useWebSocket';
import { useQuery } from '@tanstack/react-query';
import { useOpsStore } from '../store/useOpsStore';
import AlertCenter from './AlertCenter/AlertCenter';
import type { Alert } from '../types/alert';
import { applyTheme, getStoredTheme, toggleTheme, type ThemeMode } from '../lib/theme';

interface AppShellProps {
  children: ReactNode;
}

function OrbitalLogo() {
  return (
    <div className="logo-mark" aria-hidden="true">
      <span className="logo-planet" />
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

export default function AppShell({ children }: AppShellProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { status, isMock } = useWebSocket();
  const { alertCenterOpen, toggleAlertCenter, setActiveModule } = useOpsStore();
  const [theme, setTheme] = useState<ThemeMode>(() => getStoredTheme());
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('periapsis-sidebar-collapsed') === 'true';
  });

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem('periapsis-sidebar-collapsed', String(sidebarCollapsed));
  }, [sidebarCollapsed]);

  const { data: alerts = [] } = useQuery({
    queryKey: ['alerts'],
    queryFn: () => fetch('/platform/v1/alerts').then((r) => r.json() as Promise<Alert[]>),
    refetchInterval: 5000,
  });

  const activeAlertCount = alerts.filter((a) => a.status === 'NEW').length;

  const navItems = useMemo(
    () => [
      { to: '/dispatch', icon: '◆', label: 'Flight Ops Board', roles: ['DISPATCHER'] },
      { to: '/gantt', icon: '◫', label: 'Aircraft Gantt', roles: ['DISPATCHER'] },
      { to: '/crew', icon: '◒', label: 'Crew Timeline', roles: ['CREW_SCHEDULER', 'DISPATCHER'] },
      { to: '/agents', icon: '◊', label: 'Agent Console', roles: ['DISPATCHER'] },
      { to: '/stations', icon: '⌁', label: 'Station View', roles: ['OPS_COORDINATOR', 'DISPATCHER'] },
    ],
    [],
  );

  const allowedNavItems = navItems.filter((item) => !item.roles || (user && item.roles.includes(user.role)));
  const activeTitle =
    allowedNavItems.find((item) => location.pathname.startsWith(item.to))?.label ?? 'Operations';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="app-layout">
      <aside className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-logo">
          <OrbitalLogo />
          <div className="brand-stack">
            <div className="logo-text">Periapsis</div>
            <div className="logo-kicker">Flight Operations Platform</div>
          </div>
          <button
            className="sidebar-collapse-btn"
            type="button"
            onClick={() => setSidebarCollapsed((current) => !current)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? '›' : '‹'}
          </button>
        </div>

        <nav className="sidebar-nav">
          {allowedNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              title={item.label}
              onClick={() => {
                const module = item.to.slice(1) as 'dispatch' | 'crew' | 'maintenance' | 'ops';
                setActiveModule(module);
              }}
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </NavLink>
          ))}

          <button className={`nav-item ${alertCenterOpen ? 'active' : ''}`} onClick={toggleAlertCenter} title="Alert Center">
            <span className="nav-icon">△</span>
            <span className="nav-label">Alert Center</span>
            {activeAlertCount > 0 && <span className="nav-badge">{activeAlertCount}</span>}
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="operator-info">
            <div className="op-id">{user?.operator_id ?? 'OP-000'}</div>
            <div className="op-name">{user?.display_name ?? 'Operator'}</div>
            <div className="op-role">
              <span className="user-role-tag">{user?.role ?? 'GUEST'}</span>
            </div>
            <button onClick={handleLogout} className="logout-btn sidebar-logout-btn" type="button" aria-label="Logout">
              <span className="logout-icon" aria-hidden="true">
                ⎋
              </span>
              <span className="logout-label">LOGOUT</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="main-viewport">
        <header className="top-bar">
          <div className="top-bar-left">
            <h2 className="current-view-title">{activeTitle}</h2>
          </div>

          <div className="top-bar-right">
            <div className="connection-status">
              <span className={`status-dot status-dot-${status.toLowerCase()}`} />
              <span className="status-label">{status === 'CONNECTED' && isMock ? 'Mock Mode' : status}</span>
            </div>

            <ThemeToggle theme={theme} onToggle={() => setTheme((current) => toggleTheme(current))} />

            <button className="alert-badge-trigger btn-unstyled" onClick={toggleAlertCenter} type="button" aria-label="Open alert center">
              <span className="alert-icon">◊</span>
              {activeAlertCount > 0 && <span className="alert-count">{activeAlertCount}</span>}
            </button>
          </div>
        </header>

        <main className="content-area">{children}</main>
      </div>

      <AlertCenter />
    </div>
  );
}
