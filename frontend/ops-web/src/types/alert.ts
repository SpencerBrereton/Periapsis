export type AlertSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type AlertStatus = 'NEW' | 'ACKNOWLEDGED' | 'ESCALATED' | 'SNOOZED';
export type EntityType = 'flight' | 'crew' | 'aircraft' | 'station' | 'notam' | 'gate' | 'pairing';

export interface Alert {
  id: string;
  severity: AlertSeverity;
  status: AlertStatus;
  type: string;
  title: string;
  message: string;
  rationale: string;
  entity_type: EntityType;
  entity_id: string;
  created_utc: string;
  agent_id: string;
  priority_score: number;
  root_cause_event_id?: string;
  snooze_until?: string;
}
