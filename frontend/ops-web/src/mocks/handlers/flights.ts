import { http, HttpResponse } from 'msw';
import flights from '../fixtures/flights.json';
import alerts from '../fixtures/alerts.json';
import type { Flight } from '../../types/flight';
import type { Alert } from '../../types/alert';

const flightStore: Flight[] = [...(flights as Flight[])];

export const flightHandlers = [
  // ── platform/v1 ───────────────────────────────────────────
  
  // GET /platform/v1/flights
  http.get('/platform/v1/flights', ({ request }) => {
    const url = new URL(request.url);
    const tail = url.searchParams.get('tail_number');
    let result = flightStore;
    if (tail) {
      result = result.filter(f => f.aircraft_id === tail || f.id === tail); // Adjust based on how aircraft_id is stored
    }
    return HttpResponse.json(result);
  }),

  // GET /platform/v1/flights/:id
  http.get('/platform/v1/flights/:id', ({ params }) => {
    const flight = flightStore.find((f) => f.id === params.id);
    if (!flight) return new HttpResponse(null, { status: 404 });
    
    // Enrich with alerts for the detail panel
    const associatedAlerts = (alerts as Alert[]).filter(
      a => a.entity_type === 'flight' && a.entity_id === params.id
    );

    return HttpResponse.json({
      ...flight,
      active_alerts: associatedAlerts
    });
  }),

  // ── dispatch/v1 ───────────────────────────────────────────

  // POST /dispatch/v1/flights/:id/release
  http.post('/dispatch/v1/flights/:id/release', async ({ params }) => {
    const idx = flightStore.findIndex((f) => f.id === params.id);
    if (idx === -1) return new HttpResponse(null, { status: 404 });
    
    flightStore[idx] = { 
      ...flightStore[idx], 
      status: 'RELEASED', 
      release_version: (flightStore[idx].release_version || 0) + 1 
    };
    
    return HttpResponse.json(flightStore[idx]);
  }),

  // PATCH /dispatch/v1/flights/:id/state
  http.patch('/dispatch/v1/flights/:id/state', async ({ params, request }) => {
    const body = (await request.json()) as { status: Flight['status'] };
    const idx = flightStore.findIndex((f) => f.id === params.id);
    if (idx === -1) return new HttpResponse(null, { status: 404 });

    flightStore[idx] = { 
      ...flightStore[idx], 
      status: body.status,
      release_version: (flightStore[idx].release_version || 0) + 1 
    };
    
    return HttpResponse.json(flightStore[idx]);
  }),

  // ── Backward compatibility for existing simple tests ───────
  http.get('/api/flights', () => HttpResponse.json(flightStore)),
  http.get('/api/flights/:id', ({ params }) => HttpResponse.json(flightStore.find(f => f.id === params.id))),
];
