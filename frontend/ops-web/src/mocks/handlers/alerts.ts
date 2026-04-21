import { http, HttpResponse } from 'msw';
import alertsFixture from '../fixtures/alerts.json';
import type { Alert } from '../../types/alert';

const alertStore: Alert[] = [...(alertsFixture as Alert[])];

export const alertHandlers = [
  // GET /api/alerts
  http.get('/api/alerts', ({ request }) => {
    const url = new URL(request.url);
    const severity = url.searchParams.get('severity');
    const acknowledged = url.searchParams.get('acknowledged');
    let result = alertStore;
    if (severity) result = result.filter((a) => a.severity === severity);
    if (acknowledged !== null) {
      const ack = acknowledged === 'true';
      result = result.filter((a) => a.acknowledged === ack);
    }
    return HttpResponse.json(result);
  }),

  // POST /api/alerts/:id/acknowledge
  http.post('/api/alerts/:id/acknowledge', ({ params }) => {
    const idx = alertStore.findIndex((a) => a.id === params.id);
    if (idx === -1) return new HttpResponse(null, { status: 404 });
    alertStore[idx] = { ...alertStore[idx], acknowledged: true };
    return HttpResponse.json(alertStore[idx]);
  }),

  // DELETE /api/alerts/:id
  http.delete('/api/alerts/:id', ({ params }) => {
    const idx = alertStore.findIndex((a) => a.id === params.id);
    if (idx === -1) return new HttpResponse(null, { status: 404 });
    alertStore.splice(idx, 1);
    return new HttpResponse(null, { status: 204 });
  }),
];
