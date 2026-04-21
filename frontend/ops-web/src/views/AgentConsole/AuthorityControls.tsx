import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AuthorityMode } from '../../types/agent';

interface AuthorityControlsProps {
  agentId: string;
  currentMode: AuthorityMode;
}

const MODES: { mode: AuthorityMode; label: string; desc: string }[] = [
  { mode: 'ADVISORY', label: 'Advisory Mode', desc: 'Agent surfaces insights without executing writes.' },
  { mode: 'AGENTIC', label: 'Agentic Mode', desc: 'Agent proposes multi-entity actions requiring approval.' },
  { mode: 'AUTONOMOUS', label: 'Autonomous Mode', desc: 'Agent acts within scoped guardrails; logs everything.' }
];

export const AuthorityControls: React.FC<AuthorityControlsProps> = ({ agentId, currentMode }) => {
  const qc = useQueryClient();
  const [showConfirm, setShowConfirm] = useState<AuthorityMode | null>(null);

  const mutation = useMutation({
    mutationFn: (mode: AuthorityMode) => 
      fetch(`/agents/v1/agents/${agentId}/authority-mode`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ authority_mode: mode })
      }).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['agents'] });
      setShowConfirm(null);
    }
  });

  return (
    <div className="authority-toggle-group">
      {MODES.map(item => (
        <button 
          key={item.mode}
          className={`auth-btn ${currentMode === item.mode ? 'active' : ''}`}
          onClick={() => currentMode !== item.mode && setShowConfirm(item.mode)}
        >
          <span className="auth-btn-label">{item.label}</span>
          <span className="auth-btn-desc">{item.desc}</span>
        </button>
      ))}

      {showConfirm && (
        <div className="modal-overlay" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-content" style={{ padding: '1.5rem', width: '400px' }}>
            <h3 style={{ margin: '0 0 1rem 0' }}>Confirm Authority Change</h3>
            <p style={{ fontSize: '0.9rem', marginBottom: '1.5rem' }}>
              Are you sure you want to transition this agent to <strong>{showConfirm}</strong> authority? 
              {showConfirm === 'AUTONOMOUS' && " This gives the agent direct write access to operational data within its domain."}
            </p>
            <div className="btn-group" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-outline btn-sm" onClick={() => setShowConfirm(null)}>Cancel</button>
              <button 
                className="btn btn-primary btn-sm" 
                onClick={() => mutation.mutate(showConfirm)}
                disabled={mutation.isPending}
              >
                {mutation.isPending ? 'Updating...' : 'Confirm Change'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
