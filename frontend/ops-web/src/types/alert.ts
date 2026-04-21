export type AlertSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface Alert {
  id: string;
  severity: AlertSeverity;
  type: string;
  title: string;
  message: string;
  entity_type: string;
  entity_id: string;
  created_utc: string;
  acknowledged: boolean;
  agent_id: string;
}
