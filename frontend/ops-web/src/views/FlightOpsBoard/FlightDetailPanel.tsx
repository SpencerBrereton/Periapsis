import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Flight } from '../../types/flight';
import type { Alert } from '../../types/alert';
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
    queryFn: () => get<Flight & { active_alerts: Alert[] }>(`/platform/v1/flights/${selectedFlightId}`),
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
    <div className={`detail-panel flight-detail-panel ${selectedFlightId ? 'open' : ''}`}>
      <div className="detail-panel-header flight-detail-header">
        <div className="flight-detail-header-copy">
          <div className="flight-detail-eyebrow">Flight Detail</div>
          <h2 className="flight-detail-title">{flight?.flight_number || '...'}</h2>
          <div className="flight-detail-route">
            {flight?.origin} to {flight?.destination}
          </div>
        </div>

        <button className="close-btn flight-detail-close" onClick={clearSelection} type="button" aria-label="Close flight detail">
          ×
        </button>
      </div>

      <div className="flight-detail-hero">
        <div className="flight-detail-summary">
          <div className="flight-detail-summary-label">Status</div>
          <span className={`status-pill status-${flight?.status ? flight.status.toLowerCase() : 'muted'}`}>{flight?.status ?? '...'}</span>
        </div>
        <div className="flight-detail-summary">
          <div className="flight-detail-summary-label">Release</div>
          <div className="flight-detail-summary-value">v{flight?.release_version}</div>
        </div>
        <div className="flight-detail-summary">
          <div className="flight-detail-summary-label">Aircraft</div>
          <div className="flight-detail-summary-value">{flight?.aircraft_id}</div>
        </div>
      </div>

      {isLoading ? (
        <div className="panel-loading flight-detail-loading">Loading details...</div>
      ) : (
        <div className="panel-content">
          <section className="detail-section flight-detail-section">
            <div className="section-title">Schedule</div>
            <div className="flight-detail-grid">
              <div className="flight-detail-card">
                <div className="flight-detail-card-label">STD</div>
                <div className="flight-detail-card-value">{formatUtc(flight?.scheduled_departure_utc)}</div>
              </div>
              <div className="flight-detail-card">
                <div className="flight-detail-card-label">ETD</div>
                <div className="flight-detail-card-value flight-detail-accent">{formatUtc(flight?.estimated_departure_utc)}</div>
              </div>
              <div className="flight-detail-card">
                <div className="flight-detail-card-label">STA</div>
                <div className="flight-detail-card-value">{formatUtc(flight?.scheduled_arrival_utc)}</div>
              </div>
              <div className="flight-detail-card">
                <div className="flight-detail-card-label">ETA</div>
                <div className="flight-detail-card-value">{formatUtc(flight?.estimated_arrival_utc)}</div>
              </div>
            </div>
          </section>

          <section className="detail-section flight-detail-section">
            <div className="section-title">Resources</div>
            <div className="flight-detail-resource-list">
              <div className="flight-detail-resource">
                <span className="flight-detail-resource-label">Tail</span>
                <span className="flight-detail-resource-value">{flight?.aircraft_id}</span>
              </div>
              <div className="flight-detail-resource">
                <span className="flight-detail-resource-label">Crew</span>
                <span className="flight-detail-resource-value">
                  Capt {flight?.captain_id} / FO {flight?.first_officer_id}
                </span>
              </div>
            </div>
          </section>

          {flight?.active_alerts && flight.active_alerts.length > 0 && (
            <section className="detail-section flight-detail-section">
              <div className="section-title">Active Alerts ({flight.active_alerts.length})</div>
              <div className="flight-detail-alerts">
                {flight.active_alerts.map((a) => (
                  <div key={a.id} className={`flight-detail-alert alert-${a.severity.toLowerCase()}`}>
                    <div className="flight-detail-alert-title">{a.title}</div>
                    <div className="flight-detail-alert-msg">{a.message}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="detail-section flight-detail-section">
            <div className="section-title">Operational Guidance</div>
            <div className="flight-detail-insight">
              <div className="flight-detail-insight-title">AI Layer</div>
              <div className="flight-detail-insight-body">
                {flight?.status === 'DELAYED'
                  ? 'Predicted delay pressure remains elevated. Re-evaluate release timing and downstream gate impact.'
                  : 'No active conflict detected. Release path remains nominal pending final checks.'}
              </div>
            </div>
          </section>

          <div className="panel-actions flight-detail-actions">
            <button className="btn btn-primary" onClick={() => release.mutate()} disabled={release.isPending || !flight || flight.status === 'RELEASED'} type="button">
              RELEASE FLIGHT
            </button>
            <button className="btn btn-ghost" type="button">
              AMEND PLAN
            </button>
            <button className="btn btn-ghost" type="button">
              REASSIGN CREW
            </button>
            <button className="btn btn-danger" type="button">
              CANCEL
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
