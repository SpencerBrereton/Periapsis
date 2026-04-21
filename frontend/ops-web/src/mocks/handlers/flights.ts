import { http, HttpResponse } from 'msw';
import flights from '../fixtures/flights.json';
import type { Flight } from '../../types/flight';

const flightStore: Flight[] = [...(flights as Flight[])];

export const flightHandlers = [
  // GET /api/flights — list all
  http.get('/api/flights', ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const origin = url.searchParams.get('origin');
    let result = flightStore;
    if (status) result = result.filter((f) => f.status === status);
    if (origin) result = result.filter((f) => f.origin === origin);
    return HttpResponse.json(result);
  }),

  // GET /api/flights/:id
  http.get('/api/flights/:id', ({ params }) => {
    const flight = flightStore.find((f) => f.id === params.id);
    if (!flight) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json(flight);
  }),

  // PATCH /api/flights/:id/status
  http.patch('/api/flights/:id/status', async ({ params, request }) => {
    const body = (await request.json()) as { status: string; release_version: number };
    const idx = flightStore.findIndex((f) => f.id === params.id);
    if (idx === -1) return new HttpResponse(null, { status: 404 });
    const flight = flightStore[idx];
    // Optimistic concurrency check
    if (flight.release_version !== body.release_version) {
      return HttpResponse.json({ error: 'Version conflict' }, { status: 409 });
    }
    flightStore[idx] = { ...flight, status: body.status as Flight['status'], release_version: flight.release_version + 1 };
    return HttpResponse.json(flightStore[idx]);
  }),

  // POST /api/flights/:id/release
  http.post('/api/flights/:id/release', async ({ params }) => {
    const idx = flightStore.findIndex((f) => f.id === params.id);
    if (idx === -1) return new HttpResponse(null, { status: 404 });
    const flight = flightStore[idx];
    if (flight.status !== 'FILED') {
      return HttpResponse.json({ error: 'Flight must be in FILED state to release' }, { status: 422 });
    }
    flightStore[idx] = { ...flight, status: 'RELEASED', release_version: flight.release_version + 1 };
    return HttpResponse.json(flightStore[idx]);
  }),
];
