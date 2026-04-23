import { http, HttpResponse, delay } from 'msw';
import agentsFixture from '../fixtures/agents.json';
import type { AgentState, ActivityEntry } from '../../types/agent';

const agentStore: AgentState[] = [...(agentsFixture as AgentState[])].map(a => ({
  ...a,
  // Ensure all required fields from the updated type are present if missing in fixture
  current_task: a.current_task || undefined,
  proposal: a.proposal || undefined
}));

// Mock activity log data
const activityLogs: Record<string, ActivityEntry[]> = {
  'agent-dispatcher': [
    {
      id: 'act-1',
      timestamp: new Date().toISOString(),
      type: 'PROPOSAL',
      summary: 'Proposed reroute for TA102 due to thunderstorms.',
      affected_entities: ['TA102', 'N103TA'],
      rationale: 'Safety breach likely if current track maintained. Storm cell is vertical growth > 45k ft.'
    },
    {
      id: 'act-2',
      timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
      type: 'SYSTEM',
      summary: 'Dispatcher agent handoff complete.',
      affected_entities: [],
      rationale: 'Routine session rotation.'
    }
  ],
  'agent-crew-scheduler': [
    {
      id: 'act-3',
      timestamp: new Date().toISOString(),
      type: 'ADVISORY',
      summary: 'Detected FDP limit risk for cr-010 on TA104.',
      affected_entities: ['cr-010', 'TA104'],
      rationale: 'Current delay on inbound TA103 will push crew past 12h duty limit.'
    }
  ]
};

export const agentHandlers = [
  // GET /agents/v1/agents
  http.get('/agents/v1/agents', async () => {
    await delay(200);
    return HttpResponse.json(agentStore);
  }),

  // GET /agents/v1/agents/:id/activity
  http.get('/agents/v1/agents/:id/activity', ({ params }) => {
    const id = params.id as string;
    return HttpResponse.json(activityLogs[id] || []);
  }),

  // POST /agents/v1/proposals/:id/approve
  http.post('/agents/v1/proposals/:id/approve', async ({ params }) => {
    const propId = params.id as string;
    const agent = agentStore.find(a => a.proposal?.id === propId);
    if (agent) {
      const entry: ActivityEntry = {
        id: `act-${Math.random()}`,
        timestamp: new Date().toISOString(),
        type: 'APPROVED',
        summary: `Approved proposal: ${agent.proposal?.header}`,
        affected_entities: agent.proposal?.affected_entities || [],
        rationale: 'Operator approved recommendation.'
      };
      activityLogs[agent.id] = [entry, ...(activityLogs[agent.id] || [])];
      agent.status = 'ACTIVE';
      agent.proposal = undefined;
      agent.pending_approvals = Math.max(0, agent.pending_approvals - 1);
    }
    return HttpResponse.json({ success: true });
  }),

  // POST /agents/v1/proposals/:id/reject
  http.post('/agents/v1/proposals/:id/reject', async ({ params, request }) => {
    const propId = params.id as string;
    const { category, note } = (await request.json()) as { category: string; note: string };
    const agent = agentStore.find(a => a.proposal?.id === propId);
    if (agent) {
      const entry: ActivityEntry = {
        id: `act-${Math.random()}`,
        timestamp: new Date().toISOString(),
        type: 'REJECTED',
        summary: `Rejected proposal: ${agent.proposal?.header} (${category})`,
        affected_entities: agent.proposal?.affected_entities || [],
        rationale: note
      };
      activityLogs[agent.id] = [entry, ...(activityLogs[agent.id] || [])];
      agent.status = 'ACTIVE';
      agent.proposal = undefined;
      agent.pending_approvals = Math.max(0, agent.pending_approvals - 1);
    }
    return HttpResponse.json({ success: true });
  }),

  // POST /agents/v1/proposals/:id/modify
  http.post('/agents/v1/proposals/:id/modify', async ({ params, request }) => {
    const propId = params.id as string;
    const modifiedData = await request.json();
    const agent = agentStore.find(a => a.proposal?.id === propId);
    if (agent) {
      const entry: ActivityEntry = {
        id: `act-${Math.random()}`,
        timestamp: new Date().toISOString(),
        type: 'APPROVED', // Modification results in an approved modified action
        summary: `Modified & Approved: ${agent.proposal?.header}`,
        affected_entities: agent.proposal?.affected_entities || [],
        rationale: `Manual modification from operator. Diff: ${JSON.stringify(modifiedData)}`
      };
      activityLogs[agent.id] = [entry, ...(activityLogs[agent.id] || [])];
      agent.status = 'ACTIVE';
      agent.proposal = undefined;
      agent.pending_approvals = Math.max(0, agent.pending_approvals - 1);
    }
    return HttpResponse.json({ success: true });
  }),

  // POST /agents/v1/agents/:id/command
  http.post('/agents/v1/agents/:id/command', async ({ params, request }) => {
    const id = params.id as string;
    const { text } = (await request.json()) as { text: string };
    const agent = agentStore.find(a => a.id === id);
    if (agent) {
      const entry: ActivityEntry = {
        id: `act-${Math.random()}`,
        timestamp: new Date().toISOString(),
        type: 'SYSTEM',
        summary: `Command received: "${text}"`,
        affected_entities: [],
        rationale: 'Direct operator command.'
      };
      activityLogs[id] = [entry, ...(activityLogs[id] || [])];
      
      // Canned response
      const responseEntry: ActivityEntry = {
        id: `act-${Math.random()}`,
        timestamp: new Date().toISOString(),
        type: 'ADVISORY',
        summary: `Acknowledge: processing request regarding "${text.substring(0, 20)}..."`,
        affected_entities: [],
        rationale: 'Automated response to operator command.'
      };
      activityLogs[id] = [responseEntry, ...(activityLogs[id] || [])];
    }
    return HttpResponse.json({ success: true });
  }),

  // PATCH /agents/v1/agents/:id/authority-mode
  http.patch('/agents/v1/agents/:id/authority-mode', async ({ params, request }) => {
    const id = params.id as string;
    const body = (await request.json()) as { authority_mode: string };
    const idx = agentStore.findIndex((a) => a.id === id);
    if (idx === -1) return new HttpResponse(null, { status: 404 });
    agentStore[idx] = { ...agentStore[idx], authority_mode: body.authority_mode as AgentState['authority_mode'] };
    
    // Log the change
    const entry: ActivityEntry = {
      id: `act-${Math.random()}`,
      timestamp: new Date().toISOString(),
      type: 'SYSTEM',
      summary: `Authority mode changed to ${body.authority_mode}`,
      affected_entities: [],
      rationale: 'Operator manual override.'
    };
    activityLogs[id] = [entry, ...(activityLogs[id] || [])];
    
    return HttpResponse.json(agentStore[idx]);
  }),
];
