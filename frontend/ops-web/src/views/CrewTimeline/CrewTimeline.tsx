import { useState, useMemo } from 'react';
import type { DragEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { CrewMember } from '../../types/crew';
import './CrewTimeline.css';
import { getPool } from '../../workers/workerPool';

const PIXELS_PER_HOUR = 60;
const TIMELINE_START_OFFSET_HOURS = -24 * 7; // 7 days back
const TIMELINE_END_OFFSET_HOURS = 24; // 1 day forward

const get = <T,>(url: string) => fetch(url).then<T>((r) => r.json());

interface LegalityResult {
  isLegal: boolean;
  details: Record<string, boolean>;
  margin: number;
}

export default function CrewTimeline() {
  const [selectedCrew, setSelectedCrew] = useState<CrewMember | null>(null);
  const [draggedOverCrewId, setDraggedOverCrewId] = useState<string | null>(null);
  const [legalityPreview, setLegalityPreview] = useState<LegalityResult | null>(null);
  const workerPool = useMemo(() => getPool('/src/workers/legalityWorker.ts'), []);

  const { data: crew, isLoading } = useQuery({ 
    queryKey: ['platform', 'crew'], 
    queryFn: () => get<CrewMember[]>('/platform/v1/crew') 
  });

  const now = new Date();
  const viewStart = new Date(now.getTime() + TIMELINE_START_OFFSET_HOURS * 3600000);
  const viewEnd = new Date(now.getTime() + TIMELINE_END_OFFSET_HOURS * 3600000);
  const totalHours = (viewEnd.getTime() - viewStart.getTime()) / 3600000;

  const flightDeckCrew = useMemo(() => crew?.filter(m => m.role === 'FLIGHT_DECK') ?? [], [crew]);
  const cabinCrew = useMemo(() => crew?.filter(m => m.role === 'CABIN') ?? [], [crew]);

  const getTimeX = (timeStr: string) => {
    const time = new Date(timeStr);
    const offsetHrs = (time.getTime() - viewStart.getTime()) / 3600000;
    return offsetHrs * PIXELS_PER_HOUR;
  };

  const getWidth = (start: string, end: string) => {
    const startTime = new Date(start);
    const endTime = new Date(end);
    const durationHrs = (endTime.getTime() - startTime.getTime()) / 3600000;
    return durationHrs * PIXELS_PER_HOUR;
  };

  const handleDragOver = async (e: DragEvent, crewId: string) => {
    e.preventDefault();
    if (draggedOverCrewId === crewId) return;
    
    setDraggedOverCrewId(crewId);
    const member = crew?.find(m => m.id === crewId);
    if (member) {
      // Mock assignment: 4 hours
      const task = await workerPool.exec({
        type: 'CHECK_LEGALITY',
        payload: {
          actuals: member.actuals,
          limits: member.limits,
          newAssignmentHrs: 4
        }
      });
      
      requestAnimationFrame(() => {
        setLegalityPreview(task.result as LegalityResult);
      });
    }
  };

  const handleDragLeave = () => {
    setDraggedOverCrewId(null);
    setLegalityPreview(null);
  };

  const handleDrop = async (e: DragEvent, crewId: string) => {
    e.preventDefault();
    setDraggedOverCrewId(null);
    setLegalityPreview(null);
    
    const flightId = e.dataTransfer.getData('flightId') || 'FL123'; // Mock flight ID
    
    try {
      const response = await fetch('/crew/v1/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ crewId, flightId })
      });
      const result = await response.json();
      alert(`Assignment Successful!\nAgent Rationale: ${result.proposal.rationale}`);
    } catch (err) {
      console.error(err);
    }
  };

  const renderSection = (title: string, members: CrewMember[]) => (
    <div className="crew-section">
      <div className="section-header">{title}</div>
      {members.map(member => (
        <div 
          key={member.id} 
          className="crew-lane"
          onDragOver={(e) => handleDragOver(e, member.id)}
          onDragLeave={handleDragLeave}
          onDrop={(e) => handleDrop(e, member.id)}
        >
          <div 
            className="lane-info" 
            draggable 
            onDragStart={(e) => {
              e.dataTransfer.setData('crewId', member.id);
              e.dataTransfer.setData('crewRole', member.role);
              // Use an image or visual preview if needed
            }}
            onClick={() => setSelectedCrew(member)}
          >
            <div className="lane-name">{member.name}</div>
            <div className="lane-meta">{member.category} • {member.base}</div>
          </div>
          <div className="lane-content">
            {member.blocks.map(block => {
              const x = getTimeX(block.startTime);
              const w = getWidth(block.startTime, block.endTime);
              const isPast = new Date(block.endTime) < now;
              
              let isShortRest = false;
              if (block.type === 'REST') {
                const durationHrs = (new Date(block.endTime).getTime() - new Date(block.startTime).getTime()) / 3600000;
                if (durationHrs < 8) isShortRest = true;
              }

              return (
                <div
                  key={block.id}
                  className={`timeline-block block-${block.type.toLowerCase()} ${isPast ? 'block-past' : ''} ${block.status ? `status-${block.status.toLowerCase()}` : ''} ${isShortRest ? 'block-short' : ''}`}
                  style={{ left: x, width: w }}
                  onClick={() => setSelectedCrew(member)}
                  data-testid="timeline-block"
                >
                  <span className="block-label">
                    {block.type === 'FLIGHT' ? `${block.flightNumber} ${block.origin}-${block.destination}` : block.type}
                    {isShortRest && ' ⚠'}
                  </span>
                </div>
              );
            })}

            {/* Limit Bar */}
            <div className="limit-bar" data-testid="limit-bar">
              {Object.entries(member.limits).map(([key, limit]) => {
                const typedKey = key as keyof CrewMember['limits'];
                const actual = member.actuals[typedKey];
                const pct = (actual / limit) * 100;
                let status = '';
                if (pct >= 95) status = 'limit-red';
                else if (pct >= 80) status = 'limit-amber';
                
                return (
                  <div key={key} className="limit-segment" title={`${key}: ${actual}/${limit}`} data-testid={`limit-segment-${key}`}>
                    <div className={`limit-fill ${status}`} style={{ width: `${Math.min(100, pct)}%` }} />
                  </div>
                );
              })}
            </div>

            {/* Drag Overlay */}
            {draggedOverCrewId === member.id && legalityPreview && (
              <div 
                className={`legality-preview-overlay ${!legalityPreview.isLegal ? 'illegal' : ''}`}
                data-testid="legality-preview"
              >
                {legalityPreview.isLegal ? `✓ LEGAL (Margin: ${legalityPreview.margin}h)` : '✗ ILLEGAL'}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );

  const renderAxis = () => {
    const ticks = [];
    const startHour = new Date(viewStart);
    startHour.setMinutes(0, 0, 0);
    
    for (let i = 0; i < totalHours + 1; i++) {
      const tickTime = new Date(startHour.getTime() + i * 3600000);
      if (tickTime.getHours() % 6 === 0) {
        ticks.push(
          <div key={i} className="axis-tick" style={{ left: i * PIXELS_PER_HOUR }}>
            {tickTime.toLocaleDateString([], { day: '2-digit', month: 'short' })} {tickTime.getHours()}:00
          </div>
        );
      }
    }
    return <div className="timeline-axis">{ticks}</div>;
  };

  if (isLoading) return <div className="loading">Loading timeline...</div>;

  return (
    <div className="crew-timeline-container">
      <div className="timeline-header">
        <div className="view-title-group">
          <h1 className="view-title">Crew Assignment & Legality</h1>
          <span className="view-subtitle">Real-time FAR 117 Monitoring | 7-day Historical View</span>
        </div>
        <div className="view-header-meta">
          <span className="badge badge-blue">{crew?.length} total crew</span>
        </div>
      </div>

      <div className="timeline-grid">
        {renderAxis()}
        <div className="timeline-content-scroll">
          {renderSection('Flight Deck', flightDeckCrew)}
          {renderSection('Cabin Crew', cabinCrew)}
        </div>
      </div>

      {/* Detail Panel */}
      <div className={`detail-panel ${selectedCrew ? 'open' : ''}`}>
        <div className="detail-header">
          <h2>Crew Member Detail</h2>
          <button className="close-btn" onClick={() => setSelectedCrew(null)}>×</button>
        </div>
        
        {selectedCrew && (
          <>
            <div className="detail-section">
              <div className="detail-label">Basic Information</div>
              <div className="crew-info-card">
                <h3>{selectedCrew.name}</h3>
                <p>{selectedCrew.employee_number} | {selectedCrew.category} | Based {selectedCrew.base}</p>
                <span className={`badge ${selectedCrew.qualifications_current ? 'badge-green' : 'badge-red'}`}>
                  {selectedCrew.qualifications_current ? 'QUALIFICATIONS CURRENT' : 'QUALIFICATIONS EXPIRED'}
                </span>
              </div>
            </div>

            <div className="detail-section">
              <div className="detail-label">Duty Limts & Actuals</div>
              {Object.entries(selectedCrew.limits).map(([key, limit]) => {
                const typedKey = key as keyof CrewMember['limits'];
                const actual = selectedCrew.actuals[typedKey];
                const pct = (actual / limit) * 100;
                let status = '';
                if (pct >= 95) status = 'risk-red';
                else if (pct >= 80) status = 'risk-amber';

                return (
                  <div key={key} className="limit-stat" data-testid={`detail-limit-${key}`}>
                    <span>{key.toUpperCase()} Accumulation</span>
                    <span className={`stat-value ${status}`}>{actual} / {limit}h</span>
                  </div>
                );
              })}
            </div>

            <div className="detail-section">
              <div className="detail-label">Recent Activity</div>
              <div className="activity-list">
                {selectedCrew.blocks.slice(-5).map(b => (
                  <div key={b.id} className="activity-item">
                    {b.type}: {new Date(b.startTime).toLocaleTimeString()} - {new Date(b.endTime).toLocaleTimeString()}
                  </div>
                ))}
              </div>
            </div>

            <button className="assign-btn" disabled={!selectedCrew.qualifications_current}>
              Assign to Next Flight
            </button>
          </>
        )}
      </div>
    </div>
  );
}
