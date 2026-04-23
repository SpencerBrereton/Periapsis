import type { Alert } from './alert';

export type FlightStatus =
  | 'SCHEDULED'
  | 'FILED'
  | 'RELEASED'
  | 'DELAYED'
  | 'DEPARTED'
  | 'AIRBORNE'
  | 'LANDED'
  | 'ARRIVED'
  | 'CANCELLED'
  | 'DIVERTED';

export interface Flight {
  id: string;
  flight_number: string;
  origin: string;
  destination: string;
  status: FlightStatus;
  
  scheduled_departure_utc: string;
  estimated_departure_utc: string;
  actual_departure_utc?: string;
  
  scheduled_arrival_utc: string;
  estimated_arrival_utc: string;
  actual_arrival_utc?: string;

  aircraft_id: string;
  captain_id: string;
  first_officer_id: string;
  
  release_version: number;
  delay_minutes?: number;
  delay_code?: string;
  cancel_reason?: string;
  divert_airport?: string;
  
  // OOOI
  actual_out?: string;
  actual_off?: string;
  actual_on?: string;
  actual_in?: string;

  // UI enrichment
  crew_count?: number;
  active_alerts?: Alert[];
}
