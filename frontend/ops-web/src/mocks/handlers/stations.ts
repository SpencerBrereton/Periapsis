import { http, HttpResponse } from 'msw';
import stations from '../fixtures/stations.json';
import type { Station } from '../../types/station';

const stationStore: Station[] = [...(stations as Station[])];

export const stationHandlers = [
  // GET /api/stations
  http.get('/api/stations', () => {
    return HttpResponse.json(stationStore);
  }),

  // GET /api/stations/:iata
  http.get('/api/stations/:iata', ({ params }) => {
    const station = stationStore.find((s) => s.iata === params.iata);
    if (!station) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json(station);
  }),

  // PATCH /api/stations/:iata/gates/:gateId — assign aircraft to gate
  http.patch('/api/stations/:iata/gates/:gateId', async ({ params, request }) => {
    const body = (await request.json()) as { aircraft_id: string | null; flight_id: string | null };
    const stationIdx = stationStore.findIndex((s) => s.iata === params.iata);
    if (stationIdx === -1) return new HttpResponse(null, { status: 404 });
    const gateIdx = stationStore[stationIdx].gates.findIndex((g) => g.id === params.gateId);
    if (gateIdx === -1) return new HttpResponse(null, { status: 404 });
    stationStore[stationIdx].gates[gateIdx] = {
      ...stationStore[stationIdx].gates[gateIdx],
      occupied: body.aircraft_id !== null,
      aircraft_id: body.aircraft_id,
      flight_id: body.flight_id,
    };
    return HttpResponse.json(stationStore[stationIdx].gates[gateIdx]);
  }),
];
