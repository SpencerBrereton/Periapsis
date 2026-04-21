import { http, HttpResponse } from 'msw';
import alertsFixture from '../fixtures/alerts.json';
import type { Alert, AlertStatus } from '../../types/alert';

let alertStore: Alert[] = [...(alertsFixture as Alert[])];

export const alertHandlers = [
  // GET /platform/v1/alerts
  http.get('/platform/v1/alerts', ({ request }) => {
    const url = new URL(request.url);
    const severity = url.searchParams.get('severity');
    const status = url.searchParams.get('status');
    
    // Simulate escalation: if a CRITICAL alert is NEW and > 2 mins old, escalate it
    const now = new Date();
    alertStore = alertStore.map(a => {
      if (a.severity === 'CRITICAL' && a.status === 'NEW') {
        const created = new Date(a.created_utc);
        const ageSecs = (now.getTime() - created.getTime()) / 1000;
        if (ageSecs > 120) {
          return { ...a, status: 'ESCALATED' as AlertStatus };
        }
      }
      return a;
    });

    let result = [...alertStore];
    
    if (severity) {
      result = result.filter((a) => a.severity === severity);
    }
    
    if (status) {
      result = result.filter((a) => a.status === status);
    }
    
    // Sort by priority_score descending
    result.sort((a, b) => b.priority_score - a.priority_score);
    
    return HttpResponse.json(result);
  }),

  // PATCH /platform/v1/alerts/:id/acknowledge
  http.patch('/platform/v1/alerts/:id/acknowledge', ({ params }) => {
    const idx = alertStore.findIndex((a) => a.id === params.id);
    if (idx === -1) return new HttpResponse(null, { status: 404 });
    
    alertStore[idx] = { 
      ...alertStore[idx], 
      status: 'ACKNOWLEDGED' 
    };
    
    return HttpResponse.json(alertStore[idx]);
  }),

  // PATCH /platform/v1/alerts/:id/snooze
  http.patch('/platform/v1/alerts/:id/snooze', async ({ params, request }) => {
    const idx = alertStore.findIndex((a) => a.id === params.id);
    if (idx === -1) return new HttpResponse(null, { status: 404 });
    
    const body = await request.json() as { snooze_until: string };
    
    alertStore[idx] = { 
      ...alertStore[idx], 
      status: 'SNOOZED',
      snooze_until: body.snooze_until
    };
    
    return HttpResponse.json(alertStore[idx]);
  }),

  // DELETE /platform/v1/alerts/:id (Optional cleanup)
  http.delete('/platform/v1/alerts/:id', ({ params }) => {
    const idx = alertStore.findIndex((a) => a.id === params.id);
    if (idx === -1) return new HttpResponse(null, { status: 404 });
    alertStore.splice(idx, 1);
    return new HttpResponse(null, { status: 204 });
  }),
];
