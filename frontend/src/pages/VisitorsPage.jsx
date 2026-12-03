import { useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert, ShieldCheck, ShieldOff } from 'lucide-react';
import { apiRequest, formatDateTime } from '../api';
import { useAuth } from '../context/AuthContext';

export default function VisitorsPage() {
  const { user } = useAuth();
  const canManageWatchlist = user?.role === 'admin' || user?.role === 'security';
  const [visitors, setVisitors] = useState([]);
  const [search, setSearch] = useState('');
  const [watchlistOnly, setWatchlistOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadVisitors() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (watchlistOnly) params.set('blacklisted', 'true');
      const data = await apiRequest(`/api/visitors?${params.toString()}`);
      setVisitors(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadVisitors();
  }, [watchlistOnly]);

  async function toggleBlacklist(visitor) {
    const nextState = !visitor.is_blacklisted;
    let reason = '';
    if (nextState) {
      reason = window.prompt(`Reason for placing ${visitor.full_name} on the gate watchlist:`, 'Security policy violation');
      if (reason === null) return;
    }
    setError('');
    try {
      const updated = await apiRequest(`/api/visitors/${visitor.id}/blacklist`, {
        method: 'PATCH',
        body: JSON.stringify({ is_blacklisted: nextState, reason }),
      });
      setVisitors((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h3>Visitor Directory & Security Watchlist</h3>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: '#64748b' }}>
            Historical visitor records, visit frequency, and gate watchlist enforcement.
          </p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={loadVisitors}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && (
        <div className="alert alert-danger">
          <ShieldAlert size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="toolbar">
        <div className="filter-tabs">
          <button
            className={`tab-btn ${!watchlistOnly ? 'active' : ''}`}
            onClick={() => setWatchlistOnly(false)}
          >
            All Visitors
          </button>
          <button
            className={`tab-btn ${watchlistOnly ? 'active' : ''}`}
            onClick={() => setWatchlistOnly(true)}
          >
            Watchlist / Blacklisted
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="input"
            style={{ width: 260 }}
            placeholder="Search name, phone, company..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadVisitors()}
          />
          <button className="btn btn-outline btn-sm" onClick={loadVisitors}>
            Search
          </button>
        </div>
      </div>

      {loading ? (
        <p style={{ color: '#64748b' }}>Loading visitor directory...</p>
      ) : visitors.length === 0 ? (
        <p style={{ color: '#64748b' }}>No visitors found.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Visitor</th>
                <th>Company & Vehicle</th>
                <th>ID Document</th>
                <th>Visits</th>
                <th>Watchlist Status</th>
                {canManageWatchlist && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {visitors.map((v) => (
                <tr key={v.id}>
                  <td>
                    <strong>{v.full_name}</strong>
                    <div style={{ fontSize: 12, color: '#64748b' }}>
                      {v.phone} {v.email ? `• ${v.email}` : ''}
                    </div>
                  </td>
                  <td>
                    <div>{v.company || 'Independent'}</div>
                    <div style={{ fontSize: 12, color: '#64748b' }} className="mono">
                      {v.vehicle_number || 'No vehicle'}
                    </div>
                  </td>
                  <td style={{ fontSize: 13 }}>
                    {v.id_type}: <span className="mono">{v.id_number || '—'}</span>
                  </td>
                  <td>
                    <strong>{v.visit_count ?? 0}</strong>
                    <div style={{ fontSize: 12, color: '#64748b' }}>
                      Last: {formatDateTime(v.last_visit_at)}
                    </div>
                  </td>
                  <td>
                    {v.is_blacklisted ? (
                      <div>
                        <span className="badge badge-danger">Watchlist Blocked</span>
                        {v.blacklist_reason && (
                          <div style={{ fontSize: 12, color: '#991b1b', marginTop: 4 }}>{v.blacklist_reason}</div>
                        )}
                      </div>
                    ) : (
                      <span className="badge badge-checked_in">Cleared</span>
                    )}
                  </td>
                  {canManageWatchlist && (
                    <td>
                      <button
                        className={`btn btn-sm ${v.is_blacklisted ? 'btn-outline' : 'btn-danger'}`}
                        onClick={() => toggleBlacklist(v)}
                      >
                        {v.is_blacklisted ? (
                          <>
                            <ShieldCheck size={14} /> Clear Watchlist
                          </>
                        ) : (
                          <>
                            <ShieldOff size={14} /> Block Visitor
                          </>
                        )}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
