import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import StationView from './StationView';
import GateReassignModal from './GateReassignModal';
import DelayCodePanel from './DelayCodePanel';
import stationsFixture from '../../mocks/fixtures/stations.json';
import type { Station } from '../../types/station';

// Each test gets its own isolated query client so cache never bleeds between tests
const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement, qc = makeQC()) =>
  render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);

// ── StationView integration tests ─────────────────────────────────────────────

describe('StationView', () => {
  it('test_conflict_gate_red — gate fixture with CONFLICT status renders red gate-status-pill in Gate List', async () => {
    wrap(<StationView />);

    // JFK (default station) has gate C3 at CONFLICT status.
    // The status column renders <span class="gate-status-pill conflict">CONFLICT</span>.
    const pill = await screen.findByText('CONFLICT', {}, { timeout: 3000 });

    expect(pill).toHaveClass('gate-status-pill');
    expect(pill).toHaveClass('conflict');
  });

  it('test_irrops_panel_auto_surfaced — station fixture with pending ops proposal renders IRROPS Action Panel on load without user interaction', async () => {
    wrap(<StationView />);

    // JFK fixture carries irrops_proposal.status = "PENDING".
    // The panel should appear as soon as station data resolves — no click required.
    await waitFor(
      () => expect(screen.getByText('IRROPS')).toBeInTheDocument(),
      { timeout: 3000 }
    );

    // Proposal title from fixture
    expect(screen.getByText(/Gate Conflict at C3/)).toBeInTheDocument();

    // Cross-domain crew impact is visible (phrase appears in both disruption and impact blocks)
    expect(screen.getAllByText(/FDP limit/).length).toBeGreaterThanOrEqual(1);

    // All three action buttons present
    expect(screen.getByRole('button', { name: /Approve/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reject/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Modify/i })).toBeInTheDocument();
  });
});

// ── GateReassignModal unit test ───────────────────────────────────────────────

describe('GateReassignModal', () => {
  it('test_gate_reassignment_constraint_blocked — MSW handler returning 409 constraint violation shows inline error in modal', async () => {
    const jfk = stationsFixture[0] as unknown as Station;
    // C3 is the CONFLICT gate in the JFK fixture
    const conflictGate = jfk.gates.find((g) => g.status === 'CONFLICT')!;

    wrap(
      <GateReassignModal
        station={jfk}
        currentGate={conflictGate}
        suggestedGateLabel="B14"
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    // The modal lists non-OCCUPIED, non-current gates: B14 (suggested), B16, C5.
    // B16 is the demo constraint-violation gate in the MSW handler.
    const b16Label = screen.getByText('B16');
    const b16Option = b16Label.closest<HTMLElement>('.gate-option')!;
    expect(b16Option).not.toBeNull();
    fireEvent.click(b16Option);

    const confirmBtn = screen.getByRole('button', { name: /Confirm Reassignment/i });
    expect(confirmBtn).not.toBeDisabled();
    fireEvent.click(confirmBtn);

    // The handler replies with 409 CONSTRAINT_VIOLATION.
    // The modal sets constraintError state and renders .constraint-error.
    await waitFor(
      () => expect(screen.getByText(/Constraint violation/i)).toBeInTheDocument(),
      { timeout: 3000 }
    );

    const errorBox = document.querySelector('.constraint-error');
    expect(errorBox).not.toBeNull();
    // Violation rule code from the handler response
    expect(errorBox!.textContent).toContain('TURN_TIME_MINIMUM');
    // Human-readable reason from the handler
    expect(errorBox!.textContent).toContain('90-minute');
  });
});

// ── DelayCodePanel unit test ──────────────────────────────────────────────────

describe('DelayCodePanel', () => {
  it('test_delay_code_search — typing a search term filters the IATA delay code list to matching entries only', () => {
    wrap(<DelayCodePanel flightId="flt-001" onClose={vi.fn()} />);

    // Initial render: code 11 ("Late arrival of aircraft…") is visible
    expect(screen.getByText('11 · Cat D')).toBeInTheDocument();

    // Type "weather" into the search input
    const searchInput = screen.getByPlaceholderText(/Search by code, description/i);
    fireEvent.change(searchInput, { target: { value: 'weather' } });

    // Code 11 has no "weather" in code / description / responsible_party → gone
    expect(screen.queryByText('11 · Cat D')).not.toBeInTheDocument();

    // Codes 41 and 42 both have "Weather conditions" in their descriptions → present
    expect(screen.getByText('41 · Cat W')).toBeInTheDocument();
    expect(screen.getByText('42 · Cat W')).toBeInTheDocument();
  });
});
