import React from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ActivityEntry } from '../../types/agent';

interface ActivityLogProps {
  agentId: string;
}

export const ActivityLog: React.FC<ActivityLogProps> = ({ agentId }) => {
  const { data: activities, isLoading } = useQuery({
    queryKey: ['agent-activity', agentId],
    queryFn: () => fetch(`/agents/v1/agents/${agentId}/activity`).then(r => r.json() as Promise<ActivityEntry[]>),
    refetchInterval: 5000
  });

  if (isLoading) return <div>Loading activity...</div>;

  return (
    <div className="activity-list">
      {activities?.map((act) => (
        <div key={act.id} className="activity-item">
          <span className={`activity-type-badge type-${act.type.toLowerCase()}`}>
            {act.type}
          </span>
          <div className="activity-content">
            <div className="activity-summary">{act.summary}</div>
            <div style={{ display: 'flex', gap: '4px', marginBottom: '8px' }}>
              {act.affected_entities.map(e => <span key={e} className="entity-chip">{e}</span>)}
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
              " {act.rationale} "
            </div>
            <div className="activity-meta">
              <span className="activity-time">{new Date(act.timestamp).toLocaleTimeString()}</span>
            </div>
          </div>
        </div>
      ))}
      {(!activities || activities.length === 0) && (
        <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
          No recent activity.
        </div>
      )}
    </div>
  );
};
