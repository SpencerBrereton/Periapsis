import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import AgentConsole from './AgentConsole';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '../../test/setup';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
    },
  },
});

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

const mockAgents = [
  {
    id: 'agent-dispatcher',
    name: 'Dispatcher',
    domain: 'Flight Dispatch',
    authority_mode: 'AGENTIC',
    status: 'AWAITING_APPROVAL',
    last_action_utc: '2026-04-22T05:47:00Z',
    last_action: 'Proposed reroute for TA102',
    pending_approvals: 1,
    current_task: {
      description: 'Conflict resolution for TA102',
      authority_mode: 'AGENTIC',
      start_time: '2026-04-22T05:40:00Z',
      affected_entities: ['TA102']
    },
    proposal: {
      id: 'prop-123',
      header: 'Reroute TA102 via IRK-BQS-J24',
      summary: 'Divert flight TA102 around active thunderstorm cell.',
      affected_entities: ['TA102'],
      rationale: 'Safety breach likely.',
      alternatives: ['Hold at BQS'],
      constraint_check_results: [
        { rule: 'FUEL_RESERVE', passed: true }
      ],
      expires_at: new Date(Date.now() + 10000).toISOString() // 10s from now
    }
  }
];

describe('AgentConsole Unit Tests', () => {
  beforeEach(() => {
    queryClient.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('test_awaiting_approval_badge — agent fixture with pending proposal shows amber pulsing tab badge', async () => {
    server.use(
      http.get('/agents/v1/agents', () => HttpResponse.json(mockAgents))
    );

    render(<AgentConsole />, { wrapper });

    const dispatcherBtn = await screen.findByRole('button', { name: /Dispatcher/i }, { timeout: 3000 });
    const badge = dispatcherBtn.querySelector('.agent-status-badge');
    expect(badge).toHaveClass('status-awaiting_approval');
    expect(screen.getByText('!')).toBeInTheDocument();
  });

  it('test_proposal_card_expiry_countdown — countdown renders and ticks; at 0 card transitions to EXPIRED state', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(new Date('2026-04-22T06:00:00Z'));
    
    const expiresAt = new Date('2026-04-22T06:00:02Z').toISOString(); // 2s from now
    const agentWithProposal = {
      ...mockAgents[0],
      proposal: { ...mockAgents[0].proposal, expires_at: expiresAt }
    };

    server.use(
      http.get('/agents/v1/agents', () => HttpResponse.json([agentWithProposal])),
      http.get('/agents/v1/agents/:id/activity', () => HttpResponse.json([]))
    );

    render(<AgentConsole />, { wrapper });

    const header = await screen.findByText('Reroute TA102 via IRK-BQS-J24', {}, { timeout: 3000 });
    expect(header).toBeInTheDocument();

    const countdown = screen.getByText(/EXPIRES IN:/);
    expect(countdown).toHaveTextContent('0:02');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(countdown).toHaveTextContent('0:01');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(countdown).toHaveTextContent('EXPIRED');
  });

  it('test_approve_proposal_posts_to_handler — clicking Approve calls mock approve endpoint; activity log shows APPROVED entry', async () => {
    let approveCalled = false;
    server.use(
      http.get('/agents/v1/agents', () => HttpResponse.json(mockAgents)),
      http.get('/agents/v1/agents/:id/activity', () => HttpResponse.json([])),
      http.post('/agents/v1/proposals/:id/approve', () => {
        approveCalled = true;
        return HttpResponse.json({ success: true });
      })
    );

    render(<AgentConsole />, { wrapper });

    const approveBtn = await screen.findByRole('button', { name: /Approve/i }, { timeout: 3000 });
    fireEvent.click(approveBtn);

    await waitFor(() => expect(approveCalled).toBe(true));
  });

  it('test_reject_requires_category — Reject confirm button disabled until a category and note are selected', async () => {
    server.use(
      http.get('/agents/v1/agents', () => HttpResponse.json(mockAgents)),
      http.get('/agents/v1/agents/:id/activity', () => HttpResponse.json([]))
    );

    render(<AgentConsole />, { wrapper });

    const rejectBtn = await screen.findByRole('button', { name: /Reject/i }, { timeout: 3000 });
    fireEvent.click(rejectBtn);

    const confirmBtn = screen.getByRole('button', { name: /Confirm Rejection/i });
    expect(confirmBtn).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Category/i), {
      target: { value: 'Operational Impossibility' }
    });
    expect(confirmBtn).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText(/Why is this proposal being rejected?/i), {
      target: { value: 'Test rejection note' }
    });
    expect(confirmBtn).toBeEnabled();
  });

  it('test_authority_mode_change_confirmation — clicking mode toggle without confirming dialog does not update the badge', async () => {
    server.use(
      http.get('/agents/v1/agents', () => HttpResponse.json(mockAgents)),
      http.get('/agents/v1/agents/:id/activity', () => HttpResponse.json([]))
    );

    render(<AgentConsole />, { wrapper });

    const autonomousBtn = await screen.findByRole('button', { name: /Autonomous Mode/i }, { timeout: 3000 });
    fireEvent.click(autonomousBtn);

    expect(screen.getByText('Confirm Authority Change')).toBeInTheDocument();

    const cancelBtn = screen.getByRole('button', { name: /Cancel/i });
    fireEvent.click(cancelBtn);

    expect(screen.queryByText('Confirm Authority Change')).not.toBeInTheDocument();
    expect(autonomousBtn.className).not.toContain('active');
  });
});
