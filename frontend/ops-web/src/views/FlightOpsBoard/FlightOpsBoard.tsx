import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  createColumnHelper,
  getSortedRowModel,
  type SortingState,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useOpsStore } from '../../store/useOpsStore';
import { useWebSocket } from '../../hooks/useWebSocket';
import { getPool } from '../../workers/workerPool';
import FlightDetailPanel from './FlightDetailPanel';
import AlertBadgeColumn from './AlertBadgeColumn';
import type { Flight } from '../../types/flight';
import type { Alert } from '../../types/alert';

const get = <T,>(url: string) => fetch(url).then<T>((r) => r.json());
const columnHelper = createColumnHelper<Flight>();

function getHeaderClass(columnId: string) {
  switch (columnId) {
    case 'alerts':
      return 'flight-board-th table-cell-alert is-center';
    case 'flight_number':
      return 'flight-board-th table-cell-flight';
    case 'origin':
    case 'destination':
      return 'flight-board-th is-center';
    case 'scheduled_departure_utc':
    case 'estimated_departure_utc':
    case 'status':
    case 'crew_count':
      return 'flight-board-th is-center';
    case 'aircraft_id':
      return 'flight-board-th is-center';
    default:
      return 'flight-board-th';
  }
}

function getCellClass(columnId: string) {
  switch (columnId) {
    case 'alerts':
      return 'flight-board-td table-cell-alert is-center';
    case 'flight_number':
      return 'flight-board-td table-cell-flight';
    case 'origin':
    case 'destination':
      return 'flight-board-td is-center';
    case 'scheduled_departure_utc':
    case 'estimated_departure_utc':
    case 'status':
    case 'crew_count':
      return 'flight-board-td is-center';
    case 'aircraft_id':
      return 'flight-board-td is-center';
    default:
      return 'flight-board-td';
  }
}

