import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
} from '@tanstack/react-table';
import type { Station, Gate, GroundServiceTurn, ServiceType } from '../../types/station';
import type { Alert } from '../../types/alert';
import IrropsPanel from './IrropsPanel';
import GateDetailPanel from './GateDetailPanel';
import GateReassignModal from './GateReassignModal';
import GroundServicesTable from './GroundServicesTable';
import DelayCodePanel from './DelayCodePanel';
import './StationView.css';

const get = <T,>(url: string) => fetch(url).then<T>((r) => r.json());

const columnHelper = createColumnHelper<Gate>();

const SVC_ABBREV: Partial<Record<ServiceType, string>> = {
  FUEL: 'FL', CATERING: 'CT', CLEANING: 'CL', PUSHBACK: 'PB',
  DEICING: 'IC', BAGGAGE_IN: 'BI', BAGGAGE_OUT: 'BO', WATER: 'H2', LAVATORY: 'LV',
};

const ICAO: Record<string, string> = { JFK: 'KJFK', ORD: 'KORD', LAX: 'KLAX' };

function ServiceIconRow({ services }: { services: Gate['services'] }) {
  return (
    <div className="service-icon-row">
      {services.map((svc) => (
        <span
          key={svc.type}
          className={`service-icon svc-${svc.status.toLowerCase()}`}
          title={`${svc.label}: ${svc.status.replace('_', ' ')}${svc.provider ? ` (${svc.provider})` : ''}`}
        >
          {SVC_ABBREV[svc.type] ?? svc.type.slice(0, 2)}
        </span>
      ))}
    </div>
  );
}

