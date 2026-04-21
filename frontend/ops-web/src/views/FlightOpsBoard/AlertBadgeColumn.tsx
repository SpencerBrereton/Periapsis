import { useMemo } from 'react';
import type { Alert, AlertSeverity } from '../../types/alert';

const SEV_SCORE: Record<AlertSeverity, number> = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

const SEV_COLOR: Record<AlertSeverity, string> = {
  CRITICAL: 'var(--danger)',
  HIGH: '#fbbf24', // Amber
  MEDIUM: '#fde047', // Yellow
  LOW: '#94a3b8', // Grey
};

export default function AlertBadgeColumn({ alerts }: { alerts?: Alert[] }) {
  if (!alerts || alerts.length === 0) return null;

  const highestSeverity = useMemo(() => {
    let top: AlertSeverity = 'LOW';
    let max = 0;
    for (const a of alerts) {
      if (SEV_SCORE[a.severity] > max) {
        max = SEV_SCORE[a.severity];
        top = a.severity;
      }
    }
    return top;
  }, [alerts]);

  return (
    <div 
      className="alert-dot-badge" 
      style={{ 
        background: SEV_COLOR[highestSeverity],
        boxShadow: `0 0 6px ${SEV_COLOR[highestSeverity]}`
      }}
      title={`${alerts.length} active alerts (Max: ${highestSeverity})`}
    >
      {alerts.length}
    </div>
  );
}
