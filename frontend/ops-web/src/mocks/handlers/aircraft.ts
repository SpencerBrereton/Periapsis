import { http, HttpResponse } from 'msw';
import aircraft from '../fixtures/aircraft.json';
import type { Aircraft } from '../../types/aircraft';

const aircraftStore: Aircraft[] = [...(aircraft as Aircraft[])];

export const aircraftHandlers = [
  // GET /api/aircraft
  http.get('/api/aircraft', ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const base = url.searchParams.get('base');
    let result = aircraftStore;
    if (status) result = result.filter((a) => a.status === status);
    if (base) result = result.filter((a) => a.base === base);
    return HttpResponse.json(result);
  }),

  // GET /platform/v1/aircraft
  http.get('/platform/v1/aircraft', () => {
    return HttpResponse.json(aircraftStore);
  }),

  // GET /api/aircraft/:id
  http.get('/api/aircraft/:id', ({ params }) => {
    const ac = aircraftStore.find((a) => a.id === params.id);
    if (!ac) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json(ac);
  }),

  // POST /api/aircraft/:id/mel
  http.post('/api/aircraft/:id/mel', async ({ params, request }) => {
    const body = (await request.json()) as { item: string; category: string; expiry_utc: string };
    const idx = aircraftStore.findIndex((a) => a.id === params.id);
    if (idx === -1) return new HttpResponse(null, { status: 404 });
    aircraftStore[idx] = {
      ...aircraftStore[idx],
      active_mel_count: aircraftStore[idx].active_mel_count + 1,
      status: 'SERVICEABLE_MEL',
    };
    return HttpResponse.json({ mel_id: `mel-${Date.now()}`, ...body, aircraft_id: params.id });
  }),

  // PATCH /api/aircraft/:id/status
  http.patch('/api/aircraft/:id/status', async ({ params, request }) => {
    const body = (await request.json()) as { status: string };
    const idx = aircraftStore.findIndex((a) => a.id === params.id);
    if (idx === -1) return new HttpResponse(null, { status: 404 });
    aircraftStore[idx] = { ...aircraftStore[idx], status: body.status as Aircraft['status'] };
    return HttpResponse.json(aircraftStore[idx]);
  }),
];
