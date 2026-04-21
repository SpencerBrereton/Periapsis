export interface Gate {
  id: string;
  label: string;
  occupied: boolean;
  aircraft_id: string | null;
  flight_id: string | null;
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
}
