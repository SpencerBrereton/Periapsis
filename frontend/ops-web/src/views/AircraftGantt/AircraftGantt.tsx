import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useOpsStore } from '../../store/useOpsStore';
import { useWebSocket } from '../../hooks/useWebSocket';
import type { Aircraft } from '../../types/aircraft';
import type { Flight } from '../../types/flight';
import type { CrewMember } from '../../types/crew';
import { getPool } from '../../workers/workerPool';

interface LegalityResult {
  isLegal: boolean;
  details: Record<string, boolean>;
  margin: number;
}

const get = <T,>(url: string) => fetch(url).then<T>((r) => r.json());

const startOfDay = (d: Date) => {
  const res = new Date(d);
  res.setUTCHours(0, 0, 0, 0);
  return res;
};

const endOfDay = (d: Date) => {
  const res = new Date(d);
  res.setUTCHours(23, 59, 59, 999);
  return res;
};

const diffInMinutes = (d1: Date, d2: Date) => Math.floor((d1.getTime() - d2.getTime()) / 60000);

const addUtcDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
};

const toUtcDateInputValue = (date: Date) => date.toISOString().slice(0, 10);

const fromUtcDateInputValue = (value: string) => new Date(`${value}T00:00:00Z`);

const formatTickLabel = (date: Date, spanHours: number) => {
  const iso = date.toISOString();
  if (spanHours > 168) return iso.slice(0, 10);
  if (spanHours > 48) return `${iso.slice(5, 10)} ${iso.slice(11, 16)}Z`;
  return `${iso.slice(11, 16)}Z`;
};

const getTickStepMinutes = (spanMinutes: number) => {
  if (spanMinutes <= 12 * 60) return 30;
  if (spanMinutes <= 48 * 60) return 60;
  if (spanMinutes <= 7 * 24 * 60) return 180;
  if (spanMinutes <= 21 * 24 * 60) return 360;
  return 720;
};

