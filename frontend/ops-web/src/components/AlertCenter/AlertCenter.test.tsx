import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import AlertCenter from './AlertCenter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '../../test/setup';
import type { Alert } from '../../types/alert';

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

// Helper to mock the Zustand store if needed, but since we're testing the component
// and it uses useOpsStore internally, we should be fine if we don't need to mock non-default states.

describe('AlertCenter Unit Tests', () => {
  beforeEach(() => {
    queryClient.clear();
    // Reset Alert Center state in store
    // useOpsStore.getState().setAlertCenterOpen(true);
  });

  it('test_priority_ranking — CRITICAL alert always ranked above HIGH, HIGH above MEDIUM', async () => {
    const mockAlerts: Alert[] = [
      { id: 'a1', severity: 'MEDIUM', status: 'NEW', type: 'DELAY', title: 'Med Alert', message: '', rationale: '', entity_type: 'flight', entity_id: '1', created_utc: '', agent_id: '', priority_score: 50 },
      { id: 'a2', severity: 'CRITICAL', status: 'NEW', type: 'AOG', title: 'Crit Alert', message: '', rationale: '', entity_type: 'flight', entity_id: '2', created_utc: '', agent_id: '', priority_score: 90 },
      { id: 'a3', severity: 'HIGH', status: 'NEW', type: 'NOTAM', title: 'High Alert', message: '', rationale: '', entity_type: 'flight', entity_id: '3', created_utc: '', agent_id: '', priority_score: 70 },
    ];

    server.use(
      http.get('/platform/v1/alerts', () => {
        return HttpResponse.json(mockAlerts);
      })
    );

    const { container } = render(<AlertCenter />, { wrapper });

    await waitFor(() => expect(screen.queryByText('Updating feed...')).not.toBeInTheDocument());

    const alertTitles = Array.from(container.querySelectorAll('.alert-title')).map(el => el.textContent);
    expect(alertTitles[0]).toBe('Crit Alert');
    expect(alertTitles[1]).toBe('High Alert');
    expect(alertTitles[2]).toBe('Med Alert');
  });

  it('test_escalation_pinned — alert in ESCALATED state is pinned above all non-escalated alerts', async () => {
    const mockAlerts: Alert[] = [
      { id: 'a1', severity: 'CRITICAL', status: 'NEW', type: 'AOG', title: 'Crit New', message: '', rationale: '', entity_type: 'flight', entity_id: '1', created_utc: '', agent_id: '', priority_score: 100 },
      { id: 'a2', severity: 'MEDIUM', status: 'ESCALATED', type: 'DELAY', title: 'Med Escalated', message: '', rationale: '', entity_type: 'flight', entity_id: '2', created_utc: '', agent_id: '', priority_score: 50 },
    ];

    server.use(
      http.get('/platform/v1/alerts', () => {
        return HttpResponse.json(mockAlerts);
      })
    );

    const { container } = render(<AlertCenter />, { wrapper });

    await waitFor(() => screen.findByText('Med Escalated'));

    const alertTitles = Array.from(container.querySelectorAll('.alert-title')).map(el => el.textContent);
    // ESCALATED (Med Escalated) should be above NEW (Crit New) despite lower priority score
    expect(alertTitles[0]).toBe('Med Escalated');
    expect(alertTitles[1]).toBe('Crit New');
  });

  it('test_snooze_unavailable_critical — Snooze dropdown is disabled for CRITICAL and HIGH severity alerts', async () => {
    const mockAlerts: Alert[] = [
      { id: 'crit', severity: 'CRITICAL', status: 'NEW', type: 'AOG', title: 'Crit Alert', message: '', rationale: '', entity_type: 'flight', entity_id: '1', created_utc: '', agent_id: '', priority_score: 100 },
      { id: 'low', severity: 'LOW', status: 'NEW', type: 'INFO', title: 'Low Alert', message: '', rationale: '', entity_type: 'flight', entity_id: '2', created_utc: '', agent_id: '', priority_score: 10 },
    ];

    server.use(
      http.get('/platform/v1/alerts', () => {
        return HttpResponse.json(mockAlerts);
      })
    );

    render(<AlertCenter />, { wrapper });

    // Expand critical alert
    const critCard = await screen.findByText('Crit Alert');
    fireEvent.click(critCard);

    const critSnoozeBtn = screen.getByTitle('Critical and high alerts cannot be snoozed');
    expect(critSnoozeBtn).toBeDisabled();

    // Expand low alert
    const lowCard = screen.getByText('Low Alert');
    fireEvent.click(lowCard);

    const lowSnoozeBtn = screen.getByTitle('Snooze alert');
    expect(lowSnoozeBtn).not.toBeDisabled();
  });

  it('test_cascade_group_collapse — 3 fixture alerts with same root_cause_event_id appear as collapsible group', async () => {
    const mockAlerts: Alert[] = [
      { id: 'g1', severity: 'HIGH', status: 'NEW', type: 'DELAY', title: 'Group A1', message: '', rationale: '', entity_type: 'flight', entity_id: '1', created_utc: '', agent_id: '', priority_score: 80, root_cause_event_id: 'rc-1' },
      { id: 'g2', severity: 'HIGH', status: 'NEW', type: 'DELAY', title: 'Group A2', message: '', rationale: '', entity_type: 'flight', entity_id: '2', created_utc: '', agent_id: '', priority_score: 75, root_cause_event_id: 'rc-1' },
      { id: 'g3', severity: 'HIGH', status: 'NEW', type: 'DELAY', title: 'Group A3', message: '', rationale: '', entity_type: 'flight', entity_id: '3', created_utc: '', agent_id: '', priority_score: 70, root_cause_event_id: 'rc-1' },
      { id: 'solo', severity: 'LOW', status: 'NEW', type: 'INFO', title: 'Solo Alert', message: '', rationale: '', entity_type: 'flight', entity_id: '4', created_utc: '', agent_id: '', priority_score: 10 },
    ];

    server.use(
      http.get('/platform/v1/alerts', () => {
        return HttpResponse.json(mockAlerts);
      })
    );

    render(<AlertCenter />, { wrapper });

    // Check for group header
    const groupHeader = await screen.findByText('RELATED INCIDENTS (3)');
    expect(groupHeader).toBeInTheDocument();
    expect(screen.getByText('rc-1')).toBeInTheDocument();

    // The group content should contain the titles
    const groupContainer = groupHeader.closest('.alert-group') as HTMLElement;
    expect(within(groupContainer).getByText('Group A1')).toBeInTheDocument();
    expect(within(groupContainer).getByText('Group A2')).toBeInTheDocument();
    expect(within(groupContainer).getByText('Group A3')).toBeInTheDocument();
    
    // Solo alert should be outside
    const soloAlert = screen.getByText('Solo Alert');
    expect(soloAlert.closest('.alert-group')).toBeNull();
  });
});
