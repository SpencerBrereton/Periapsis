import React, { useState, useMemo, useEffect } from 'react';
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

// Native Date helpers to avoid external dependency issues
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

export default function AircraftGantt() {
  const [zoom, setZoom] = useState(1.0);
  const queryClient = useQueryClient();
  const selectedFlightId = useOpsStore((state) => state.selectedFlightId);
  const setSelectedFlightId = useOpsStore((state) => state.setSelectedFlightId);
  const { lastMessage } = useWebSocket();

  const aircraftQuery = useQuery({ 
    queryKey: ['aircraft'], 
    queryFn: () => get<Aircraft[]>('/platform/v1/aircraft') 
  });
  
  const flightsQuery = useQuery({ 
    queryKey: ['flights'], 
    queryFn: () => get<Flight[]>('/platform/v1/flights') 
  });

  const crewQuery = useQuery({
    queryKey: ['platform', 'crew'],
    queryFn: () => get<CrewMember[]>('/platform/v1/crew')
  });

  const [draggedOverFlightId, setDraggedOverFlightId] = useState<string | null>(null);
  const [legalityPreview, setLegalityPreview] = useState<LegalityResult | null>(null);
  const workerPool = useMemo(() => getPool('/src/workers/legalityWorker.ts'), []);

  const handleDragOver = async (e: React.DragEvent, f: Flight) => {
    e.preventDefault();
    const crewId = e.dataTransfer.getData('crewId');
    if (!crewId) return;

    if (draggedOverFlightId === f.id) return;
    setDraggedOverFlightId(f.id);

    const member = crewQuery.data?.find(m => m.id === crewId);
    if (member) {
      const start = new Date(f.scheduled_departure_utc);
      const end = new Date(f.scheduled_arrival_utc);
      const durationHrs = (end.getTime() - start.getTime()) / 3600000;

      const task = await workerPool.exec({
        type: 'CHECK_LEGALITY',
        payload: {
          actuals: member.actuals,
          limits: member.limits,
          newAssignmentHrs: durationHrs
        }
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
        body: JSON.stringify({ crewId, flightId })
      });
      const result = await response.json();
      alert(`Crew Assigned via Agentic Proposal!\nRationale: ${result.proposal.rationale}`);
      queryClient.invalidateQueries({ queryKey: ['flights'] });
    } catch (err) {
      console.error(err);
    }
  };

  // Handle WebSocket updates
  useEffect(() => {
    if (lastMessage?.type === 'ENTITY_UPDATE' && lastMessage.entity_type === 'flight') {
      const updatedFlight = lastMessage.payload;
      queryClient.setQueryData(['flights'], (old: Flight[] | undefined) => {
        if (!old) return old;
        return old.map(f => f.id === updatedFlight.id ? { ...f, ...updatedFlight } : f);
      });
    }
  }, [lastMessage, queryClient]);

  // Timeline window: Current day UTC (00:00 - 23:59)
  const today = startOfDay(new Date());
  const timelineStart = startOfDay(today);
  const timelineEnd = endOfDay(today);
  const totalMinutes = 24 * 60;

  const getPos = (iso: string) => {
    const d = new Date(iso);
    const mins = (d.getTime() - timelineStart.getTime()) / 60000;
    return (mins / totalMinutes) * 100;
  };

  const getFlightTimes = (f: Flight) => {
    // Priority: Actual Out/In -> Scheduled
    const start = f.actual_out || f.scheduled_departure_utc;
    const end = f.actual_in || f.scheduled_arrival_utc;
    return { start, end };
  };

  const byTail = useMemo(() => {
    const map = new Map<string, Flight[]>();
    const flights = flightsQuery.data ?? [];
    flights.forEach(f => {
      if (!f.aircraft_id) return;
      if (!map.has(f.aircraft_id)) map.set(f.aircraft_id, []);
      map.get(f.aircraft_id)!.push(f);
    });
    // Sort flights by time per tail
    map.forEach(list => {
      list.sort((a, b) => new Date(a.scheduled_departure_utc).getTime() - new Date(b.scheduled_departure_utc).getTime());
    });
    return map;
  }, [flightsQuery.data]);

  const renderTurnTime = (f1: Flight, f2: Flight) => {
    const duration = diffInMinutes(new Date(f2.scheduled_departure_utc), new Date(f1.scheduled_arrival_utc));
    if (duration <= 0) return null;

    const left = getPos(f1.scheduled_arrival_utc);
    const right = 100 - getPos(f2.scheduled_departure_utc);

    return (
      <div 
        key={`turn-${f1.id}-${f2.id}`} 
        className="gantt-turn-annot"
        style={{ left: `${left}%`, right: `${right}%`, justifyContent: 'center' }}
      >
        <span>{duration}m turn</span>
      </div>
    );
  };

  return (
    <div className="view-container">
      <div className="view-header">
        <div className="view-title-group">
          <h1 className="view-title">Aircraft Gantt</h1>
          <span className="view-subtitle">Live fleet utilisation & timeline</span>
        </div>
        <div className="toolbar">
          <div className="btn-group" style={{ display: 'flex', gap: '4px' }}>
            <button className="toolbar-btn" onClick={() => setZoom(Math.max(0.7, zoom - 0.1))}>−</button>
            <span style={{ fontSize: '12px', width: '40px', textAlign: 'center', lineHeight: '24px' }}>{Math.round(zoom * 100)}%</span>
            <button className="toolbar-btn" onClick={() => setZoom(Math.min(3, zoom + 1))}>+</button>
            <button className="toolbar-btn" onClick={() => setZoom(1.0)}>Reset</button>
          </div>
          <div className="view-header-meta">
            <span className="badge badge-blue">{aircraftQuery.data?.length ?? 0} Aircraft</span>
          </div>
        </div>
      </div>

      <div className="gantt-wrapper" style={{ '--hour-width': `${100 * zoom}px` } as any}>
        <div className="gantt-container">
          {/* UTC Time Axis */}
          <div className="gantt-header-row">
            <div className="gantt-axis" style={{ display: 'flex' }}>
              {Array.from({ length: 25 }, (_, i) => (
                <span 
                  key={i} 
                  className="gantt-tick" 
                  style={{ left: `${(i / 24) * 100}%` }}
                >
                  {i.toString().padStart(2, '0')}:00Z
                </span>
              ))}
            </div>
          </div>

          {/* Rows */}
          {(aircraftQuery.data ?? []).map((ac) => {
            const tailFlights = byTail.get(ac.id) || byTail.get(ac.tail_number) || [];
            const isMaint = ac.status === 'IN_MAINTENANCE' || ac.status === 'UNSERVICEABLE_AOG';
            
            return (
              <div key={ac.id} className="gantt-row">
                <div className="gantt-label">
                  <span className="font-mono font-semibold">{ac.tail_number}</span>
                  <span className="gantt-label-sub">{ac.type} • {ac.base}</span>
                </div>
                <div className="gantt-track">
                  {/* Now indicator line within track for better vertical alignment */}
                  <div 
                    className="gantt-now" 
                    style={{ left: `${getPos(new Date().toISOString())}%` }} 
                  />

                  {/* Maintenance blocks */}
                  {isMaint && (
                    <div 
                      className="gantt-bar gantt-bar-maintenance"
                      style={{ left: '0%', right: '0%' }}
                      title={`AIRCRAFT ${ac.status}: ${ac.maintenance_type || ac.aog_reason || 'Scheduled maintenance'}`}
                    >
                      <span className="gantt-bar-label">{ac.status}</span>
                    </div>
                  )}

                  {/* Flight blocks */}
                    {!isMaint && tailFlights.map((f, idx) => {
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
                              <div className="legality-popover">
                                {legalityPreview.isLegal ? '✓ LEGAL' : '✗ ILLEGAL'}
                              </div>
                            )}
                          </div>
                          {/* Turn duration visualization */}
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

