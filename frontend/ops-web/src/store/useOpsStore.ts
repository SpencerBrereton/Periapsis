import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { AgentState } from '../types/agent';
import type { Alert } from '../types/alert';

interface OpsUIState {
  // ── Selection state ─────────────────────────────────────────
  selectedFlightId: string | null;
  selectedCrewId: string | null;
  selectedTailNumber: string | null;
  selectedStation: string | null; // IATA code

  // ── Live operational state ───────────────────────────────────
  activeAlerts: Alert[];
  agentStates: AgentState[];

  // ── UI panels ────────────────────────────────────────────────
  sidebarOpen: boolean;
  alertCenterOpen: boolean;
  activeModule: 'dispatch' | 'crew' | 'maintenance' | 'ops' | null;

  // ── Actions ──────────────────────────────────────────────────
  setSelectedFlightId: (id: string | null) => void;
  setSelectedCrewId: (id: string | null) => void;
  setSelectedTailNumber: (tail: string | null) => void;
  setSelectedStation: (iata: string | null) => void;

  setActiveAlerts: (alerts: Alert[]) => void;
  acknowledgeAlert: (id: string) => void;
  snoozeAlert: (id: string, snoozeUntil: string) => void;
  addAlert: (alert: Alert) => void;

  setAgentStates: (agents: AgentState[]) => void;
  updateAgentState: (id: string, patch: Partial<AgentState>) => void;

  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setAlertCenterOpen: (open: boolean) => void;
  toggleAlertCenter: () => void;
  setActiveModule: (module: OpsUIState['activeModule']) => void;

  clearSelection: () => void;
}

export const useOpsStore = create<OpsUIState>()(
  devtools(
    (set) => ({
      // ── Defaults ─────────────────────────────────────────────
      selectedFlightId: null,
      selectedCrewId: null,
      selectedTailNumber: null,
      selectedStation: null,
      activeAlerts: [],
      agentStates: [],
      sidebarOpen: true,
      alertCenterOpen: false,
      activeModule: 'dispatch',

      // ── Selection actions ─────────────────────────────────────
      setSelectedFlightId: (id) => set({ selectedFlightId: id }, false, 'setSelectedFlightId'),
      setSelectedCrewId: (id) => set({ selectedCrewId: id }, false, 'setSelectedCrewId'),
      setSelectedTailNumber: (tail) => set({ selectedTailNumber: tail }, false, 'setSelectedTailNumber'),
      setSelectedStation: (iata) => set({ selectedStation: iata }, false, 'setSelectedStation'),

      // ── Alert actions ─────────────────────────────────────────
      setActiveAlerts: (alerts) => set({ activeAlerts: alerts }, false, 'setActiveAlerts'),
      acknowledgeAlert: (id) =>
        set(
          (state) => ({
            activeAlerts: state.activeAlerts.map((a) =>
              a.id === id ? { ...a, status: 'ACKNOWLEDGED' } : a
            ),
          }),
          false,
          'acknowledgeAlert'
        ),
      snoozeAlert: (id, snoozeUntil) =>
        set(
          (state) => ({
            activeAlerts: state.activeAlerts.map((a) =>
              a.id === id ? { ...a, status: 'SNOOZED', snooze_until: snoozeUntil } : a
            ),
          }),
          false,
          'snoozeAlert'
        ),
      addAlert: (alert) =>
        set(
          (state) => ({ activeAlerts: [alert, ...state.activeAlerts] }),
          false,
          'addAlert'
        ),

      // ── Agent actions ─────────────────────────────────────────
      setAgentStates: (agents) => set({ agentStates: agents }, false, 'setAgentStates'),
      updateAgentState: (id, patch) =>
        set(
          (state) => ({
            agentStates: state.agentStates.map((a) => (a.id === id ? { ...a, ...patch } : a)),
          }),
          false,
          'updateAgentState'
        ),

      // ── UI actions ────────────────────────────────────────────
      setSidebarOpen: (open) => set({ sidebarOpen: open }, false, 'setSidebarOpen'),
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen }), false, 'toggleSidebar'),
      setAlertCenterOpen: (open) => set({ alertCenterOpen: open }, false, 'setAlertCenterOpen'),
      toggleAlertCenter: () => set((state) => ({ alertCenterOpen: !state.alertCenterOpen }), false, 'toggleAlertCenter'),
      setActiveModule: (module) => set({ activeModule: module }, false, 'setActiveModule'),

      clearSelection: () =>
        set(
          { selectedFlightId: null, selectedCrewId: null, selectedTailNumber: null, selectedStation: null },
          false,
          'clearSelection'
        ),
    }),
    { name: 'periapsis-ops-store' }
  )
);
