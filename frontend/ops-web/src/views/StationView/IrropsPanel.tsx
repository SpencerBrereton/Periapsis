import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { IrropsProposal } from '../../types/station';

interface Props {
  proposal: IrropsProposal;
  stationIata: string;
  onDismiss: () => void;
}

const calcTimeLeft = (expiresAt: string): string => {
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return 'EXPIRED';
  const m = Math.floor(diff / 1000 / 60);
  const s = Math.floor((diff / 1000) % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
};

export default function IrropsPanel({ proposal, stationIata, onDismiss }: Props) {
  const qc = useQueryClient();
  const [showModify, setShowModify] = useState(false);
  const [modifyNotes, setModifyNotes] = useState('');
  const [timeLeft] = useState(() => calcTimeLeft(proposal.expires_at_utc));

  const icao = stationIata === 'JFK' ? 'KJFK' : stationIata === 'ORD' ? 'KORD' : `K${stationIata}`;

  const approve = useMutation({
    mutationFn: () =>
      fetch(`/ops/v1/stations/${icao}/irrops/${proposal.id}/approve`, { method: 'POST' }).then((r) => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['station', stationIata] });
      onDismiss();
    },
  });

  const reject = useMutation({
    mutationFn: () =>
      fetch(`/ops/v1/stations/${icao}/irrops/${proposal.id}/reject`, { method: 'POST' }).then((r) => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['station', stationIata] });
      onDismiss();
    },
  });

  const modify = useMutation({
    mutationFn: () =>
      fetch(`/ops/v1/stations/${icao}/irrops/${proposal.id}/modify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modification_notes: modifyNotes }),
      }).then((r) => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['station', stationIata] });
      onDismiss();
    },
  });

  const isPending = approve.isPending || reject.isPending || modify.isPending;

  return (
    <div className="irrops-panel">
      {/* Header */}
      <div className="irrops-panel-header">
        <span className="irrops-badge">IRROPS</span>
        <span className="irrops-title">{proposal.title}</span>
        <span style={{ fontSize: 12, color: timeLeft === 'EXPIRED' ? 'var(--danger)' : 'var(--warning)', fontWeight: 700 }}>
          {timeLeft === 'EXPIRED' ? 'EXPIRED' : `Expires ${timeLeft}`}
        </span>
      </div>

      <p className="irrops-summary">{proposal.summary}</p>

      {/* Disruption detail */}
      <div className="irrops-disruption">{proposal.disruption_summary}</div>

      {/* Cross-domain impacts */}
      {proposal.impacts.length > 0 && (
        <div className="irrops-impacts">
          {proposal.impacts.map((impact, i) => (
            <div key={i} className={`impact-item ${impact.domain}`}>
              <div className="impact-domain">{impact.domain === 'crew' ? 'Crew Impact' : 'Dispatch Impact'}</div>
              <div>{impact.description}</div>
              <div className="impact-entities">
                {impact.entity_ids.map((id) => (
                  <span key={id} className="entity-chip-sm">{id}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Proposed gate change */}
      {proposal.proposed_gate_change && (
        <div className="irrops-gate-change">
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Proposed gate change for {proposal.proposed_gate_change.flight_id}:</span>
          <span className="gate-chip current">{proposal.proposed_gate_change.current_gate}</span>
          <span className="gate-change-arrow">→</span>
          <span className="gate-chip proposed">{proposal.proposed_gate_change.proposed_gate}</span>
          <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-muted)' }}>Agent suggested</span>
        </div>
      )}

      {/* Modify modal (inline) */}
      {showModify && (
        <div style={{ marginBottom: 16 }}>
          <label className="form-label" style={{ marginBottom: 6, display: 'block' }}>Modification request</label>
          <textarea
            className="form-textarea"
            value={modifyNotes}
            onChange={(e) => setModifyNotes(e.target.value)}
            placeholder="Describe the modification needed..."
            rows={3}
          />
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="btn btn-primary btn-sm" onClick={() => modify.mutate()} disabled={!modifyNotes.trim() || isPending}>
              Submit modification
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => setShowModify(false)}>Cancel</button>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="irrops-actions">
        <button className="btn btn-primary" onClick={() => approve.mutate()} disabled={isPending}>
          {approve.isPending ? 'Approving…' : 'Approve'}
        </button>
        {!showModify && (
          <button className="btn-warning" onClick={() => setShowModify(true)} disabled={isPending}>
            Modify
          </button>
        )}
        <button className="btn btn-ghost" onClick={() => reject.mutate()} disabled={isPending}>
          {reject.isPending ? 'Rejecting…' : 'Reject'}
        </button>
        <button className="btn btn-ghost" style={{ marginLeft: 'auto' }} onClick={onDismiss}>
          Dismiss
        </button>
      </div>
    </div>
  );
}
