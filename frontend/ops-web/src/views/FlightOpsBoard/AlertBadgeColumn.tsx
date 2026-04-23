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

  let highestSeverity: AlertSeverity = 'LOW';
  let max = 0;
  for (const alert of alerts) {
    if (SEV_SCORE[alert.severity] > max) {
      max = SEV_SCORE[alert.severity];
      highestSeverity = alert.severity;
    }
  }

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
