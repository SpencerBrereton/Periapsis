import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Proposal } from '../../types/agent';

interface ProposalCardProps {
  proposal: Proposal;
  onRejectRequested: () => void;
  onModifyRequested: () => void;
}

const calcTimeLeft = (expiresAt: string): string => {
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return 'EXPIRED';
  const m = Math.floor(diff / 1000 / 60);
  const s = Math.floor((diff / 1000) % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
};

export const ProposalCard: React.FC<ProposalCardProps> = ({ proposal, onRejectRequested, onModifyRequested }) => {
  const qc = useQueryClient();
  const [timeLeft, setTimeLeft] = useState(() => calcTimeLeft(proposal.expires_at));

  useEffect(() => {
    const timer = setInterval(() => {
      const next = calcTimeLeft(proposal.expires_at);
      setTimeLeft(next);
      if (next === 'EXPIRED') clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [proposal.expires_at]);

  const approveMutation = useMutation({
    mutationFn: () => fetch(`/agents/v1/proposals/${proposal.id}/approve`, { method: 'POST' }).then(r => r.json()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['agents'] })
  });

  return (
    <div className="proposal-card">
      <div className="proposal-header">{proposal.header}</div>
      <div className="proposal-summary">{proposal.summary}</div>
      
      <div className="proposal-entities">
        {proposal.affected_entities.map(e => (
          <span key={e} className="entity-chip">{e}</span>
        ))}
      </div>

      <div className="panel-section-title">Rationale</div>
      <div className="proposal-rationale">{proposal.rationale}</div>

      {proposal.alternatives.length > 0 && (
        <>
          <div className="panel-section-title">Alternatives Considered</div>
          <ul style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem', paddingLeft: '1.2rem' }}>
            {proposal.alternatives.map((alt, i) => <li key={i}>{alt}</li>)}
          </ul>
        </>
      )}

      <div className="panel-section-title">Constraint Validation</div>
      <div className="proposal-constraints">
        {proposal.constraint_check_results.map((res, i) => (
          <div key={i} className="constraint-line">
            <span className={res.passed ? 'constraint-icon-pass' : 'constraint-icon-fail'}>
              {res.passed ? '✓' : '✗'}
            </span>
            <span style={{ fontWeight: 500 }}>{res.rule}</span>
            {res.message && <span style={{ opacity: 0.6 }}>— {res.message}</span>}
          </div>
        ))}
      </div>

      <div className="proposal-footer">
        <div className="expiry-countdown">
          EXPIRES IN: <span style={{ color: timeLeft === 'EXPIRED' ? '#ef4444' : '#fbbf24' }}>{timeLeft}</span>
        </div>
        <div className="btn-group">
          <button className="btn btn-outline btn-sm" onClick={onModifyRequested}>Modify</button>
          <button className="btn btn-outline btn-sm" onClick={onRejectRequested}>Reject</button>
          <button 
            className="btn btn-primary btn-sm" 
            onClick={() => approveMutation.mutate()}
            disabled={approveMutation.isPending}
          >
            {approveMutation.isPending ? 'Approving...' : 'Approve'}
          </button>
        </div>
      </div>
    </div>
  );
};
