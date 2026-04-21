import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { GroundServiceTurn, ServiceStatus, ServiceType } from '../../types/station';

const SVC_ABBREV: Record<ServiceType, string> = {
  FUEL:        'Fuel',
  CATERING:    'Catering',
  CLEANING:    'Cleaning',
  PUSHBACK:    'Pushback',
  DEICING:     'De-ice',
  BAGGAGE_IN:  'Bag In',
  BAGGAGE_OUT: 'Bag Out',
  WATER:       'Water',
  LAVATORY:    'Lav',
};

const ALL_SERVICE_TYPES: ServiceType[] = [
  'FUEL', 'CATERING', 'CLEANING', 'PUSHBACK', 'DEICING',
  'BAGGAGE_IN', 'BAGGAGE_OUT', 'WATER', 'LAVATORY',
];

interface EscalationTarget {
  flight_id: string;
  flight_number: string;
  service_type: ServiceType;
  provider?: string;
  status: ServiceStatus;
}

interface Props {
  stationIata: string;
  turns: GroundServiceTurn[];
  onClose: () => void;
}

export default function GroundServicesTable({ stationIata, turns, onClose }: Props) {
  const qc = useQueryClient();
  const [escalation, setEscalation] = useState<EscalationTarget | null>(null);

  const icao = stationIata === 'JFK' ? 'KJFK' : stationIata === 'ORD' ? 'KORD' : `K${stationIata}`;

  const updateService = useMutation({
    mutationFn: ({ flight_id, service_type, status }: { flight_id: string; service_type: string; status: string }) =>
      fetch(`/ops/v1/stations/${icao}/ground-services/${flight_id}/${service_type}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      }).then((r) => r.json()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ground-services', stationIata] }),
  });

  const isClickable = (status: ServiceStatus) => status === 'DELAYED' || status === 'NO_SHOW';

  const handleCellClick = (turn: GroundServiceTurn, svcType: ServiceType, status: ServiceStatus, provider?: string) => {
    if (!isClickable(status)) return;
    setEscalation({ flight_id: turn.flight_id, flight_number: turn.flight_number, service_type: svcType, provider, status });
  };

  const dismissEscalation = () => {
    if (!escalation) return;
    updateService.mutate({
      flight_id: escalation.flight_id,
      service_type: escalation.service_type,
      status: 'IN_PROGRESS',
    });
    setEscalation(null);
  };

  // Determine which service types appear in this station's turns
  const activeTypes = ALL_SERVICE_TYPES.filter((t) =>
    turns.some((turn) => turn.services.some((s) => s.type === t))
  );

  return (
    <div className="gs-panel-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="gs-panel">
        <div className="gs-panel-header">
          <div>
            <h2 className="view-title" style={{ fontSize: 18 }}>Ground Services — {stationIata}</h2>
            <span className="view-subtitle">{turns.length} active turns</span>
          </div>
          <button className="close-btn" style={{ position: 'static', fontSize: 20 }} onClick={onClose}>✕</button>
        </div>

        <div className="gs-panel-content">
          {turns.length === 0 ? (
            <div className="gs-empty">No active turns at {stationIata}</div>
          ) : (
            <div className="gs-matrix-wrap">
              <table className="gs-matrix">
                <thead>
                  <tr>
                    <th>Flight</th>
                    <th>Gate</th>
                    <th>Tail</th>
                    <th>STD</th>
                    {activeTypes.map((t) => (
                      <th key={t}>{SVC_ABBREV[t]}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {turns.map((turn) => (
                    <tr key={turn.flight_id}>
                      <td style={{ fontWeight: 700 }}>{turn.flight_number}</td>
                      <td style={{ fontFamily: 'monospace' }}>{turn.gate_label}</td>
                      <td style={{ fontFamily: 'monospace', color: 'var(--text-muted)' }}>{turn.tail_number}</td>
                      <td style={{ color: 'var(--text-muted)' }}>{turn.std.slice(11, 16)}Z</td>
                      {activeTypes.map((svcType) => {
                        const svc = turn.services.find((s) => s.type === svcType);
                        if (!svc) return <td key={svcType} style={{ color: 'var(--text-muted)', textAlign: 'center', fontSize: 12 }}>—</td>;
                        const cls = svc.status.toLowerCase().replace('_', '_');
                        const clickable = isClickable(svc.status);
                        return (
                          <td key={svcType} style={{ textAlign: 'center' }}>
                            <span
                              className={`gs-cell ${cls} ${clickable ? 'clickable' : ''}`}
                              onClick={() => handleCellClick(turn, svcType, svc.status, svc.provider)}
                              title={clickable ? 'Click to escalate / contact provider' : svc.provider ?? ''}
                            >
                              {svc.status.replace('_', ' ')}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Escalation panel */}
          {escalation && (
            <div className="escalation-panel">
              <div className="escalation-title">
                Escalation — {SVC_ABBREV[escalation.service_type]} on {escalation.flight_number}
              </div>
              <p className="escalation-body">
                Service status is <strong style={{ color: escalation.status === 'NO_SHOW' ? 'var(--danger)' : 'var(--warning)' }}>{escalation.status.replace('_', ' ')}</strong>.
                {escalation.provider && <> Provider: <strong>{escalation.provider}</strong>.</>}
                {' '}Escalating will mark the service as In Progress and notify the provider.
              </p>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={dismissEscalation}
                  disabled={updateService.isPending}
                >
                  {updateService.isPending ? 'Escalating…' : 'Escalate & Mark In Progress'}
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => setEscalation(null)}>
                  Dismiss
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
