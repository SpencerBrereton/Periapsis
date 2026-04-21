import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Flight } from '../../types/flight';
import { useOpsStore } from '../../store/useOpsStore';

const get = <T,>(url: string) => fetch(url).then<T>((r) => r.json());

export default function FlightDetailPanel() {
  const qc = useQueryClient();
  const selectedFlightId = useOpsStore(s => s.selectedFlightId);
  const clearSelection = useOpsStore(s => s.clearSelection);

  const { data: flight, isLoading } = useQuery({
    queryKey: ['flight', selectedFlightId],
    queryFn: () => get<Flight & { active_alerts: any[] }>(`/platform/v1/flights/${selectedFlightId}`),
    enabled: !!selectedFlightId,
  });

  const release = useMutation({
    mutationFn: () => fetch(`/dispatch/v1/flights/${selectedFlightId}/release`, { method: 'POST' }).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['flights'] });
      qc.invalidateQueries({ queryKey: ['flight', selectedFlightId] });
    }
  });

  if (!selectedFlightId) return null;

  return (
    <div className={`detail-panel ${selectedFlightId ? 'open' : ''}`}>
      <div className="detail-panel-header">
        <button className="close-btn" onClick={clearSelection}>✕</button>
        <h2 className="view-title">Flight {flight?.flight_number || '...'}</h2>
        <span className="view-subtitle">{flight?.origin} → {flight?.destination}</span>
      </div>

      {isLoading ? (
        <div className="panel-loading">Loading details...</div>
      ) : (
        <div className="panel-content">
          <div className="detail-section">
            <h3 className="section-title">Operational Status</h3>
            <div className="status-grid">
              <div className="status-item">
                <span className="label">State</span>
                <span className={`status-pill status-${flight?.status.toLowerCase()}`}>{flight?.status}</span>
              </div>
              <div className="status-item">
                <span className="label">Release</span>
                <span>v{flight?.release_version}</span>
              </div>
            </div>
          </div>

          <div className="detail-section">
            <h3 className="section-title">Schedule (UTC)</h3>
            <div className="time-grid">
              <div><span className="label">STD</span> <div>{flight?.scheduled_departure_utc?.slice(11, 16) || '--:--'}</div></div>
              <div><span className="label">ETD</span> <div className="text-highlight">{flight?.estimated_departure_utc?.slice(11, 16) || '--:--'}</div></div>
              <div><span className="label">STA</span> <div>{flight?.scheduled_arrival_utc?.slice(11, 16) || '--:--'}</div></div>
              <div><span className="label">ETA</span> <div>{flight?.estimated_arrival_utc?.slice(11, 16) || '--:--'}</div></div>
            </div>
          </div>

          <div className="detail-section">
            <h3 className="section-title">Resources</h3>
            <p className="label">Tail: <span className="text-main">{flight?.aircraft_id}</span></p>
            <p className="label">Crew: <span className="text-main">Capt {flight?.captain_id} / FO {flight?.first_officer_id}</span></p>
          </div>

          {flight?.active_alerts && flight.active_alerts.length > 0 && (
            <div className="detail-section">
              <h3 className="section-title">Active Alerts ({flight.active_alerts.length})</h3>
              <div className="alert-stack">
                {flight.active_alerts.map(a => (
                  <div key={a.id} className={`alert-toast alert-${a.severity.toLowerCase()}`}>
                    <div className="alert-toast-title">{a.title}</div>
                    <div className="alert-toast-msg">{a.message}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="panel-actions">
            <button 
              className="btn btn-primary" 
              onClick={() => release.mutate()} 
              disabled={release.isPending || flight?.status === 'RELEASED'}
            >
              Release Flight
            </button>
            <button className="btn btn-ghost">Amend Flight Plan</button>
            <button className="btn btn-ghost">Reassign Crew</button>
            <button className="btn btn-danger">Cancel Flight</button>
          </div>
        </div>
      )}
    </div>
  );
}
