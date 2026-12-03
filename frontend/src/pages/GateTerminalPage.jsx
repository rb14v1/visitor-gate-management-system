import { useState } from 'react';
import { Check, LogIn, LogOut, QrCode, Search, ShieldAlert, X } from 'lucide-react';
import { apiRequest, formatDateTime, formatDuration, isOverstay } from '../api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';

const GATES = ['Main Gate A', 'Logistics Gate B', 'Service Gate C', 'Executive Reception'];

export default function GateTerminalPage({ onViewPass, onActionDone }) {
  const { user } = useAuth();
  const canOperateGate = user?.role === 'admin' || user?.role === 'security';
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState(null);
  const [gateName, setGateName] = useState('Main Gate A');
  const [badgeNumber, setBadgeNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [searching, setSearching] = useState(false);

  async function handleSearch(e) {
    e?.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setError('');
    setFeedback('');
    try {
      const list = await apiRequest(`/api/passes/lookup?q=${encodeURIComponent(query.trim())}`);
      setResults(list);
      setSelected(list[0] || null);
      if (list[0]) {
        setGateName(list[0].gate_name || 'Main Gate A');
        setBadgeNumber(list[0].badge_number || '');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSearching(false);
    }
  }

  async function runPassAction(actionPath, body = {}) {
    if (!selected) return;
    setError('');
    setFeedback('');
    try {
      const updated = await apiRequest(`/api/passes/${selected.id}/${actionPath}`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setSelected(updated);
      setResults((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setFeedback(`Pass ${updated.pass_code} updated to '${updated.status}'.`);
      onActionDone?.();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <h3>Gate Verification & Check-In / Check-Out Terminal</h3>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
              Scan or enter Pass Code (e.g. VG-...), Badge #, Phone, or Visitor Name.
            </p>
          </div>
        </div>

        <form onSubmit={handleSearch} style={{ display: 'flex', gap: 10 }}>
          <input
            className="input"
            placeholder="Search Pass Code, Visitor Name, Phone, or Badge #..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button className="btn btn-primary" type="submit" disabled={searching} style={{ whiteSpace: 'nowrap' }}>
            <Search size={15} /> {searching ? 'Looking up...' : 'Verify Pass'}
          </button>
        </form>
      </div>

      {error && (
        <div className="alert alert-danger">
          <ShieldAlert size={18} />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="alert alert-success">
          <Check size={18} />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3>Matched Passes ({results.length})</h3>
          </div>
          {results.length === 0 ? (
            <div style={{ padding: '28px 12px', textAlign: 'center', color: '#64748b' }}>
              <QrCode size={34} style={{ marginBottom: 8, opacity: 0.5 }} />
              <div>Enter a pass code, name, or phone number above to verify gate clearance.</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {results.map((item) => {
                const isSelected = selected?.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      setSelected(item);
                      setGateName(item.gate_name || 'Main Gate A');
                      setBadgeNumber(item.badge_number || '');
                    }}
                    style={{
                      padding: 14,
                      borderRadius: 10,
                      border: isSelected ? '2px solid #2563eb' : '1px solid #e2e8f0',
                      background: isSelected ? '#eff6ff' : '#fff',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <strong>{item.visitor_snapshot?.full_name}</strong>
                        <span className="mono" style={{ fontSize: 12, color: '#64748b' }}>
                          {item.pass_code}
                        </span>
                      </div>
                      <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 3 }}>
                        {item.visitor_snapshot?.company} • Host: {item.host_name} ({item.gate_name})
                      </div>
                    </div>
                    <StatusBadge status={item.status} overstay={isOverstay(item)} />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Checkpoint Action Panel</h3>
            {selected && (
              <button className="btn btn-outline btn-sm" onClick={() => onViewPass(selected)}>
                View QR Pass
              </button>
            )}
          </div>

          {!selected ? (
            <p style={{ color: '#64748b', fontSize: 14 }}>Select a pass on the left to inspect or process gate entry/exit.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ background: '#f8fafc', padding: 14, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 17 }}>{selected.visitor_snapshot?.full_name}</strong>
                  <StatusBadge status={selected.status} overstay={isOverstay(selected)} />
                </div>
                <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
                  {selected.visitor_snapshot?.company} • {selected.visitor_snapshot?.phone}
                </div>
                <div className="pass-meta-grid" style={{ marginTop: 12 }}>
                  <div>
                    <small>ID Verified</small>
                    <span>
                      {selected.visitor_snapshot?.id_type}: {selected.visitor_snapshot?.id_number || 'Not recorded'}
                    </span>
                  </div>
                  <div>
                    <small>Vehicle</small>
                    <span>{selected.visitor_snapshot?.vehicle_number || 'On foot'}</span>
                  </div>
                  <div>
                    <small>Host</small>
                    <span>{selected.host_name} ({selected.host_department})</span>
                  </div>
                  <div>
                    <small>Check-In / Duration</small>
                    <span>
                      {selected.check_in_at
                        ? `${formatDateTime(selected.check_in_at)} (${formatDuration(selected.check_in_at, selected.check_out_at)})`
                        : 'Not checked in yet'}
                    </span>
                  </div>
                </div>
                <div style={{ marginTop: 10, fontSize: 13 }}>
                  <strong>Purpose:</strong> {selected.purpose}
                </div>
                {selected.belongings && (
                  <div style={{ marginTop: 4, fontSize: 13, color: '#475569' }}>
                    <strong>Belongings:</strong> {selected.belongings}
                  </div>
                )}
              </div>

              <div className="form-field">
                <label>Checkpoint Gate</label>
                <select className="select" value={gateName} onChange={(e) => setGateName(e.target.value)}>
                  {GATES.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>

              {(selected.status === 'approved' || selected.status === 'pending_approval') && (
                <div className="form-field">
                  <label>Assign Physical Badge # (auto-generated if empty)</label>
                  <input
                    className="input"
                    placeholder="e.g. B-305"
                    value={badgeNumber}
                    onChange={(e) => setBadgeNumber(e.target.value)}
                  />
                </div>
              )}

              <div className="form-field">
                <label>Guard Remarks / Exit Notes</label>
                <input
                  className="input"
                  placeholder="Optional inspection note"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                {selected.status === 'pending_approval' && (
                  <>
                    <button
                      className="btn btn-primary"
                      onClick={() => runPassAction('approve', { reason: notes })}
                    >
                      <Check size={15} /> Approve Pass
                    </button>
                    <button
                      className="btn btn-danger"
                      onClick={() => runPassAction('reject', { reason: notes || 'Declined at gate' })}
                    >
                      <X size={15} /> Reject
                    </button>
                  </>
                )}

                {canOperateGate && (selected.status === 'approved' || selected.status === 'pending_approval') && (
                  <button
                    className="btn btn-success"
                    onClick={() =>
                      runPassAction('check-in', {
                        gate_name: gateName,
                        badge_number: badgeNumber,
                        notes: notes || undefined,
                      })
                    }
                  >
                    <LogIn size={15} /> Check In Visitor
                  </button>
                )}

                {canOperateGate && selected.status === 'checked_in' && (
                  <button
                    className="btn btn-danger"
                    onClick={() =>
                      runPassAction('check-out', {
                        gate_name: gateName,
                        notes: notes || undefined,
                      })
                    }
                  >
                    <LogOut size={15} /> Check Out & Collect Badge
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
