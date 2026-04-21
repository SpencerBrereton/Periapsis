import { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useOpsStore } from '../../store/useOpsStore';
import type { Alert, AlertSeverity, AlertStatus } from '../../types/alert';
import './AlertCenter.css';

const STATUS_ORDER: Record<AlertStatus, number> = {
  ESCALATED: 0,
  NEW: 1,
  ACKNOWLEDGED: 2,
  SNOOZED: 3,
};

function SeverityBadge({ sev }: { sev: AlertSeverity }) {
  const cls: Record<AlertSeverity, string> = {
    CRITICAL: 'badge-rev badge-red',
    HIGH: 'badge-rev badge-orange',
    MEDIUM: 'badge-rev badge-yellow',
    LOW: 'badge-rev badge-neutral',
  };
  return <span className={`alert-sev-badge ${cls[sev]}`}>{sev}</span>;
}

export default function AlertCenter() {
  const qc = useQueryClient();
  const { 
    alertCenterOpen, 
    setAlertCenterOpen, 
    setSelectedFlightId, 
    setSelectedCrewId
  } = useOpsStore();
  
  const [expandedAlertId, setExpandedAlertId] = useState<string | null>(null);

  const { data: alerts = [], isLoading } = useQuery({ 
    queryKey: ['alerts'], 
    queryFn: () => fetch('/platform/v1/alerts').then(r => r.json() as Promise<Alert[]>),
    refetchInterval: 5000
  });

  const acknowledge = useMutation({
    mutationFn: (id: string) =>
      fetch(`/platform/v1/alerts/${id}/acknowledge`, { method: 'PATCH' }).then((r) => r.json()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alerts'] }),
  });

  const snooze = useMutation({
    mutationFn: ({ id, duration }: { id: string, duration: string }) => {
      const snoozeUntil = new Date();
      if (duration === '15m') snoozeUntil.setMinutes(snoozeUntil.getMinutes() + 15);
      else if (duration === '30m') snoozeUntil.setMinutes(snoozeUntil.getMinutes() + 30);
      else if (duration === '1h') snoozeUntil.setHours(snoozeUntil.getHours() + 1);
      else if (duration === 'next_dep') snoozeUntil.setHours(snoozeUntil.getHours() + 4); // Mock: 4 hours
      
      return fetch(`/platform/v1/alerts/${id}/snooze`, { 
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ snooze_until: snoozeUntil.toISOString() })
      }).then((r) => r.json());
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alerts'] }),
  });

  const rankedAlerts = useMemo(() => {
    return [...alerts].sort((a, b) => {
      // First by status (ESCALATED first)
      if (STATUS_ORDER[a.status] !== STATUS_ORDER[b.status]) {
        return STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
      }
      // Then by priority score descending
      return b.priority_score - a.priority_score;
    });
  }, [alerts]);

  const groupedAlerts = useMemo(() => {
    const groups: Record<string, Alert[]> = {};
    const rootAlerts: Alert[] = [];

    rankedAlerts.forEach(alert => {
      if (alert.root_cause_event_id) {
        if (!groups[alert.root_cause_event_id]) {
          groups[alert.root_cause_event_id] = [];
        }
        groups[alert.root_cause_event_id].push(alert);
      } else {
        rootAlerts.push(alert);
      }
    });

    // For groups, we might want to "hoist" the highest priority alert as the representative
    // or just list them. The requirement says "alerts sharing root_cause_event_id collapsible under a group header"
    return { groups, rootAlerts };
  }, [rankedAlerts]);

  const handleEntityClick = (entityType: string, entityId: string) => {
    setAlertCenterOpen(false);
    if (entityType === 'flight') setSelectedFlightId(entityId);
    if (entityType === 'crew') setSelectedCrewId(entityId);
    // Add more as needed
  };

  const requestNotificationPermission = () => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  };

  useEffect(() => {
    const criticalEscalated = alerts.filter(a => a.severity === 'CRITICAL' && a.status === 'NEW');
    if (criticalEscalated.length > 0) {
      requestNotificationPermission();
      // Logic for 2 minute timer would go here in a real app or with useInterval
    }
  }, [alerts]);

  return (
    <div className={`alert-center-panel ${alertCenterOpen ? 'open' : ''}`}>
      <div className="alert-center-header">
        <div className="header-top">
          <h3>Alert Center</h3>
          <button className="close-panel-btn" onClick={() => setAlertCenterOpen(false)}>×</button>
        </div>
        <div className="header-stats">
          <span className="stat-item">
            <strong>{alerts.filter(a => a.status === 'NEW').length}</strong> New
          </span>
          <span className="stat-item">
            <strong>{alerts.filter(a => a.severity === 'CRITICAL').length}</strong> Critical
          </span>
        </div>
      </div>

      <div className="alert-feed">
        {isLoading && <div className="feed-loading">Updating feed...</div>}
        
        {/* Render grouped alerts */}
        {Object.entries(groupedAlerts.groups).map(([groupId, groupAlerts]) => (
          <div key={groupId} className="alert-group">
            <div className="group-header">
              <span className="group-icon">🔗</span>
              <span className="group-title">Related incidents ({groupAlerts.length})</span>
              <span className="group-id">{groupId}</span>
            </div>
            <div className="group-content">
              {groupAlerts.map(alert => renderAlertItem(alert))}
            </div>
          </div>
        ))}

        {/* Render root alerts */}
        {groupedAlerts.rootAlerts.map(alert => renderAlertItem(alert))}

        {!isLoading && alerts.length === 0 && (
          <div className="feed-empty">
            <div className="empty-icon">✅</div>
            <p>No active alerts. Operational state nominal.</p>
          </div>
        )}
      </div>
    </div>
  );

  function renderAlertItem(alert: Alert) {
    const isExpanded = expandedAlertId === alert.id;
    const isSnoozable = alert.severity !== 'CRITICAL' && alert.severity !== 'HIGH';

    return (
      <div 
        key={alert.id} 
        className={`alert-card status-${alert.status.toLowerCase()} sev-${alert.severity.toLowerCase()} ${isExpanded ? 'expanded' : ''}`}
        onClick={() => setExpandedAlertId(isExpanded ? null : alert.id)}
      >
        <div className="alert-card-main">
          <div className="alert-card-left">
            <div className="priority-score">{alert.priority_score.toFixed(0)}</div>
            <SeverityBadge sev={alert.severity} />
          </div>
          
          <div className="alert-card-content">
            <div className="alert-title-row">
              <span className="alert-title">{alert.title}</span>
              <span className="alert-time">{new Date(alert.created_utc).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            <p className="alert-message">{alert.message}</p>
            {alert.status === 'SNOOZED' && alert.snooze_until && (
              <div className="snooze-info">
                Snoozed until {new Date(alert.snooze_until).toLocaleTimeString()}
              </div>
            )}
          </div>
        </div>

        {isExpanded && (
          <div className="alert-card-detail" onClick={(e) => e.stopPropagation()}>
            <div className="detail-section">
              <label>Rationale</label>
              <p>{alert.rationale}</p>
            </div>
            
            <div className="detail-section">
              <label>Affected Entity</label>
              <button 
                className="entity-link"
                onClick={() => handleEntityClick(alert.entity_type, alert.entity_id)}
              >
                {alert.entity_type.toUpperCase()}: {alert.entity_id} ↗
              </button>
            </div>

            <div className="alert-actions">
              {alert.status === 'NEW' && (
                <button 
                  className="btn-ack"
                  onClick={() => acknowledge.mutate(alert.id)}
                >
                  Acknowledge
                </button>
              )}
              
              <div className="snooze-dropdown-container">
                <button 
                  className="btn-snooze"
                  disabled={!isSnoozable}
                  title={!isSnoozable ? "Critical/High alerts cannot be snoozed" : "Snooze alert"}
                >
                  Snooze ▾
                </button>
                {isSnoozable && (
                  <div className="snooze-options">
                    <button onClick={() => snooze.mutate({ id: alert.id, duration: '15m' })}>15 Min</button>
                    <button onClick={() => snooze.mutate({ id: alert.id, duration: '30m' })}>30 Min</button>
                    <button onClick={() => snooze.mutate({ id: alert.id, duration: '1h' })}>1 Hour</button>
                    <button onClick={() => snooze.mutate({ id: alert.id, duration: 'next_dep' })}>Until Next Dep</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
}
