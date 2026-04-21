export type AircraftStatus =
  | 'SERVICEABLE'
  | 'SERVICEABLE_MEL'
  | 'UNSERVICEABLE_AOG'
  | 'IN_MAINTENANCE';

export interface Aircraft {
  id: string;
  tail_number: string;
  type: string;
  status: AircraftStatus;
  base: string;
  active_mel_count: number;
  aog: boolean;
  aog_reason?: string;
  etr_utc?: string;
  maintenance_type?: string;
  last_technical_release: string | null;
  next_check_due: string | null;
}
