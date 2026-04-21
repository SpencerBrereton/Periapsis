import { useQuery } from '@tanstack/react-query';
import type { Flight } from './types/flight';
import type { CrewMember } from './types/crew';
import type { Aircraft } from './types/aircraft';
import type { Station } from './types/station';
import type { Alert } from './types/alert';
import type { AgentState } from './types/agent';
import './App.css';

// ── Minimal fetch helpers (will be replaced by a proper api/ layer in Phase 1) ──
const get = <T,>(url: string) => fetch(url).then<T>((r) => r.json());

function StatusDot({ ok }: { ok: boolean }) {
  return (
    <span
      style={{
        display: 'inline-block',
        width: 10,
        height: 10,
        borderRadius: '50%',
        background: ok ? '#22c55e' : '#ef4444',
        marginRight: 8,
        flexShrink: 0,
      }}
    />
  );
}

function DataRow({ label, count, ok }: { label: string; count: number; ok: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid #1e293b', fontSize: 14 }}>
      <StatusDot ok={ok} />
      <span style={{ flex: 1, color: '#94a3b8' }}>{label}</span>
      <span style={{ fontVariantNumeric: 'tabular-nums', color: ok ? '#f1f5f9' : '#ef4444', fontWeight: 600 }}>
        {ok ? `${count} records` : 'error'}
      </span>
    </div>
  );
}

export default function App() {
  const flights  = useQuery({ queryKey: ['flights'],  queryFn: () => get<Flight[]>('/api/flights') });
  const crew     = useQuery({ queryKey: ['crew'],     queryFn: () => get<CrewMember[]>('/api/crew') });
  const aircraft = useQuery({ queryKey: ['aircraft'], queryFn: () => get<Aircraft[]>('/api/aircraft') });
  const stations = useQuery({ queryKey: ['stations'], queryFn: () => get<Station[]>('/api/stations') });
  const alerts   = useQuery({ queryKey: ['alerts'],   queryFn: () => get<Alert[]>('/api/alerts') });
  const agents   = useQuery({ queryKey: ['agents'],   queryFn: () => get<AgentState[]>('/api/agents') });

  const mswActive = import.meta.env.VITE_USE_MOCKS === 'true';
  const allOk = [flights, crew, aircraft, stations, alerts, agents].every((q) => q.isSuccess);

  return (
    <div style={{ minHeight: '100vh', background: '#0f172a', color: '#f1f5f9', fontFamily: 'system-ui, sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: 480, padding: 32 }}>
        {/* Header */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
            <div style={{ width: 8, height: 32, background: 'linear-gradient(180deg,#6366f1,#818cf8)', borderRadius: 4 }} />
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, letterSpacing: '-0.5px' }}>Periapsis</h1>
            <span style={{ fontSize: 11, background: '#1e293b', padding: '2px 8px', borderRadius: 99, color: '#64748b', fontWeight: 500 }}>v0.1 — scaffold</span>
          </div>
          <p style={{ margin: 0, fontSize: 13, color: '#475569' }}>Ops Web App · MSW fixture verification</p>
        </div>

        {/* MSW badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 24, padding: '8px 12px', background: mswActive ? '#052e16' : '#1e1b0e', border: `1px solid ${mswActive ? '#16a34a' : '#854d0e'}`, borderRadius: 8 }}>
          <StatusDot ok={mswActive} />
          <span style={{ fontSize: 13, color: mswActive ? '#4ade80' : '#fbbf24' }}>
            {mswActive ? 'Mock Service Worker active' : 'MSW not active — set VITE_USE_MOCKS=true'}
          </span>
        </div>

        {/* Data rows */}
        <div style={{ background: '#1e293b', borderRadius: 12, padding: '4px 16px', marginBottom: 24 }}>
          <DataRow label="Flights"  count={flights.data?.length  ?? 0} ok={flights.isSuccess} />
          <DataRow label="Crew"     count={crew.data?.length     ?? 0} ok={crew.isSuccess} />
          <DataRow label="Aircraft" count={aircraft.data?.length ?? 0} ok={aircraft.isSuccess} />
          <DataRow label="Stations" count={stations.data?.length ?? 0} ok={stations.isSuccess} />
          <DataRow label="Alerts"   count={alerts.data?.length   ?? 0} ok={alerts.isSuccess} />
          <DataRow label="Agents"   count={agents.data?.length   ?? 0} ok={agents.isSuccess} />
        </div>

        {/* Overall status */}
        <div style={{ textAlign: 'center', fontSize: 13, color: allOk ? '#4ade80' : '#94a3b8' }}>
          {allOk
            ? '✓ All fixture endpoints responding — ready for Phase 1'
            : 'Loading fixture data…'}
        </div>
      </div>
    </div>
  );
}
