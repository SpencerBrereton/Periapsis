export type GateStatus = 'AVAILABLE' | 'OCCUPIED' | 'CONFLICT' | 'MAINTENANCE';
export type ServiceStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETE' | 'DELAYED' | 'NO_SHOW';
export type ServiceType =
  | 'FUEL'
  | 'CATERING'
  | 'CLEANING'
  | 'PUSHBACK'
  | 'DEICING'
  | 'BAGGAGE_IN'
  | 'BAGGAGE_OUT'
  | 'WATER'
  | 'LAVATORY';

export interface TurnService {
  type: ServiceType;
  label: string;
  status: ServiceStatus;
  provider?: string;
  eta_utc?: string | null;
}

export interface Gate {
  id: string;
  label: string;
  status: GateStatus;
  aircraft_id: string | null;
  tail_number: string | null;
  inbound_flight_id: string | null;
  inbound_etd: string | null;
  outbound_flight_id: string | null;
  outbound_std: string | null;
  gate_ready_utc: string | null;
  services: TurnService[];
}

export interface IrropsImpact {
  domain: 'crew' | 'dispatch';
  description: string;
  entity_ids: string[];
}

export interface IrropsProposedGateChange {
  flight_id: string;
  current_gate: string;
  proposed_gate: string;
}

export interface IrropsProposal {
  id: string;
  type: string;
  title: string;
  summary: string;
  disruption_summary: string;
  impacts: IrropsImpact[];
  proposed_gate_change: IrropsProposedGateChange | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  proposed_at_utc: string;
  expires_at_utc: string;
}

export interface Station {
  id: string;
  icao: string;
  iata: string;
  name: string;
  city: string;
  timezone: string;
  hub: boolean;
  gates: Gate[];
  irrops_proposal?: IrropsProposal;
}

export interface GroundServiceTurn {
  flight_id: string;
  flight_number: string;
  gate_label: string;
  tail_number: string;
  std: string;
  services: TurnService[];
}

export interface DelayCode {
  code: string;
  category: string;
  description: string;
  responsible_party: string;
}
