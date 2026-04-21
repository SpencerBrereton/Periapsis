import { useState, useMemo } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { DelayCode } from '../../types/station';
import rawCodes from '../../mocks/fixtures/delay_codes.json';

const CODES = rawCodes as DelayCode[];

const RESPONSIBLE_PARTIES = [
  'ATC', 'CATERING', 'CARGO', 'CHECKIN', 'CREW', 'GROUND',
  'MX', 'OPS', 'PAX', 'PLANNING', 'RESERVATIONS', 'SECURITY', 'WEATHER',
];

interface Props {
  flightId: string | null;
  onClose: () => void;
}

export default function DelayCodePanel({ flightId, onClose }: Props) {
  const [search, setSearch] = useState('');
  const [selectedCode, setSelectedCode] = useState<DelayCode | null>(null);
  const [subCode, setSubCode] = useState('');
  const [responsibleParty, setResponsibleParty] = useState('');
  const [estimatedDelayMins, setEstimatedDelayMins] = useState('');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const filtered = useMemo(() => {
    if (!search.trim()) return CODES;
    const q = search.toLowerCase();
    return CODES.filter(
      (c) =>
        c.code.startsWith(q) ||
        c.description.toLowerCase().includes(q) ||
        c.responsible_party.toLowerCase().includes(q)
    );
  }, [search]);

  const pickCode = (code: DelayCode) => {
    setSelectedCode(code);
    setResponsibleParty(code.responsible_party);
  };

  const submit = useMutation({
    mutationFn: () =>
      fetch(`/ops/v1/flights/${flightId}/delay-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: selectedCode?.code,
          sub_code: subCode || undefined,
          responsible_party: responsibleParty,
          estimated_delay_minutes: parseInt(estimatedDelayMins, 10) || 0,
          notes: notes || undefined,
        }),
      }).then((r) => r.json()),
    onSuccess: () => setSubmitted(true),
  });

  const canSubmit = !!selectedCode && !!responsibleParty && !!estimatedDelayMins && !submit.isPending;

  return (
    <div className="delay-panel-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="delay-panel">
        <div className="delay-panel-header">
          <div>
            <h2 className="view-title" style={{ fontSize: 17 }}>Delay Code Entry</h2>
            {flightId && <span className="view-subtitle" style={{ fontFamily: 'monospace' }}>{flightId}</span>}
          </div>
          <button className="close-btn" style={{ position: 'static', fontSize: 20 }} onClick={onClose}>✕</button>
        </div>

        <div className="delay-panel-content">
          {submitted ? (
            <div>
              <div className="confirm-toast">
                Delay code <strong>{selectedCode?.code}</strong> recorded for {flightId}.
                {estimatedDelayMins && <> Estimated delay: <strong>{estimatedDelayMins} min</strong>.</>}
              </div>
              <button className="btn btn-ghost" onClick={onClose}>Close</button>
            </div>
          ) : (
            <>
              <div className="form-group">
                <label className="form-label">IATA Delay Code</label>
                <div className="delay-search-wrapper">
                  <span className="delay-search-icon">⌕</span>
                  <input
                    className="form-input"
                    placeholder="Search by code, description, or party…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <div className="delay-code-list">
                  {filtered.slice(0, 40).map((c) => (
                    <div
                      key={c.code}
                      className={`delay-code-option ${selectedCode?.code === c.code ? 'selected' : ''}`}
                      onClick={() => pickCode(c)}
                    >
                      <div className="delay-code-num">{c.code} · Cat {c.category}</div>
                      <div className="delay-code-desc">{c.description}</div>
                    </div>
                  ))}
                  {filtered.length === 0 && (
                    <div style={{ padding: 12, color: 'var(--text-muted)', fontSize: 13 }}>No matching codes</div>
                  )}
                </div>
              </div>

              {selectedCode && (
                <>
                  <div style={{ background: 'rgba(99, 102, 241, 0.1)', border: '1px solid rgba(99, 102, 241, 0.25)', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: 13 }}>
                    <strong>{selectedCode.code}</strong> — {selectedCode.description}
                  </div>

                  <div className="form-group">
                    <label className="form-label">Sub-code (optional)</label>
                    <input
                      className="form-input"
                      placeholder="e.g. A, B or airline-specific sub-code"
                      value={subCode}
                      onChange={(e) => setSubCode(e.target.value)}
                      maxLength={4}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Responsible party</label>
                    <select
                      className="form-select"
                      value={responsibleParty}
                      onChange={(e) => setResponsibleParty(e.target.value)}
                    >
                      <option value="">Select party…</option>
                      {RESPONSIBLE_PARTIES.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Estimated delay (minutes)</label>
                    <input
                      className="form-input"
                      type="number"
                      min="1"
                      max="999"
                      placeholder="e.g. 45"
                      value={estimatedDelayMins}
                      onChange={(e) => setEstimatedDelayMins(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Notes (optional)</label>
                    <textarea
                      className="form-textarea"
                      placeholder="Additional context for ops control…"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      rows={3}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: 10 }}>
                    <button className="btn btn-primary" onClick={() => submit.mutate()} disabled={!canSubmit}>
                      {submit.isPending ? 'Submitting…' : 'Submit Delay Code'}
                    </button>
                    <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