export default function AircraftGantt() {
  const todayUtc = useMemo(() => startOfDay(new Date()), []);
  const [zoom, setZoom] = useState(1.0);
  const [rangeStart, setRangeStart] = useState(() => toUtcDateInputValue(todayUtc));
  const [rangeEnd, setRangeEnd] = useState(() => toUtcDateInputValue(todayUtc));
  const [rangeTouched, setRangeTouched] = useState(false);

  const queryClient = useQueryClient();
  const selectedFlightId = useOpsStore((state) => state.selectedFlightId);
  const setSelectedFlightId = useOpsStore((state) => state.setSelectedFlightId);
  const { lastMessage } = useWebSocket();

  const aircraftQuery = useQuery({
    queryKey: ['aircraft'],
    queryFn: () => get<Aircraft[]>('/platform/v1/aircraft'),
  });

  const flightsQuery = useQuery({
    queryKey: ['flights'],
    queryFn: () => get<Flight[]>('/platform/v1/flights'),
  });

  const crewQuery = useQuery({
    queryKey: ['platform', 'crew'],
    queryFn: () => get<CrewMember[]>('/platform/v1/crew'),
  });

  const [draggedOverFlightId, setDraggedOverFlightId] = useState<string | null>(null);
  const [legalityPreview, setLegalityPreview] = useState<LegalityResult | null>(null);
  const workerPool = useMemo(() => getPool('/src/workers/legalityWorker.ts'), []);

  const autoRange = useMemo(() => {
    const flights = flightsQuery.data ?? [];
    if (flights.length === 0) return null;

    const starts = flights
      .map((f) => new Date(f.actual_out || f.scheduled_departure_utc).getTime())
      .filter((ms) => Number.isFinite(ms));
    const ends = flights
      .map((f) => new Date(f.actual_in || f.scheduled_arrival_utc).getTime())
      .filter((ms) => Number.isFinite(ms));

    if (starts.length === 0 || ends.length === 0) return null;

    const earliest = new Date(Math.min(...starts));
    const latest = new Date(Math.max(...ends));
    return {
      start: toUtcDateInputValue(startOfDay(earliest)),
      end: toUtcDateInputValue(startOfDay(latest)),
    };
  }, [flightsQuery.data]);

  const displayRangeStart = !rangeTouched && autoRange ? autoRange.start : rangeStart;
  const displayRangeEnd = !rangeTouched && autoRange ? autoRange.end : rangeEnd;

  const handleDragOver = async (e: React.DragEvent, f: Flight) => {
    e.preventDefault();
    const crewId = e.dataTransfer.getData('crewId');
    if (!crewId) return;

    if (draggedOverFlightId === f.id) return;
    setDraggedOverFlightId(f.id);

    const member = crewQuery.data?.find((m) => m.id === crewId);
    if (member) {
      const start = new Date(f.scheduled_departure_utc);
      const end = new Date(f.scheduled_arrival_utc);
      const durationHrs = (end.getTime() - start.getTime()) / 3600000;

      const task = await workerPool.exec({
        type: 'CHECK_LEGALITY',
        payload: {
          actuals: member.actuals,
          limits: member.limits,
          newAssignmentHrs: durationHrs,
        },
      });

      requestAnimationFrame(() => {
        setLegalityPreview(task.result as LegalityResult);
      });
    }
  };

  const handleDragLeave = () => {
    setDraggedOverFlightId(null);
    setLegalityPreview(null);
  };

  const handleDrop = async (e: React.DragEvent, flightId: string) => {
    e.preventDefault();
    const crewId = e.dataTransfer.getData('crewId');
    setDraggedOverFlightId(null);
    setLegalityPreview(null);

    if (!crewId) return;

    try {
      const response = await fetch('/crew/v1/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ crewId, flightId }),
      });
      const result = await response.json();
      alert(`Crew Assigned via Agentic Proposal!\nRationale: ${result.proposal.rationale}`);
      queryClient.invalidateQueries({ queryKey: ['flights'] });
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (lastMessage?.type === 'ENTITY_UPDATE' && lastMessage.entity_type === 'flight') {
      const updatedFlight = lastMessage.payload as Partial<Flight> & { id: string };
      queryClient.setQueryData(['flights'], (old: Flight[] | undefined) => {
        if (!old) return old;
        return old.map((f) => (f.id === updatedFlight.id ? { ...f, ...updatedFlight } : f));
      });
    }
  }, [lastMessage, queryClient]);

  const normalizedRange = useMemo(() => {
    const start = fromUtcDateInputValue(displayRangeStart);
    const end = fromUtcDateInputValue(displayRangeEnd);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return { start: todayUtc, end: endOfDay(todayUtc) };
    }

    if (start.getTime() <= end.getTime()) {
      return { start: startOfDay(start), end: endOfDay(end) };
    }

    return { start: startOfDay(end), end: endOfDay(start) };
  }, [displayRangeStart, displayRangeEnd, todayUtc]);

  const timelineStart = normalizedRange.start;
  const timelineEnd = normalizedRange.end;
  const totalMinutes = Math.max(1, diffInMinutes(timelineEnd, timelineStart));
  const totalHours = totalMinutes / 60;
  const stepMinutes = getTickStepMinutes(totalMinutes);
  const timelineWidthPx = Math.max(720, (totalMinutes / 60) * 100 * zoom);

  const getPos = (iso: string) => {
    const d = new Date(iso);
    const mins = (d.getTime() - timelineStart.getTime()) / 60000;
    return (mins / totalMinutes) * 100;
  };

  const getFlightTimes = (f: Flight) => {
    const start = f.actual_out || f.scheduled_departure_utc;
    const end = f.actual_in || f.scheduled_arrival_utc;
    return { start, end };
  };

  const byTail = useMemo(() => {
    const map = new Map<string, Flight[]>();
    const flights = flightsQuery.data ?? [];
    flights.forEach((f) => {
      if (!f.aircraft_id) return;

      const start = new Date(f.actual_out || f.scheduled_departure_utc);
      const end = new Date(f.actual_in || f.scheduled_arrival_utc);
      if (end < timelineStart || start > timelineEnd) return;

      if (!map.has(f.aircraft_id)) map.set(f.aircraft_id, []);
      map.get(f.aircraft_id)!.push(f);
    });

    map.forEach((list) => {
      list.sort(
        (a, b) =>
          new Date(a.scheduled_departure_utc).getTime() - new Date(b.scheduled_departure_utc).getTime(),
      );
    });

    return map;
  }, [flightsQuery.data, timelineStart, timelineEnd]);

  const ticks = useMemo(() => {
    const items: Date[] = [];
    const startCursor = new Date(timelineStart);
    const remainder = startCursor.getUTCMinutes() % stepMinutes;
    startCursor.setUTCMinutes(startCursor.getUTCMinutes() - remainder, 0, 0);

    for (let cursor = startCursor; cursor <= timelineEnd; cursor = new Date(cursor.getTime() + stepMinutes * 60000)) {
      items.push(cursor);
    }

    if (items.length === 0 || items[0].getTime() !== timelineStart.getTime()) {
      items.unshift(new Date(timelineStart));
    }

    const last = items[items.length - 1];
    if (last.getTime() !== timelineEnd.getTime()) {
      items.push(new Date(timelineEnd));
    }

    return items;
  }, [stepMinutes, timelineStart, timelineEnd]);

  const renderTurnTime = (f1: Flight, f2: Flight) => {
    const duration = diffInMinutes(new Date(f2.scheduled_departure_utc), new Date(f1.scheduled_arrival_utc));
    if (duration <= 0) return null;

    const left = getPos(f1.scheduled_arrival_utc);
    const right = 100 - getPos(f2.scheduled_departure_utc);

    return (
      <div key={`turn-${f1.id}-${f2.id}`} className="gantt-turn-annot" style={{ left: `${left}%`, right: `${right}%`, justifyContent: 'center' }}>
        <span>{duration}m turn</span>
      </div>
    );
  };

  const fitAllFlights = () => {
    setRangeTouched(true);
    const flights = flightsQuery.data ?? [];
    if (flights.length === 0) return;

    const starts = flights
      .map((f) => new Date(f.actual_out || f.scheduled_departure_utc).getTime())
      .filter((ms) => Number.isFinite(ms));
    const ends = flights
      .map((f) => new Date(f.actual_in || f.scheduled_arrival_utc).getTime())
      .filter((ms) => Number.isFinite(ms));

    if (starts.length === 0 || ends.length === 0) return;

    const earliest = new Date(Math.min(...starts));
    const latest = new Date(Math.max(...ends));
    setRangeStart(toUtcDateInputValue(startOfDay(earliest)));
    setRangeEnd(toUtcDateInputValue(startOfDay(latest)));
  };

  return (
    <div className="view-container">
      <div className="view-header">
        <div className="view-title-group">
          <h1 className="view-title">Aircraft Gantt</h1>
          <span className="view-subtitle">Live fleet utilisation & timeline</span>
        </div>

        <div className="toolbar gantt-toolbar">
          <div className="gantt-toolbar-section">
            <span className="gantt-toolbar-label">Timeline range</span>
            <div className="gantt-toolbar-card">
              <div className="date-range-controls">
                <label className="date-range-field">
                  <span>Start</span>
                  <input
                    type="date"
                    className="form-input gantt-date-input"
                    value={rangeStart}
                    onChange={(e) => {
                      setRangeTouched(true);
                      setRangeStart(e.target.value);
                    }}
                  />
                </label>
                <label className="date-range-field">
                  <span>End</span>
                  <input
                    type="date"
                    className="form-input gantt-date-input"
                    value={rangeEnd}
                    onChange={(e) => {
                      setRangeTouched(true);
                      setRangeEnd(e.target.value);
                    }}
                  />
                </label>
              </div>

              <div className="gantt-chip-group" role="group" aria-label="Quick date ranges">
                <button
                  className="toolbar-btn gantt-chip"
                  type="button"
                  onClick={() => {
                    setRangeTouched(true);
                    const start = toUtcDateInputValue(todayUtc);
                    const end = toUtcDateInputValue(addUtcDays(todayUtc, 2));
                    setRangeStart(start);
                    setRangeEnd(end);
                  }}
                >
                  3D
                </button>
                <button
                  className="toolbar-btn gantt-chip"
                  type="button"
                  onClick={() => {
                    setRangeTouched(true);
                    const start = toUtcDateInputValue(todayUtc);
                    const end = toUtcDateInputValue(addUtcDays(todayUtc, 6));
                    setRangeStart(start);
                    setRangeEnd(end);
                  }}
                >
                  7D
                </button>
                <button className="toolbar-btn gantt-chip" type="button" onClick={fitAllFlights}>
                  Fit all
                </button>
              </div>
            </div>
          </div>

          <div className="gantt-toolbar-section gantt-toolbar-section-compact">
            <span className="gantt-toolbar-label">Zoom</span>
            <div className="gantt-toolbar-card gantt-toolbar-card-compact">
              <div className="zoom-controls">
                <button
                  className="toolbar-btn gantt-zoom-btn"
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.25, Math.round((z - 0.25) * 4) / 4))}
                  aria-label="Zoom out"
                >
                  -
                </button>
                <div className="gantt-zoom-slider-wrap">
                  <input
                    className="zoom-slider"
                    type="range"
                    min="0.25"
                    max="8"
                    step="0.25"
                    value={zoom}
                    onChange={(e) => setZoom(parseFloat(e.target.value))}
                    aria-label="Zoom level"
                  />
                </div>
                <span className="zoom-value">{Math.round(zoom * 100)}%</span>
                <button
                  className="toolbar-btn gantt-zoom-btn"
                  type="button"
                  onClick={() => setZoom((z) => Math.min(8, Math.round((z + 0.25) * 4) / 4))}
                  aria-label="Zoom in"
                >
                  +
                </button>
                <button className="toolbar-btn gantt-chip" type="button" onClick={() => setZoom(1.0)}>
                  Reset
                </button>
              </div>
            </div>
          </div>

          <div className="view-header-meta gantt-meta">
            <span className="badge badge-blue">{aircraftQuery.data?.length ?? 0} Aircraft</span>
          </div>
        </div>
      </div>

      <div className="gantt-wrapper" style={{ '--hour-width': `${100 * zoom}px`, '--timeline-width': `${timelineWidthPx}px` } as React.CSSProperties}>
        <div className="gantt-container">
          <div className="gantt-header-row">
            <div className="gantt-axis" style={{ display: 'flex' }}>
              {ticks.map((tick) => (
                <span
                  key={tick.toISOString()}
                  className="gantt-tick"
                  style={{ left: `${((tick.getTime() - timelineStart.getTime()) / totalMinutes) * 100}%` }}
                >
                  {formatTickLabel(tick, totalHours)}
                </span>
              ))}
            </div>
          </div>

          {(aircraftQuery.data ?? []).map((ac) => {
            const tailFlights = byTail.get(ac.id) || byTail.get(ac.tail_number) || [];
            const isMaint = ac.status === 'IN_MAINTENANCE' || ac.status === 'UNSERVICEABLE_AOG';

            return (
              <div key={ac.id} className="gantt-row">
                <div className="gantt-label">
                  <span className="font-mono font-semibold">{ac.tail_number}</span>
                  <span className="gantt-label-sub">
                    {ac.type} • {ac.base}
                  </span>
                </div>
                <div className="gantt-track">
                  <div className="gantt-now" style={{ left: `${getPos(new Date().toISOString())}%` }} />

                  {isMaint && (
                    <div
                      className="gantt-bar gantt-bar-maintenance"
                      style={{ left: '0%', right: '0%' }}
                      title={`AIRCRAFT ${ac.status}: ${ac.maintenance_type || ac.aog_reason || 'Scheduled maintenance'}`}
                    >
                      <span className="gantt-bar-label">{ac.status}</span>
                    </div>
                  )}

                  {!isMaint &&
                    tailFlights.map((f, idx) => {
                      const { start, end } = getFlightTimes(f);
                      const left = getPos(start);
                      const right = 100 - getPos(end);
                      const isSelected = selectedFlightId === f.id;
                      const isDraggedOver = draggedOverFlightId === f.id;
                      const isIllegal = isDraggedOver && legalityPreview && !legalityPreview.isLegal;

                      return (
                        <div key={f.id}>
                          <div
                            className={`gantt-bar gantt-bar-flight gantt-bar-${f.status.toLowerCase()} ${isSelected ? 'selected' : ''} ${isDraggedOver ? 'drag-over' : ''} ${isIllegal ? 'illegal-target' : ''}`}
                            style={{ left: `${left}%`, right: `${right}%` }}
                            onDragOver={(e) => handleDragOver(e, f)}
                            onDragLeave={handleDragLeave}
                            onDrop={(e) => handleDrop(e, f.id)}
                            onClick={() => setSelectedFlightId(f.id)}
                            title={`${f.flight_number}: ${f.origin} → ${f.destination} (${f.status})`}
                          >
                            <span className="gantt-bar-label">{f.flight_number}</span>
                            {isDraggedOver && legalityPreview && (
                              <div className="legality-popover">{legalityPreview.isLegal ? '✓ LEGAL' : '✕ ILLEGAL'}</div>
                            )}
                          </div>
                          {tailFlights[idx + 1] && renderTurnTime(f, tailFlights[idx + 1])}
                        </div>
                      );
                    })}
                </div>
              </div>
            );
          })}
        </div>

        {aircraftQuery.isLoading && <div className="table-loading">Loading fleet data...</div>}
      </div>
    </div>
  );
}
