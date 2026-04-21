import { http, HttpResponse } from 'msw';
import agentsFixture from '../fixtures/agents.json';
import type { AgentState } from '../../types/agent';

const agentStore: AgentState[] = [...(agentsFixture as AgentState[])];

export const agentHandlers = [
  // GET /api/agents
  http.get('/api/agents', () => {
    return HttpResponse.json(agentStore);
  }),

  // GET /api/agents/:id
  http.get('/api/agents/:id', ({ params }) => {
    const agent = agentStore.find((a) => a.id === params.id);
    if (!agent) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json(agent);
  }),

  // GET /api/agents/:id/pending-approvals
  http.get('/api/agents/:id/pending-approvals', ({ params }) => {
    const agent = agentStore.find((a) => a.id === params.id);
    if (!agent) return new HttpResponse(null, { status: 404 });
    // Return stub approval items proportional to pending_approvals count
    const approvals = Array.from({ length: agent.pending_approvals }, (_, i) => ({
      id: `appr-${agent.id}-${i}`,
      agent_id: agent.id,
      action: agent.last_action,
      created_utc: agent.last_action_utc,
      status: 'PENDING',
    }));
    return HttpResponse.json(approvals);
  }),

  // POST /api/agents/:id/approve
  http.post('/api/agents/:id/approve', async ({ params }) => {
    const idx = agentStore.findIndex((a) => a.id === params.id);
    if (idx === -1) return new HttpResponse(null, { status: 404 });
    agentStore[idx] = {
      ...agentStore[idx],
      pending_approvals: Math.max(0, agentStore[idx].pending_approvals - 1),
    };
    return HttpResponse.json({ approved: true });
  }),

  // POST /api/agents/:id/reject
  http.post('/api/agents/:id/reject', async ({ params }) => {
    const idx = agentStore.findIndex((a) => a.id === params.id);
    if (idx === -1) return new HttpResponse(null, { status: 404 });
    agentStore[idx] = {
      ...agentStore[idx],
      pending_approvals: Math.max(0, agentStore[idx].pending_approvals - 1),
    };
    return HttpResponse.json({ rejected: true });
  }),

  // PATCH /api/agents/:id/authority-mode
  http.patch('/api/agents/:id/authority-mode', async ({ params, request }) => {
    const body = (await request.json()) as { authority_mode: string };
    const idx = agentStore.findIndex((a) => a.id === params.id);
    if (idx === -1) return new HttpResponse(null, { status: 404 });
    agentStore[idx] = { ...agentStore[idx], authority_mode: body.authority_mode as AgentState['authority_mode'] };
    return HttpResponse.json(agentStore[idx]);
  }),
];
