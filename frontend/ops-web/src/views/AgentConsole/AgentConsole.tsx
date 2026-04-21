import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useOpsStore } from '../../store/useOpsStore';
import type { AgentState, AgentStatus, AuthorityMode } from '../../types/agent';
import { ProposalCard } from './ProposalCard';
import { ActivityLog } from './ActivityLog';
import { CommandInterface } from './CommandInterface';
import { AuthorityControls } from './AuthorityControls';
import './AgentConsole.css';

const REJECT_CATEGORIES = [
  'Operational Impossibility',
  'Cost Inefficiency',
  'Safety Limit Conflict',
  'Regulatory Breach',
  'Operator Preference',
  'Insufficient Rationale'
];

export default function AgentConsole() {
  const qc = useQueryClient();
  const { agentStates, setAgentStates } = useOpsStore();
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null);
  
  // Modal states
  const [rejectingProposalId, setRejectingProposalId] = useState<string | null>(null);
  const [modifyingProposalId, setModifyingProposalId] = useState<string | null>(null);
  const [rejectCategory, setRejectCategory] = useState('');
  const [rejectNote, setRejectNote] = useState('');

  const { data: agents, isLoading } = useQuery({
    queryKey: ['agents'],
    queryFn: () => fetch('/agents/v1/agents').then(r => r.json() as Promise<AgentState[]>),
    refetchInterval: 10000 // Poll for state changes
  });

  useEffect(() => {
    if (agents) {
      setAgentStates(agents);
      if (!activeAgentId && agents.length > 0) {
        setActiveAgentId(agents[0].id);
      }
    }
  }, [agents, setAgentStates, activeAgentId]);

  const activeAgent = agentStates.find(a => a.id === activeAgentId);

  const rejectMutation = useMutation({
    mutationFn: (data: { id: string; category: string; note: string }) => 
      fetch(`/agents/v1/proposals/${data.id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: data.category, note: data.note })
      }).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['agents'] });
      setRejectingProposalId(null);
      setRejectNote('');
    }
  });

  const modifyMutation = useMutation({
    mutationFn: (data: { id: string; modified: any }) => 
      fetch(`/agents/v1/proposals/${data.id}/modify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data.modified)
      }).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['agents'] });
      setModifyingProposalId(null);
    }
  });

  if (isLoading && !agentStates.length) {
    return <div className="view-container">Loading agents...</div>;
  }

  return (
    <div className="agent-console">
      <div className="agent-tabs">
        {agentStates.map(agent => (
          <button 
            key={agent.id}
            className={`agent-tab-btn ${activeAgentId === agent.id ? 'active' : ''}`}
            onClick={() => setActiveAgentId(agent.id)}
          >
            <span className={`agent-status-badge status-${agent.status.toLowerCase()}`} />
            {agent.name}
            {agent.status === 'AWAITING_APPROVAL' && (
              <span className="badge badge-orange" style={{ marginLeft: '4px', fontSize: '0.6rem' }}>!</span>
            )}
          </button>
        ))}
      </div>

      {activeAgent && (
        <div className="agent-content">
          {/* LEFT PANEL */}
          <div className="agent-left-panel">
            <div className="panel-section-title">Current Objective</div>
            {activeAgent.current_task ? (
              <div className="task-card">
                <div className="task-description">{activeAgent.current_task.description}</div>
                <div className="task-meta">
                  <span className={`authority-badge badge-${activeAgent.current_task.authority_mode.toLowerCase()}`}>
                    {activeAgent.current_task.authority_mode}
                  </span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Started {new Date(activeAgent.current_task.start_time).toLocaleTimeString()}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '4px', marginTop: '12px' }}>
                  {activeAgent.current_task.affected_entities.map(e => <span key={e} className="entity-chip">{e}</span>)}
                </div>
              </div>
            ) : (
              <div className="task-card" style={{ opacity: 0.5, fontStyle: 'italic' }}>
                Agent is currently idle. Monitoring event streams...
              </div>
            )}

            <div className="panel-section-title">Authority Configuration</div>
            <AuthorityControls agentId={activeAgent.id} currentMode={activeAgent.authority_mode} />
          </div>

          {/* CENTER PANEL */}
          <div className="agent-center-panel">
            {activeAgent.proposal && (
              <>
                <div className="panel-section-title">Action Required</div>
                <ProposalCard 
                  proposal={activeAgent.proposal} 
                  onRejectRequested={() => setRejectingProposalId(activeAgent.proposal!.id)}
                  onModifyRequested={() => setModifyingProposalId(activeAgent.proposal!.id)}
                />
              </>
            )}

            <div className="panel-section-title">Recent Activity Log</div>
            <ActivityLog agentId={activeAgent.id} />
          </div>

          {/* RIGHT PANEL */}
          <div className="agent-right-panel">
            <CommandInterface agentId={activeAgent.id} />
            
            <div className="panel-section-title" style={{ marginTop: '2rem' }}>Agent Capabilities</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              <ul style={{ paddingLeft: '1.2rem' }}>
                <li>Domain: {activeAgent.domain}</li>
                <li>Write Auth: {activeAgent.authority_mode !== 'ADVISORY' ? 'ENABLED' : 'DISABLED'}</li>
                <li>Audit Logs: PERMANENT</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* REJECT MODAL */}
      {rejectingProposalId && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h2 className="panel-section-title" style={{ fontSize: '1.2rem', color: 'var(--text-bright)' }}>Reject Proposal</h2>
            <div className="form-group">
              <label className="form-label" htmlFor="reject-category-select">Category</label>
              <select 
                id="reject-category-select"
                className="form-select" 
                value={rejectCategory} 
                onChange={e => setRejectCategory(e.target.value)}
              >
                <option value="" disabled>Select a category...</option>
                {REJECT_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Reasoning / Feedback</label>
              <textarea 
                className="form-input" 
                style={{ height: '100px', resize: 'none' }}
                placeholder="Why is this proposal being rejected? Feed this back to the agent engine..."
                value={rejectNote}
                onChange={e => setRejectNote(e.target.value)}
              />
            </div>
            <div className="btn-group" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-outline" onClick={() => setRejectingProposalId(null)}>Cancel</button>
              <button 
                className="btn btn-primary" 
                style={{ background: '#ef4444', borderColor: '#ef4444' }}
                disabled={!rejectCategory || !rejectNote.trim() || rejectMutation.isPending}
                onClick={() => rejectMutation.mutate({ id: rejectingProposalId, category: rejectCategory, note: rejectNote })}
              >
                {rejectMutation.isPending ? 'Processing...' : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODIFY MODAL (Simplified for mock) */}
      {modifyingProposalId && (activeAgent?.proposal) && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h2 className="panel-section-title" style={{ fontSize: '1.2rem', color: 'var(--text-bright)' }}>Modify Proposal</h2>
            <p style={{ fontSize: '0.9rem', marginBottom: '1rem' }}>Editing action for {activeAgent.proposal.header}</p>
            
            <div className="form-group">
              <label className="form-label">Affected Entities (Immutable)</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                {activeAgent.proposal.affected_entities.map(e => <span key={e} className="entity-chip">{e}</span>)}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Proposed Adjustment</label>
              <textarea 
                className="form-input" 
                style={{ height: '100px', resize: 'none' }}
                defaultValue={activeAgent.proposal.summary}
              />
            </div>

            <div className="btn-group" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-outline" onClick={() => setModifyingProposalId(null)}>Cancel</button>
              <button 
                className="btn btn-primary"
                onClick={() => modifyMutation.mutate({ id: modifyingProposalId, modified: { note: 'Manual override' } })}
                disabled={modifyMutation.isPending}
              >
                {modifyMutation.isPending ? 'Processing...' : 'Submit Modification'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
