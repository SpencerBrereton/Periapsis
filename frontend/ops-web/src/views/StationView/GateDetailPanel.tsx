import type { Gate, Station } from '../../types/station';
import type { Alert } from '../../types/alert';

interface Props {
  gate: Gate | null;
  station: Station | null;
  alerts: Alert[];
  onClose: () => void;
  onReassign: () => void;
  onDelayCode: (flightId: string) => void;
}

const STATUS_LABEL: Record<string, string> = {
  PENDING: 'Pending',
  IN_PROGRESS: 'In Progress',
  COMPLETE: 'Complete',
  DELAYED: 'Delayed',
  NO_SHOW: 'No Show',
};

export default function GateDetailPanel({ gate, station, alerts, onClose, onReassign, onDelayCode }: Props) {
  const isOpen = !!gate;

  const gateAlerts = gate
    ? alerts.filter((a) => a.status !== 'ACKNOWLEDGED' && (
        (a.entity_type === 'aircraft' && a.entity_id === gate.aircraft_id) ||
        (a.entity_type === 'flight' && (a.entity_id === gate.outbound_flight_id || a.entity_id === gate.inbound_flight_id))
      ))
    : [];

  const flightIdForDelay = gate?.outbound_flight_id ?? gate?.inbound_flight_id ?? null;

  return (
    <div className={`station-detail-panel ${isOpen ? 'open' : ''}`}>
      <div className="detail-panel-header">
        <button className="close-btn" onClick={onClose}>✕</button>
        <h2 className="view-title">Gate {gate?.label ?? '—'}</h2>
        <span className="view-subtitle">{station?.iata} · {gate ? (gate.status.charAt(0) + gate.status.slice(1).toLowerCase()) : ''}</span>
      </div>

      {gate && (
        <div className="panel-content">
          {/* Aircraft */}
          <div className="detail-section">
            <h3 className="section-title">Current Aircraft</h3>
            {gate.aircraft_id ? (
              <div className="status-grid">
                <div className="status-item">
                  <span className="label">Tail</span>
                  <span className="text-main" style={{ fontFamily: 'monospace' }}>{gate.tail_number}</span>
                </div>
                <div className="status-item">
                  <span className="label">Gate Status</span>
                  <span className={`gate-status-pill ${gate.status.toLowerCase()}`}>{gate.status}</span>
                </div>
              </div>
            ) : (
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No aircraft assigned</p>
            )}
          </div>

          {/* Flight schedule */}
          {(gate.inbound_flight_id || gate.outbound_flight_id) && (
            <div className="detail-section">
              <h3 className="section-title">Turn Schedule</h3>
              <div className="time-grid">
                {gate.inbound_flight_id && (
                  <>
                    <div>
                      <span className="label">Inbound</span>
                      <div className="text-main" style={{ fontFamily: 'monospace' }}>{gate.inbound_flight_id}</div>
                    </div>
                    <div>
                      <span className="label">ETD</span>
                      <div>{gate.inbound_etd ? gate.inbound_etd.slice(11, 16) + 'Z' : '—'}</div>
                    </div>
                  </>
                )}
                {gate.outbound_flight_id && (
                  <>
                    <div>
                      <span className="label">Outbound</span>
                      <div className="text-main" style={{ fontFamily: 'monospace' }}>{gate.outbound_flight_id}</div>
                    </div>
                    <div>
                      <span className="label">STD</span>
                      <div>{gate.outbound_std ? gate.outbound_std.slice(11, 16) + 'Z' : '—'}</div>
                    </div>
                  </>
                )}
                {gate.gate_ready_utc && (
                  <>
                    <div>
                      <span className="label">Gate Ready</span>
                      <div className="text-highlight">{gate.gate_ready_utc.slice(11, 16) + 'Z'}</div>
                    </div>
                    <div />
                  </>
                )}
              </div>
            </div>
          )}

          {/* Turn services checklist */}
          {gate.services.length > 0 && (
            <div className="detail-section">
              <h3 className="section-title">Turn Services</h3>
              <div className="service-checklist">
                {gate.services.map((svc) => (
                  <div key={svc.type} className="service-check-item">
                    <span className={`service-status-dot ${svc.status.toLowerCase()}`} />
                    <span style={{ flex: 1 }}>{svc.label}</span>
                    {svc.provider && <span className="service-check-provider">{svc.provider}</span>}
                    <span className={`service-status-label ${svc.status.toLowerCase()}`}>
                      {STATUS_LABEL[svc.status]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Active alerts */}
          {gateAlerts.length > 0 && (
            <div className="detail-section">
              <h3 className="section-title">Active Alerts ({gateAlerts.length})</h3>
              <div className="alert-stack">
                {gateAlerts.map((a) => (
                  <div key={a.id} className={`alert-toast alert-${a.severity.toLowerCase()}`}>
                    <div className="alert-toast-title">{a.title}</div>
                    <div className="alert-toast-msg">{a.message}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="panel-actions">
            {gate.status !== 'MAINTENANCE' && (
              <button className="btn btn-primary" onClick={onReassign}>
                Reassign Gate
              </button>
            )}
            {flightIdForDelay && (
              <button className="btn btn-ghost" onClick={() => onDelayCode(flightIdForDelay)}>
                Enter Delay Code
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
