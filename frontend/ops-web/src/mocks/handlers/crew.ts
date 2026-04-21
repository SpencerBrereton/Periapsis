import { http, HttpResponse } from 'msw';
import crew from '../fixtures/crew.json';
import type { CrewMember } from '../../types/crew';

const crewStore: CrewMember[] = [...(crew as CrewMember[])];

export const crewHandlers = [
  // GET /platform/v1/crew
  http.get('/platform/v1/crew', () => {
    return HttpResponse.json(crewStore);
  }),

  // GET /platform/v1/crew/:id
  http.get('/platform/v1/crew/:id', ({ params }) => {
    const member = crewStore.find((c) => c.id === params.id);
    if (!member) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json(member);
  }),

  // GET /platform/v1/crew/:id/duty-state
  http.get('/platform/v1/crew/:id/duty-state', ({ params }) => {
    const member = crewStore.find((c) => c.id === params.id);
    if (!member) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json({
      crewId: member.id,
      actuals: member.actuals,
      limits: member.limits,
      nextRestRequired: "2026-04-21T23:00:00Z"
    });
  }),

  // POST /crew/v1/assignments
  http.post('/crew/v1/assignments', async () => {
    // In a real mock we might update the store, but for now just return success
    return HttpResponse.json({
      status: 'ASSIGNED',
      assignmentId: `asgn-${Math.random().toString(36).substr(2, 9)}`,
      proposal: {
        agentId: 'crew-scheduler-01',
        rationale: 'Crew member is legal and available. This assignment optimizes for minimum rest crossover.',
        legalityPreview: { status: 'LEGAL', margin: '2.5h' }
      }
    });
  }),
];
