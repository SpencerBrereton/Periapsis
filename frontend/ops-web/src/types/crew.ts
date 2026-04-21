export type DutyStatus = 'ON_DUTY' | 'OFF_DUTY' | 'RESERVE';
export type CrewRole = 'FLIGHT_DECK' | 'CABIN';
export type BlockType = 'REST' | 'DUTY' | 'FLIGHT' | 'RESERVE';

export interface DutyBlock {
  id: string;
  type: BlockType;
  startTime: string;
  endTime: string;
  status?: string; // For flight blocks: 'ON_TIME', 'DELAYED', etc.
  origin?: string;
  destination?: string;
  flightNumber?: string;
}

export interface CrewLimits {
  '24h': number;
  '7d': number;
  '28d': number;
  '365h': number; // Usually 1000h per year, so 365d is a better key
}

export interface CrewMember {
  id: string;
  name: string;
  employee_number: string;
  base: string;
  role: CrewRole;
  category: 'CA' | 'FO' | 'FA';
  type_rating: string;
  fdp_start_utc: string | null;
  fdp_limit_hrs: number;
  rest_required_hrs: number;
  duty_status: DutyStatus;
  qualifications_current: boolean;
  limits: CrewLimits;
  actuals: CrewLimits;
  blocks: DutyBlock[];
}
