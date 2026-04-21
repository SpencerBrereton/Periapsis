export type DutyStatus = 'ON_DUTY' | 'OFF_DUTY' | 'RESERVE';

export interface CrewMember {
  id: string;
  name: string;
  employee_number: string;
  base: string;
  category: 'CA' | 'FO';
  type_rating: string;
  fdp_start_utc: string | null;
  fdp_limit_hrs: number;
  rest_required_hrs: number;
  duty_status: DutyStatus;
  qualifications_current: boolean;
}