function GateMapView({
  gates,
  selectedGateId,
  onSelect,
}: {
  gates: Gate[];
  selectedGateId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="gate-map">
      {gates.map((g) => (
        <div
          key={g.id}
          className={`gate-map-card ${g.status.toLowerCase()} ${selectedGateId === g.id ? 'selected' : ''}`}
          onClick={() => onSelect(g.id)}
        >
          <div className="gate-map-label">{g.label}</div>
          {g.tail_number && <div className="gate-map-tail">{g.tail_number}</div>}
          <div className="gate-map-status">{g.status}</div>
          {g.outbound_std && (
            <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 2 }}>
              STD {g.outbound_std.slice(11, 16)}Z
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function alertCountForGate(gate: Gate, alerts: Alert[]): number {
  return alerts.filter(
    (a) =>
      a.status !== 'ACKNOWLEDGED' &&
      ((a.entity_type === 'aircraft' && a.entity_id === gate.aircraft_id) ||
        (a.entity_type === 'flight' &&
          (a.entity_id === gate.outbound_flight_id || a.entity_id === gate.inbound_flight_id)))
  ).length;
}

export default function StationView() {
  const [selectedStationIata, setSelectedStationIata] = useState('JFK');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [selectedGateId, setSelectedGateId] = useState<string | null>(null);
  const [showGroundServices, setShowGroundServices] = useState(false);
  const [showDelayCode, setShowDelayCode] = useState(false);
  const [delayFlightId, setDelayFlightId] = useState<string | null>(null);
  const [irropsProposalDismissed, setIrropsProposalDismissed] = useState(false);
  const [showReassign, setShowReassign] = useState(false);
  const [sorting, setSorting] = useState<SortingState>([]);

  // ── Queries ────────────────────────────────────────────────
  const stationsQuery = useQuery({
    queryKey: ['stations'],
    queryFn: () => get<Station[]>('/api/stations'),
  });

  const stationQuery = useQuery({
    queryKey: ['station', selectedStationIata],
    queryFn: () => get<Station>(`/platform/v1/stations/${ICAO[selectedStationIata] ?? selectedStationIata}`),
    enabled: !!selectedStationIata,
  });

  const groundServicesQuery = useQuery({
    queryKey: ['ground-services', selectedStationIata],
    queryFn: () => get<GroundServiceTurn[]>(`/ops/v1/stations/${ICAO[selectedStationIata] ?? selectedStationIata}/ground-services`),
    enabled: !!selectedStationIata,
  });

  const alertsQuery = useQuery({
    queryKey: ['alerts'],
    queryFn: () => get<Alert[]>('/platform/v1/alerts'),
    refetchInterval: 10000,
  });

  const station = stationQuery.data ?? null;
  const alerts = useMemo(() => alertsQuery.data ?? [], [alertsQuery.data]);
  const selectedGate = station?.gates.find((g) => g.id === selectedGateId) ?? null;

  const pendingProposal =
    !irropsProposalDismissed && station?.irrops_proposal?.status === 'PENDING'
      ? station.irrops_proposal
      : null;

  // ── TanStack table columns ─────────────────────────────────
  const columns = useMemo(
    () => [
      columnHelper.accessor('label', {
        header: 'Gate',
        size: 80,
        cell: (info) => <strong style={{ fontFamily: 'monospace' }}>{info.getValue()}</strong>,
      }),
      columnHelper.accessor('status', {
        header: 'Status',
        size: 120,
        cell: (info) => (
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className={`gate-status-indicator ${info.getValue().toLowerCase()}`} />
            <span className={`gate-status-pill ${info.getValue().toLowerCase()}`}>{info.getValue()}</span>
          </span>
        ),
      }),
      columnHelper.accessor('tail_number', {
        header: 'Tail',
        size: 100,
        cell: (info) => (
          <span style={{ fontFamily: 'monospace', color: info.getValue() ? 'var(--text-main)' : 'var(--text-muted)' }}>
            {info.getValue() ?? '—'}
          </span>
        ),
      }),
      columnHelper.accessor('inbound_etd', {
        header: 'Inbound ETD',
        size: 110,
        cell: (info) => info.getValue() ? info.getValue()!.slice(11, 16) + 'Z' : '—',
      }),
      columnHelper.accessor('gate_ready_utc', {
        header: 'Gate Ready',
        size: 100,
        cell: (info) => (
          <span style={{ color: info.getValue() ? 'var(--accent-hover)' : 'var(--text-muted)' }}>
            {info.getValue() ? info.getValue()!.slice(11, 16) + 'Z' : '—'}
          </span>
        ),
      }),
      columnHelper.accessor('outbound_std', {
        header: 'Outbound STD',
        size: 120,
        cell: (info) => info.getValue() ? info.getValue()!.slice(11, 16) + 'Z' : '—',
      }),
      columnHelper.accessor('services', {
        header: 'Services',
        size: 180,
        enableSorting: false,
        cell: (info) =>
          info.getValue().length > 0 ? (
            <ServiceIconRow services={info.getValue()} />
          ) : (
            <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>—</span>
          ),
      }),
      columnHelper.display({
        id: 'alerts',
        header: '!',
        size: 50,
        cell: (info) => {
          const count = alertCountForGate(info.row.original, alerts);
          return count > 0 ? (
            <span
              className="alert-dot-badge"
              style={{ background: 'var(--danger)', minWidth: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', fontSize: 11, fontWeight: 900, color: 'white' }}
            >
              {count}
            </span>
          ) : null;
        },
      }),
    ],
    [alerts]
  );

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: station?.gates ?? [],
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const { rows } = table.getRowModel();

  // ── Counts for header ──────────────────────────────────────
  const statusCounts = useMemo(() => {
    const gates = station?.gates ?? [];
    return {
      total: gates.length,
      available: gates.filter((g) => g.status === 'AVAILABLE').length,
      occupied: gates.filter((g) => g.status === 'OCCUPIED').length,
      conflict: gates.filter((g) => g.status === 'CONFLICT').length,
      maintenance: gates.filter((g) => g.status === 'MAINTENANCE').length,
    };
  }, [station]);

  const openDelayCode = (flightId: string) => {
    setDelayFlightId(flightId);
    setShowDelayCode(true);
  };

  return (
    <div className="view-container">
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="view-header">
        <div className="view-title-group">
          <h1 className="view-title">Station View</h1>
          <span className="view-subtitle">Ground operations &amp; gate status</span>
        </div>

        <div className="toolbar" style={{ alignItems: 'center' }}>
          <select
            className="station-selector"
            value={selectedStationIata}
            onChange={(e) => {
              setSelectedStationIata(e.target.value);
              setSelectedGateId(null);
              setIrropsProposalDismissed(false);
            }}
          >
            {stationsQuery.data?.map((s) => (
              <option key={s.iata} value={s.iata}>
                {s.iata} — {s.city} {s.hub ? '(Hub)' : ''}
              </option>
            ))}
          </select>

          <button
            className={`toolbar-btn ${viewMode === 'list' ? 'toolbar-btn-active' : ''}`}
            onClick={() => setViewMode('list')}
          >
            Gate List
          </button>
          <button
            className={`toolbar-btn ${viewMode === 'map' ? 'toolbar-btn-active' : ''}`}
            onClick={() => setViewMode('map')}
          >
            Gate Map
          </button>
          <button className="toolbar-btn" onClick={() => setShowGroundServices(true)}>
            Ground Services
          </button>

          {statusCounts.conflict > 0 && (
            <span className="badge badge-red">{statusCounts.conflict} conflict{statusCounts.conflict > 1 ? 's' : ''}</span>
          )}
          <span className="badge badge-neutral">{statusCounts.total} gates</span>
        </div>
      </div>

      {/* Status legend row */}
      {station && (
        <div style={{ display: 'flex', gap: 16, marginBottom: 16, fontSize: 12, color: 'var(--text-muted)', flexWrap: 'wrap' }}>
          {statusCounts.available > 0 && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span className="gate-status-indicator available" /> {statusCounts.available} Available
            </span>
          )}
          {statusCounts.occupied > 0 && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span className="gate-status-indicator occupied" /> {statusCounts.occupied} Occupied
            </span>
          )}
          {statusCounts.conflict > 0 && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span className="gate-status-indicator conflict" /> {statusCounts.conflict} Conflict
            </span>
          )}
          {statusCounts.maintenance > 0 && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span className="gate-status-indicator maintenance" /> {statusCounts.maintenance} Maintenance
            </span>
          )}
        </div>
      )}

      {/* ── IRROPS panel (auto-surfaces) ───────────────────── */}
      {pendingProposal && (
        <IrropsPanel
          proposal={pendingProposal}
          stationIata={selectedStationIata}
          onDismiss={() => setIrropsProposalDismissed(true)}
        />
      )}

      {/* ── Gate List ──────────────────────────────────────── */}
      {viewMode === 'list' && (
        <div className="tanstack-table-wrapper">
          {stationQuery.isLoading ? (
            <p className="table-loading" style={{ padding: 24 }}>Loading gates…</p>
          ) : (
            <table className="data-table">
              <thead style={{ position: 'sticky', top: 0, zIndex: 1, background: 'var(--bg-surface)' }}>
                {table.getHeaderGroups().map((hg) => (
                  <tr key={hg.id}>
                    {hg.headers.map((header) => (
                      <th
                        key={header.id}
                        style={{ width: header.getSize(), cursor: header.column.getCanSort() ? 'pointer' : 'default' }}
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {header.column.getIsSorted() === 'asc' ? ' ▴' : header.column.getIsSorted() === 'desc' ? ' ▾' : ''}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody>
                {rows.map((row) => {
                  const isSelected = row.original.id === selectedGateId;
                  return (
                    <tr
                      key={row.id}
                      className={`data-table-row ${isSelected ? 'selected' : ''}`}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setSelectedGateId(isSelected ? null : row.original.id)}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} style={{ width: cell.column.getSize() }}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── Gate Map ───────────────────────────────────────── */}
      {viewMode === 'map' && !stationQuery.isLoading && (
        <GateMapView
          gates={station?.gates ?? []}
          selectedGateId={selectedGateId}
          onSelect={(id) => setSelectedGateId((prev) => (prev === id ? null : id))}
        />
      )}

      {/* ── Gate Detail Panel ──────────────────────────────── */}
      <GateDetailPanel
        gate={selectedGate}
        station={station}
        alerts={alerts}
        onClose={() => setSelectedGateId(null)}
        onReassign={() => setShowReassign(true)}
        onDelayCode={openDelayCode}
      />

      {/* ── Gate Reassignment Modal ────────────────────────── */}
      {showReassign && selectedGate && station && (
        <GateReassignModal
          station={station}
          currentGate={selectedGate}
          suggestedGateLabel={station.irrops_proposal?.proposed_gate_change?.proposed_gate ?? null}
          onClose={() => setShowReassign(false)}
          onSuccess={() => {
            setShowReassign(false);
            setSelectedGateId(null);
          }}
        />
      )}

      {/* ── Ground Services Table ──────────────────────────── */}
      {showGroundServices && (
        <GroundServicesTable
          stationIata={selectedStationIata}
          turns={groundServicesQuery.data ?? []}
          onClose={() => setShowGroundServices(false)}
        />
      )}

      {/* ── Delay Code Panel ───────────────────────────────── */}
      {showDelayCode && (
        <DelayCodePanel
          flightId={delayFlightId}
          onClose={() => {
            setShowDelayCode(false);
            setDelayFlightId(null);
          }}
        />
      )}
    </div>
  );
}
