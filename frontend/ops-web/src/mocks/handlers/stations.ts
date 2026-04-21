import { http, HttpResponse } from 'msw';
import stationsFixture from '../fixtures/stations.json';
import groundServicesFixture from '../fixtures/ground_services.json';
import type { Station, GroundServiceTurn } from '../../types/station';

// Mutable in-memory stores
const stationStore: Station[] = stationsFixture as Station[];
const groundServicesStore: Record<string, GroundServiceTurn[]> = JSON.parse(
  JSON.stringify(groundServicesFixture)
) as Record<string, GroundServiceTurn[]>;

export const stationHandlers = [
  // ── Legacy API routes (kept for backwards compat) ──────────────────────────

  http.get('/api/stations', () => {
    return HttpResponse.json(stationStore);
  }),

  http.get('/api/stations/:iata', ({ params }) => {
    const station = stationStore.find((s) => s.iata === params.iata);
    if (!station) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json(station);
  }),

  http.patch('/api/stations/:iata/gates/:gateId', async ({ params, request }) => {
    const body = (await request.json()) as { aircraft_id: string | null; flight_id: string | null };
    const stIdx = stationStore.findIndex((s) => s.iata === params.iata);
    if (stIdx === -1) return new HttpResponse(null, { status: 404 });
    const gIdx = stationStore[stIdx].gates.findIndex((g) => g.id === params.gateId);
    if (gIdx === -1) return new HttpResponse(null, { status: 404 });
    stationStore[stIdx].gates[gIdx] = {
      ...stationStore[stIdx].gates[gIdx],
      status: body.aircraft_id ? 'OCCUPIED' : 'AVAILABLE',
      aircraft_id: body.aircraft_id,
      outbound_flight_id: body.flight_id,
    };
    return HttpResponse.json(stationStore[stIdx].gates[gIdx]);
  }),

  // ── Platform station detail ────────────────────────────────────────────────

  http.get('/platform/v1/stations/:icao', ({ params }) => {
    const station = stationStore.find((s) => s.icao === params.icao || s.iata === params.icao);
    if (!station) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json(station);
  }),

  // ── Ops: gate list ─────────────────────────────────────────────────────────

  http.get('/ops/v1/stations/:icao/gates', ({ params }) => {
    const station = stationStore.find((s) => s.icao === params.icao || s.iata === params.icao);
    if (!station) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json(station.gates);
  }),

  // ── Ops: gate assignment ───────────────────────────────────────────────────

  http.post('/ops/v1/stations/:icao/gates/:gate_id/assign', async ({ params, request }) => {
    const body = (await request.json()) as { flight_id: string; new_gate_id: string };
    const station = stationStore.find((s) => s.icao === params.icao || s.iata === params.icao);
    if (!station) return new HttpResponse(null, { status: 404 });

    const targetGate = station.gates.find((g) => g.id === body.new_gate_id);
    if (!targetGate) return new HttpResponse(null, { status: 404 });

    // Constraint check: refuse MAINTENANCE gates
    if (targetGate.status === 'MAINTENANCE') {
      return HttpResponse.json(
        {
          error: 'CONSTRAINT_VIOLATION',
          message: `Gate ${targetGate.label} is closed for maintenance until ${targetGate.gate_ready_utc?.slice(11, 16) ?? '--:--'}Z. Select an available gate.`,
          violated_rules: ['GATE_MAINTENANCE_HOLD'],
        },
        { status: 409 }
      );
    }

    // Constraint check: B16 demonstrates a turn-time violation for demo purposes
    if (targetGate.label === 'B16') {
      return HttpResponse.json(
        {
          error: 'CONSTRAINT_VIOLATION',
          message: 'Gate B16 requires a 90-minute minimum turn for B737-800. Scheduled turn time is 68 minutes — insufficient.',
          violated_rules: ['TURN_TIME_MINIMUM'],
        },
        { status: 409 }
      );
    }

    // Find the current gate and vacate it
    const currentGate = station.gates.find(
      (g) => g.outbound_flight_id === body.flight_id || g.inbound_flight_id === body.flight_id
    );
    if (currentGate) {
      currentGate.outbound_flight_id = null;
      currentGate.status = currentGate.aircraft_id ? 'OCCUPIED' : 'AVAILABLE';
    }

    // Assign to new gate
    targetGate.outbound_flight_id = body.flight_id;
    targetGate.status = 'OCCUPIED';

    return HttpResponse.json({ success: true, gate: targetGate });
  }),

  // ── Ops: ground services ───────────────────────────────────────────────────

  http.get('/ops/v1/stations/:icao/ground-services', ({ params }) => {
    const icao = params.icao as string;
    const turns = groundServicesStore[icao] ?? [];
    return HttpResponse.json(turns);
  }),

  http.patch(
    '/ops/v1/stations/:icao/ground-services/:flight_id/:service_type',
    async ({ params, request }) => {
      const body = (await request.json()) as { status: string };
      const icao = params.icao as string;
      const turns = groundServicesStore[icao];
      if (!turns) return new HttpResponse(null, { status: 404 });

      const turn = turns.find((t) => t.flight_id === params.flight_id);
      if (!turn) return new HttpResponse(null, { status: 404 });

      const svc = turn.services.find((s) => s.type === params.service_type);
      if (!svc) return new HttpResponse(null, { status: 404 });

      svc.status = body.status as typeof svc.status;
      return HttpResponse.json(svc);
    }
  ),

  // ── Ops: IRROPS proposal actions ───────────────────────────────────────────

  http.post('/ops/v1/stations/:icao/irrops/:proposal_id/approve', ({ params }) => {
    const station = stationStore.find((s) => s.icao === params.icao || s.iata === params.icao);
    if (!station?.irrops_proposal || station.irrops_proposal.id !== params.proposal_id) {
      return new HttpResponse(null, { status: 404 });
    }
    station.irrops_proposal.status = 'APPROVED';

    // Apply the proposed gate change
    const change = station.irrops_proposal.proposed_gate_change;
    if (change) {
      const fromGate = station.gates.find((g) => g.label === change.current_gate);
      const toGate = station.gates.find((g) => g.label === change.proposed_gate);
      if (fromGate && toGate) {
        toGate.outbound_flight_id = change.flight_id;
        toGate.status = 'OCCUPIED';
        fromGate.outbound_flight_id = null;
      }
    }
    return HttpResponse.json({ success: true, status: 'APPROVED' });
  }),

  http.post('/ops/v1/stations/:icao/irrops/:proposal_id/reject', ({ params }) => {
    const station = stationStore.find((s) => s.icao === params.icao || s.iata === params.icao);
    if (!station?.irrops_proposal || station.irrops_proposal.id !== params.proposal_id) {
      return new HttpResponse(null, { status: 404 });
    }
    station.irrops_proposal.status = 'REJECTED';
    return HttpResponse.json({ success: true, status: 'REJECTED' });
  }),

  http.post('/ops/v1/stations/:icao/irrops/:proposal_id/modify', async ({ params, request }) => {
    const body = (await request.json()) as { modification_notes: string };
    const station = stationStore.find((s) => s.icao === params.icao || s.iata === params.icao);
    if (!station?.irrops_proposal || station.irrops_proposal.id !== params.proposal_id) {
      return new HttpResponse(null, { status: 404 });
    }
    station.irrops_proposal.status = 'REJECTED';
    return HttpResponse.json({ success: true, status: 'MODIFICATION_REQUESTED', notes: body.modification_notes });
  }),

  // ── Delay code ─────────────────────────────────────────────────────────────

  http.post('/ops/v1/flights/:id/delay-code', async ({ params, request }) => {
    const body = (await request.json()) as {
      code: string;
      sub_code?: string;
      responsible_party: string;
      estimated_delay_minutes: number;
      notes?: string;
    };
    if (!body.code || !body.responsible_party) {
      return HttpResponse.json({ error: 'MISSING_REQUIRED_FIELDS' }, { status: 400 });
    }
    return HttpResponse.json({
      success: true,
      flight_id: params.id,
      delay_code: body.code,
      sub_code: body.sub_code ?? null,
      responsible_party: body.responsible_party,
      estimated_delay_minutes: body.estimated_delay_minutes,
      recorded_at_utc: new Date().toISOString(),
    });
  }),
];
