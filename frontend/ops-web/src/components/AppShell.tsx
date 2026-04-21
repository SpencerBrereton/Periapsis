import { type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useWebSocket } from '../hooks/useWebSocket';
import { useQuery } from '@tanstack/react-query';
import { useOpsStore } from '../store/useOpsStore';
import AlertCenter from './AlertCenter/AlertCenter';
import type { Alert } from '../types/alert';

interface AppShellProps {
  children: ReactNode;
}

export default function AppShell({ children }: AppShellProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { status, isMock } = useWebSocket();
  const { 
    alertCenterOpen, 
    toggleAlertCenter,
    setActiveModule 
  } = useOpsStore();

  const { data: alerts = [] } = useQuery({
    queryKey: ['alerts'],
    queryFn: () => fetch('/platform/v1/alerts').then(r => r.json() as Promise<Alert[]>),
    refetchInterval: 5000
  });

  const activeAlertCount = alerts.filter(a => a.status === 'NEW').length;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/dispatch', icon: '✈️', label: 'Flight Ops Board', roles: ['DISPATCHER'] },
    { to: '/gantt', icon: '📊', label: 'Aircraft Gantt', roles: ['DISPATCHER'] },
    { to: '/crew', icon: '👥', label: 'Crew Timeline', roles: ['CREW_SCHEDULER', 'DISPATCHER'] },
    { to: '/agents', icon: '🤖', label: 'Agent Console', roles: ['DISPATCHER'] },
    { to: '/stations', icon: '🏢', label: 'Station View', roles: ['OPS_COORDINATOR', 'DISPATCHER'] },
  ];

  const allowedNavItems = navItems.filter(item => 
    !item.roles || (user && item.roles.includes(user.role))
  );

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="logo-mark" />
          <span className="logo-text">Periapsis</span>
        </div>
        
        <nav className="sidebar-nav">
          {allowedNavItems.map(item => (
            <NavLink 
              key={item.to} 
              to={item.to} 
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              title={item.label}
              onClick={() => {
                const module = item.to.replace('/', '') as any;
                setActiveModule(module === 'gantt' ? 'dispatch' : module);
              }}
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </NavLink>
          ))}
          
          <button 
            className={`nav-item ${alertCenterOpen ? 'active' : ''}`}
            onClick={toggleAlertCenter}
            title="Alert Center"
          >
            <span className="nav-icon">🔔</span>
            <span className="nav-label">Alert Center</span>
            {activeAlertCount > 0 && <span className="nav-badge">{activeAlertCount}</span>}
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="operator-info">
            <div className="op-id">{user?.operator_id}</div>
            <div className="op-name">Test Operator</div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-viewport">
        <header className="top-bar">
          <div className="top-bar-left">
            <h2 className="current-view-title">
              {allowedNavItems.find(i => location.pathname.includes(i.to))?.label || 'Operations'}
            </h2>
          </div>
          
          <div className="top-bar-right">
            {/* Connection Status */}
            <div className="connection-status">
              <span className={`status-dot status-dot-${status.toLowerCase()}`} />
              <span className="status-label">
                {status === 'CONNECTED' && isMock ? 'Mock Mode' : status}
              </span>
            </div>

            <button 
              className="alert-badge-trigger btn-unstyled"
              onClick={toggleAlertCenter}
            >
              <span className="alert-icon">🔔</span>
              {activeAlertCount > 0 && (
                <span className="alert-count">{activeAlertCount}</span>
              )}
            </button>
            
            <div className="user-profile">
              <span className="user-role-tag">{user?.role}</span>
              <span className="user-displayName">{user?.display_name}</span>
              <button onClick={handleLogout} className="logout-btn">Logout</button>
            </div>
          </div>
        </header>

        <main className="content-area">
          {children}
        </main>
      </div>

      {/* Persistent Alert Center Panel */}
      <AlertCenter />
    </div>
  );
}
