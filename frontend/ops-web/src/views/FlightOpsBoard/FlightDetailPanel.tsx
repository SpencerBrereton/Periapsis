import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Flight } from '../../types/flight';
import { useOpsStore } from '../../store/useOpsStore';

const get = <T,>(url: string) => fetch(url).then<T>((r) => r.json());

function formatUtc(value?: string) {
  return value ? `${value.slice(11, 16)}Z` : '--:--';
}

export default function FlightDetailPanel() {
  const qc = useQueryClient();
  const selectedFlightId = useOpsStore((s) => s.selectedFlightId);
  const clearSelection = useOpsStore((s) => s.clearSelection);

  const { data: flight, isLoading } = useQuery({
    queryKey: ['flight', selectedFlightId],
    queryFn: () => get<Flight & { active_alerts: any[] }>(`/platform/v1/flights/${selectedFlightId}`),
    enabled: !!selectedFlightId,
  });

  const release = useMutation({
    mutationFn: () => fetch(`/dispatch/v1/flights/${selectedFlightId}/release`, { method: 'POST' }).then((r) => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['flights'] });
      qc.invalidateQueries({ queryKey: ['flight', selectedFlightId] });
    },
  });

  if (!selectedFlightId) return null;

  return (
    <div className={`detail-panel ${selectedFlightId ? 'open' : ''}`}>
      <div className="detail-panel-header">
        <button className="close-btn" onClick={clearSelection} type="button" aria-label="Close flight detail">
          ✕
        </button>
        <div>
          <div className="login-kicker">Flight Detail</div>
          <h2 className="view-title">{flight?.flight_number || '...'}</h2>
          <span className="view-subtitle">
            {flight?.origin} → {flight?.destination}
          </span>
        </div>
      </div>

      {isLoading ? (
        <div className="panel-loading">Loading details...</div>
      ) : (
        <div className="panel-content">
          <div className="detail-section">
            <h3 className="section-title">Operational Status</h3>
            <div className="status-grid">
              <div className="status-item">
                <span className="label">STATE</span>
                <span className={`status-pill status-${flight?.status.toLowerCase()}`}>{flight?.status}</span>
              </div>
              <div className="status-item">
                <span className="label">RELEASE</span>
                <span className="text-main">v{flight?.release_version}</span>
              </div>
            </div>
          </div>

          <div className="detail-section">
            <h3 className="section-title">Schedule (UTC)</h3>
            <div className="time-grid">
              <div>
                <span className="label">STD</span>
                <div className="text-main">{formatUtc(flight?.scheduled_departure_utc)}</div>
              </div>
              <div>
                <span className="label">ETD</span>
                <div className="text-highlight">{formatUtc(flight?.estimated_departure_utc)}</div>
              </div>
              <div>
                <span className="label">STA</span>
                <div className="text-main">{formatUtc(flight?.scheduled_arrival_utc)}</div>
              </div>
              <div>
                <span className="label">ETA</span>
                <div className="text-main">{formatUtc(flight?.estimated_arrival_utc)}</div>
              </div>
            </div>
          </div>

          <div className="detail-section">
            <h3 className="section-title">Resources</h3>
            <p className="label">
              Tail: <span className="text-main">{flight?.aircraft_id}</span>
            </p>
            <p className="label">
              Crew: <span className="text-main">Capt {flight?.captain_id} / FO {flight?.first_officer_id}</span>
            </p>
          </div>

          {flight?.active_alerts && flight.active_alerts.length > 0 && (
            <div className="detail-section">
              <h3 className="section-title">Active Alerts ({flight.active_alerts.length})</h3>
              <div className="alert-stack">
                {flight.active_alerts.map((a) => (
                  <div key={a.id} className={`alert-toast alert-${a.severity.toLowerCase()}`}>
                    <div className="alert-toast-title">{a.title}</div>
                    <div className="alert-toast-msg">{a.message}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="detail-section">
            <h3 className="section-title">AI Layer</h3>
            <div className="irrops-panel" style={{ marginBottom: 0 }}>
              <div className="irrops-summary">
                {flight?.status === 'DELAYED'
                  ? 'Predicted delay pressure remains elevated. Re-evaluate release timing and downstream gate impact.'
                  : 'No active conflict detected. Release path remains nominal pending final checks.'}
              </div>
            </div>
          </div>

          <div className="panel-actions">
            <button className="btn btn-primary" onClick={() => release.mutate()} disabled={release.isPending || flight?.status === 'RELEASED'} type="button">
              RELEASE FLIGHT
            </button>
            <button className="btn btn-ghost" type="button">
              AMEND FLIGHT PLAN
            </button>
            <button className="btn btn-ghost" type="button">
              REASSIGN CREW
            </button>
            <button className="btn btn-danger" type="button">
              CANCEL FLIGHT
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
