import { http, HttpResponse } from 'msw';
import crew from '../fixtures/crew.json';
import type { CrewMember } from '../../types/crew';

const crewStore: CrewMember[] = [...(crew as CrewMember[])];

export const crewHandlers = [
  // GET /api/crew
  http.get('/api/crew', ({ request }) => {
    const url = new URL(request.url);
    const base = url.searchParams.get('base');
    const duty_status = url.searchParams.get('duty_status');
    let result = crewStore;
    if (base) result = result.filter((c) => c.base === base);
    if (duty_status) result = result.filter((c) => c.duty_status === duty_status);
    return HttpResponse.json(result);
  }),

  // GET /api/crew/:id
  http.get('/api/crew/:id', ({ params }) => {
    const member = crewStore.find((c) => c.id === params.id);
    if (!member) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json(member);
  }),

  // PATCH /api/crew/:id/duty-status
  http.patch('/api/crew/:id/duty-status', async ({ params, request }) => {
    const body = (await request.json()) as { duty_status: string };
    const idx = crewStore.findIndex((c) => c.id === params.id);
    if (idx === -1) return new HttpResponse(null, { status: 404 });
    crewStore[idx] = { ...crewStore[idx], duty_status: body.duty_status as CrewMember['duty_status'] };
    return HttpResponse.json(crewStore[idx]);
  }),

  // GET /api/crew/:id/legality
  http.get('/api/crew/:id/legality', ({ params }) => {
    const member = crewStore.find((c) => c.id === params.id);
    if (!member) return new HttpResponse(null, { status: 404 });
    const fdpElapsed = member.fdp_start_utc
      ? (Date.now() - new Date(member.fdp_start_utc).getTime()) / 3_600_000
      : 0;
    return HttpResponse.json({
      crew_id: member.id,
      fdp_elapsed_hrs: Math.round(fdpElapsed * 100) / 100,
      fdp_limit_hrs: member.fdp_limit_hrs,
      within_limits: fdpElapsed < member.fdp_limit_hrs,
      qualifications_current: member.qualifications_current,
    });
  }),
];