export default function FlightOpsBoard() {
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const selectedFlightId = useOpsStore((s) => s.selectedFlightId);
  const setSelectedFlightId = useOpsStore((s) => s.setSelectedFlightId);

  const [alertsOnly, setAlertsOnly] = useState(false);
  const [rowData, setRowData] = useState<Flight[]>([]);
  const [sorting, setSorting] = useState<SortingState>([{ id: 'estimated_departure_utc', desc: false }]);

  const flightsQuery = useQuery({
    queryKey: ['flights'],
    queryFn: () => get<Flight[]>('/platform/v1/flights'),
  });

  const alertsQuery = useQuery({
    queryKey: ['alerts'],
    queryFn: () => get<Alert[]>('/platform/v1/alerts'),
  });

  const { lastMessage } = useWebSocket();

  useEffect(() => {
    if (lastMessage?.type === 'ENTITY_UPDATE' && lastMessage.entity_type === 'flight') {
      const update = lastMessage.payload as Partial<Flight> & { id: string };
      setRowData((prev) => prev.map((f) => (f.id === update.id ? { ...f, ...update } : f)));
    }
  }, [lastMessage]);

  useEffect(() => {
    if (flightsQuery.data) {
      const enriched = flightsQuery.data.map((f) => ({
        ...f,
        active_alerts: (alertsQuery.data || []).filter(
          (a) => a.entity_type === 'flight' && a.entity_id === f.id && a.status !== 'ACKNOWLEDGED',
        ),
        crew_count: 2,
      }));
      setRowData(enriched);
    }
  }, [flightsQuery.data, alertsQuery.data]);

  const handleSortChange = useCallback(
    async (newSorting: SortingState) => {
      setSorting(newSorting);
      if (rowData.length <= 500 || newSorting.length === 0) return;

      const pool = getPool('/src/workers/gridWorker.ts');
      const result = await pool.exec({
        type: 'SORT_FILTER',
        payload: {
          data: rowData,
          options: { sort: { column: newSorting[0].id, direction: newSorting[0].desc ? 'desc' : 'asc' } },
        },
      });

      if (result.type === 'SORT_FILTER_RESULT') {
        setRowData(result.result as Flight[]);
      }
    },
    [rowData],
  );

  const columns = useMemo(
    () => [
      columnHelper.accessor('active_alerts', {
        id: 'alerts',
        header: '!',
        size: 50,
        cell: (info) => <AlertBadgeColumn alerts={info.getValue()} />,
      }),
      columnHelper.accessor('flight_number', {
        header: 'Flight',
        cell: (info) => <span className="table-flight-number">{info.getValue()}</span>,
      }),
      columnHelper.accessor('origin', { header: 'Org', size: 72 }),
      columnHelper.accessor('destination', { header: 'Dest', size: 72 }),
      columnHelper.accessor('scheduled_departure_utc', {
        header: 'STD',
        cell: (info) => <span className="table-time">{info.getValue()?.slice(11, 16)}Z</span>,
      }),
      columnHelper.accessor('estimated_departure_utc', {
        header: 'ETD',
        cell: (info) => {
          const val = info.getValue();
          const std = info.row.original.scheduled_departure_utc;
          const isDelayed = val !== std;
          return <span className={isDelayed ? 'table-time table-time-delayed' : 'table-time'}>{val?.slice(11, 16)}Z</span>;
        },
      }),
      columnHelper.accessor('status', {
        header: 'Status',
        cell: (info) => <span className={`status-pill status-${info.getValue().toLowerCase()}`}>{info.getValue()}</span>,
      }),
      columnHelper.accessor('aircraft_id', { header: 'Aircraft' }),
      columnHelper.accessor('crew_count', { header: 'Crew', size: 60 }),
    ],
    [],
  );

  const filteredData = useMemo(() => {
    if (!alertsOnly) return rowData;
    return rowData.filter((f) => f.active_alerts && f.active_alerts.length > 0);
  }, [rowData, alertsOnly]);

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: filteredData,
    columns,
    state: { sorting },
    onSortingChange: (updater) => {
      const nextSorting = typeof updater === 'function' ? updater(sorting) : updater;
      handleSortChange(nextSorting);
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const { rows } = table.getRowModel();

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => tableContainerRef.current,
    estimateSize: () => 48,
    overscan: 10,
  });

  return (
    <div className="view-container">
      <div className="view-header">
        <div className="view-title-group">
          <h1 className="view-title">Flight Ops Board</h1>
          <span className="view-subtitle">Live fleet state and release control</span>
        </div>

        <div className="toolbar">
          <button className={`toolbar-btn ${alertsOnly ? 'toolbar-btn-active' : ''}`} onClick={() => setAlertsOnly((prev) => !prev)} type="button">
            ALERTS ONLY
          </button>
          <span className="badge badge-neutral board-metric">{filteredData.length} flights</span>
        </div>
      </div>

      <div ref={tableContainerRef} className="tanstack-table-wrapper flight-board-table">
        <table className="data-table">
          <thead className="flight-board-head">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id} className="flight-board-head-row">
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    className={getHeaderClass(header.column.id)}
                    style={{ width: header.getSize(), cursor: header.column.getCanSort() ? 'pointer' : 'default' }}
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    <span className="flight-board-th-label">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      <span className="flight-board-sort-indicator">
                        {header.column.getIsSorted() === 'asc' ? '^' : header.column.getIsSorted() === 'desc' ? 'v' : ''}
                      </span>
                    </span>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: 'relative' }}>
            {rowVirtualizer.getVirtualItems().map((virtualRow) => {
              const row = rows[virtualRow.index];
              const isSelected = row.original.id === selectedFlightId;
              return (
                <tr
                  key={row.id}
                  className={`data-table-row flight-board-row ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelectedFlightId(row.original.id)}
                  style={{
                    position: 'absolute',
                    top: 0,
                    transform: `translateY(${virtualRow.start}px)`,
                    width: '100%',
                    height: '48px',
                  }}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className={getCellClass(cell.column.id)}
                      style={{ width: cell.column.getSize() }}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <FlightDetailPanel />
    </div>
  );
}
