import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import AircraftGantt from './AircraftGantt';
import { useOpsStore } from '../../store/useOpsStore';
import { useWebSocket } from '../../hooks/useWebSocket';

// Mock hooks
vi.mock('../../hooks/useWebSocket');
vi.mock('../../store/useOpsStore');

const createTestQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: { 
      retry: false, 
      gcTime: 0,
      staleTime: 0,
    },
  },
});

describe('AircraftGantt', () => {
  const setSelectedFlightId = vi.fn();
  let queryClient: QueryClient;
  const useWebSocketMock = vi.mocked(useWebSocket);
  const useOpsStoreMock = vi.mocked(useOpsStore);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = createTestQueryClient();

    // Default mock implementations
    useWebSocketMock.mockReturnValue({
      status: 'CONNECTED',
      lastMessage: null,
      subscribe: vi.fn(),
      isMock: true,
    });

    useOpsStoreMock.mockImplementation((selector) => {
      const state = {
        selectedFlightId: null,
        setSelectedFlightId,
      };
      return selector(state);
    });
  });

  it('test_block_width_proportional: 3.5-hour flight is proportional', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <AircraftGantt />
      </QueryClientProvider>
    );

    // Wait for data to load - check for ac-001 (N101TA)
    await waitFor(() => expect(screen.getByText('N101TA')).toBeInTheDocument(), { timeout: 10000 });

    const bar100 = screen.getByTitle(/TA100/); // 06:00 - 09:30 (3.5 hours)
    
    const getWidth = (el: HTMLElement) => {
      const left = parseFloat(el.style.left);
      const right = parseFloat(el.style.right);
      return Math.abs(100 - left - right);
    };

    const width100 = getWidth(bar100); 
    // (3.5 / 24) * 100 = 14.583%
    expect(width100).toBeCloseTo(14.58, 1);
  });

  it('test_cross_view_selection: clicking block updates selectedFlightId', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <AircraftGantt />
      </QueryClientProvider>
    );

    await waitFor(() => screen.getByTitle(/TA100/), { timeout: 10000 });
    const bar = screen.getByTitle(/TA100/);
    
    fireEvent.click(bar);
    
    expect(setSelectedFlightId).toHaveBeenCalledWith('flt-001');
  });

  it('test_actual_time_reflow: receiving OUT event updates block start', async () => {
    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <AircraftGantt />
      </QueryClientProvider>
    );

    await waitFor(() => screen.getByTitle(/TA100/), { timeout: 10000 });
    const barInitial = screen.getByTitle(/TA100/);
    const initialLeft = parseFloat(barInitial.style.left);

    // Simulate WS update: Change flt-001 to start at 06:30 instead of 06:00
    useWebSocketMock.mockReturnValue({
      status: 'CONNECTED',
      lastMessage: {
        type: 'ENTITY_UPDATE',
        entity_type: 'flight',
        payload: { id: 'flt-001', actual_out: '2026-04-21T06:30:00Z' }
      },
      subscribe: vi.fn(),
      isMock: true,
    });

    rerender(
      <QueryClientProvider client={queryClient}>
        <AircraftGantt />
      </QueryClientProvider>
    );

    await waitFor(() => {
      const barUpdated = screen.getByTitle(/TA100/);
      expect(parseFloat(barUpdated.style.left)).toBeGreaterThan(initialLeft);
    }, { timeout: 10000 });
  });

  it('test_maintenance_hold_hatched: renders hatched pattern for maintenance', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <AircraftGantt />
      </QueryClientProvider>
    );

    // N109TA is IN_MAINTENANCE in aircraftFixture
    await waitFor(() => expect(screen.getByText('N109TA')).toBeInTheDocument(), { timeout: 10000 });
    
    const maintBar = screen.getByTitle(/AIRCRAFT IN_MAINTENANCE/);
    expect(maintBar).toHaveClass('gantt-bar-maintenance');
  });
});
