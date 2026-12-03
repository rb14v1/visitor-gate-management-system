import { useEffect, useState } from 'react';
import { Download, RefreshCw, ShieldAlert } from 'lucide-react';
import { apiRequest, exportToCsv, formatDateTime } from '../api';

const ACTIONS = ['all', 'created', 'approved', 'rejected', 'checked_in', 'checked_out', 'blacklisted', 'unblacklisted'];

export default function LogsPage() {
  const [logs, setLogs] = useState([]);
  const [actionFilter, setActionFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadLogs() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (actionFilter !== 'all') params.set('action', actionFilter);
      if (search.trim()) params.set('search', search.trim());
      const data = await apiRequest(`/api/logs?${params.toString()}`);
      setLogs(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLogs();
  }, [actionFilter]);

  function handleExport() {
    exportToCsv(
      `gate-logs-${new Date().toISOString().slice(0, 10)}.csv`,
      logs.map((l) => ({
        timestamp: l.timestamp,
        action: l.action,
        pass_code: l.pass_code,
        visitor_name: l.visitor_name,
        gate_name: l.gate_name,
        actor_name: l.actor_name,
        actor_role: l.actor_role,
        details: l.details,
      }))
    );
  }

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h3>Gate Security Audit Logs</h3>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: '#64748b' }}>
            Complete chronological log of check-ins, check-outs, approvals, and watchlist actions.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-outline btn-sm" onClick={handleExport} disabled={!logs.length}>
            <Download size={14} /> Export CSV
          </button>
          <button className="btn btn-outline btn-sm" onClick={loadLogs}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger">
          <ShieldAlert size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="toolbar">
        <div className="filter-tabs">
          {ACTIONS.map((a) => (
            <button
              key={a}
              className={`tab-btn ${actionFilter === a ? 'active' : ''}`}
              style={{ textTransform: 'capitalize' }}
              onClick={() => setActionFilter(a)}
            >
              {a.replace('_', ' ')}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="input"
            style={{ width: 240 }}
            placeholder="Search visitor, pass, guard..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadLogs()}
          />
          <button className="btn btn-outline btn-sm" onClick={loadLogs}>
            Filter
          </button>
        </div>
      </div>

      {loading ? (
        <p style={{ color: '#64748b' }}>Loading audit logs...</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Event</th>
                <th>Pass Code</th>
                <th>Visitor</th>
                <th>Gate</th>
                <th>Performed By</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td style={{ whiteSpace: 'nowrap', color: '#64748b' }}>{formatDateTime(l.timestamp)}</td>
                  <td>
                    <span className="badge badge-checked_out" style={{ textTransform: 'capitalize' }}>
                      {l.action.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="mono">{l.pass_code || '—'}</td>
                  <td><strong>{l.visitor_name}</strong></td>
                  <td>{l.gate_name}</td>
                  <td>
                    {l.actor_name}
                    <div style={{ fontSize: 11.5, color: '#64748b', textTransform: 'uppercase' }}>{l.actor_role}</div>
                  </td>
                  <td>{l.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
