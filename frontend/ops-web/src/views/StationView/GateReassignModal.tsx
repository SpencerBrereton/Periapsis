import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Gate, Station } from '../../types/station';

interface Props {
  station: Station;
  currentGate: Gate;
  suggestedGateLabel: string | null;
  onClose: () => void;
  onSuccess: () => void;
}

interface ConstraintError {
  message: string;
  violated_rules: string[];
}

export default function GateReassignModal({ station, currentGate, suggestedGateLabel, onClose, onSuccess }: Props) {
  const qc = useQueryClient();
  const [selectedGateId, setSelectedGateId] = useState<string | null>(null);
  const [constraintError, setConstraintError] = useState<ConstraintError | null>(null);

  const icao = station.icao;
  const flightId = currentGate.outbound_flight_id ?? currentGate.inbound_flight_id ?? '';

  // Show all non-current, non-maintenance gates so the user can see the constraint violation demo
  const candidateGates = station.gates.filter(
    (g) => g.id !== currentGate.id && g.status !== 'OCCUPIED'
  );

  const assign = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/ops/v1/stations/${icao}/gates/${selectedGateId}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ flight_id: flightId, new_gate_id: selectedGateId }),
      });
      if (!res.ok) {
        const body = await res.json() as { message: string; violated_rules: string[] };
        throw body;
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['station', station.iata] });
      onSuccess();
    },
    onError: (err: ConstraintError) => {
      setConstraintError(err);
    },
  });

  const handleConfirm = () => {
    if (!selectedGateId) return;
    setConstraintError(null);
    assign.mutate();
  };

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal">
        <div className="modal-header">
          <div>
            <div className="modal-title">Reassign Gate</div>
          </div>
          <button className="close-btn" style={{ position: 'static', fontSize: 18 }} onClick={onClose}>✕</button>
        </div>

        <p className="modal-subtitle">
          Current gate: <strong>{currentGate.label}</strong>
          {flightId && <> · Flight: <strong style={{ fontFamily: 'monospace' }}>{flightId}</strong></>}
        </p>

        {candidateGates.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 24 }}>
            No candidate gates available at {station.iata}.
          </p>
        ) : (
          <div className="gate-option-list">
            {candidateGates.map((g) => {
              const isSuggested = g.label === suggestedGateLabel;
              const isSelected = g.id === selectedGateId;
              return (
                <div
                  key={g.id}
                  className={`gate-option ${isSuggested ? 'suggested' : ''} ${isSelected ? 'selected' : ''}`}
                  onClick={() => { setSelectedGateId(g.id); setConstraintError(null); }}
                >
                  <span className={`gate-status-indicator ${g.status.toLowerCase()}`} />
                  <span className="gate-option-label">{g.label}</span>
                  <span className="gate-option-meta">
                    {g.status === 'MAINTENANCE'
                      ? `Maintenance — available ${g.gate_ready_utc ? g.gate_ready_utc.slice(11, 16) + 'Z' : '?'}`
                      : g.status === 'CONFLICT'
                      ? 'Gate conflict'
                      : 'Available'}
                  </span>
                  {isSuggested && (
                    <span className="gate-option-badge agent-tag">Agent suggested</span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {constraintError && (
          <div className="constraint-error">
            <strong>Constraint violation: {constraintError.violated_rules?.join(', ')}</strong>
            <br />
            {constraintError.message}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            onClick={handleConfirm}
            disabled={!selectedGateId || assign.isPending}
          >
            {assign.isPending ? 'Assigning…' : 'Confirm Reassignment'}
          </button>
        </div>
      </div>
    </div>
  );
}
