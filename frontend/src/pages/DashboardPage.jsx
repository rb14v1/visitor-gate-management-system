import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LogOut,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react';
import { apiRequest, formatDateTime, formatDuration, isOverstay } from '../api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';

export default function DashboardPage({ refreshKey, onViewPass, onActionDone }) {
  const { user } = useAuth();
  const canOperateGate = user?.role === 'admin' || user?.role === 'security';
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadSummary() {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/api/dashboard/summary');
      setSummary(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSummary();
  }, [refreshKey]);

  async function quickCheckOut(passItem) {
    try {
      await apiRequest(`/api/passes/${passItem.id}/check-out`, {
        method: 'POST',
        body: JSON.stringify({ gate_name: passItem.gate_name, notes: 'Checked out from dashboard' }),
      });
      loadSummary();
      onActionDone?.();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading && !summary) {
    return <div className="card">Loading gate telemetry...</div>;
  }

  const metrics = summary?.metrics || {};
  const insideVisitors = summary?.inside_visitors || [];
  const overstays = summary?.overstays || [];
  const categories = summary?.category_breakdown || [];
  const gates = summary?.gate_breakdown || [];
  const recentLogs = summary?.recent_logs || [];
  const maxCategory = Math.max(1, ...categories.map((c) => c.count));

  return (
    <div>
      {error && (
        <div className="alert alert-danger">
          <ShieldAlert size={18} />
          <span>{error}</span>
        </div>
      )}

      {overstays.length > 0 && (
        <div className="alert alert-warning">
          <AlertTriangle size={18} />
          <span>
            <strong>Overstay Alert:</strong> {overstays.length} visitor(s) remain checked in past their pass validity window (
            {overstays.map((o) => `${o.visitor_snapshot?.full_name} [${o.badge_number || o.pass_code}]`).join(', ')}).
          </span>
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Currently Inside</div>
            <div className="kpi-value">{metrics.inside_now ?? 0}</div>
            <div className="kpi-sub">Active badges on site</div>
          </div>
          <div className="kpi-icon" style={{ background: '#ecfdf5', color: '#059669' }}>
            <UserCheck size={20} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Pending Approval</div>
            <div className="kpi-value">{metrics.pending_approvals ?? 0}</div>
            <div className="kpi-sub">Awaiting host or guard sign-off</div>
          </div>
          <div className="kpi-icon" style={{ background: '#fffbeb', color: '#d97706' }}>
            <Clock size={20} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Expected Today</div>
            <div className="kpi-value">{metrics.expected_today ?? 0}</div>
            <div className="kpi-sub">Approved / scheduled entries</div>
          </div>
          <div className="kpi-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
            <Users size={20} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Checked Out Today</div>
            <div className="kpi-value">{metrics.checked_out_today ?? 0}</div>
            <div className="kpi-sub">Badges returned</div>
          </div>
          <div className="kpi-icon" style={{ background: '#f1f5f9', color: '#475569' }}>
            <CheckCircle2 size={20} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Overstays & Watchlist</div>
            <div className="kpi-value" style={{ color: metrics.overstay_count ? '#dc2626' : '#0f172a' }}>
              {metrics.overstay_count ?? 0} / {metrics.blacklisted_count ?? 0}
            </div>
            <div className="kpi-sub">Overstays / Blacklisted profiles</div>
          </div>
          <div className="kpi-icon" style={{ background: '#fef2f2', color: '#dc2626' }}>
            <AlertTriangle size={20} />
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-header">
            <h3>Visitors Currently On Premises</h3>
            <button className="btn btn-outline btn-sm" onClick={loadSummary}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
          {insideVisitors.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: 14 }}>No visitors are currently checked in.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Visitor</th>
                    <th>Badge / Gate</th>
                    <th>Host</th>
                    <th>Duration</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {insideVisitors.map((p) => {
                    const over = isOverstay(p);
                    return (
                      <tr key={p.id}>
                        <td>
                          <strong>{p.visitor_snapshot?.full_name}</strong>
                          <div style={{ fontSize: 12, color: '#64748b' }}>
                            {p.visitor_snapshot?.company} • {p.visitor_snapshot?.phone}
                          </div>
                        </td>
                        <td>
                          <span className="mono">{p.badge_number || '—'}</span>
                          <div style={{ fontSize: 12, color: '#64748b' }}>{p.gate_name}</div>
                        </td>
                        <td>
                          {p.host_name}
                          <div style={{ fontSize: 12, color: '#64748b' }}>{p.host_department}</div>
                        </td>
                        <td>
                          {formatDuration(p.check_in_at)}
                          <div style={{ fontSize: 12, color: '#64748b' }}>In {formatDateTime(p.check_in_at)}</div>
                        </td>
                        <td>
                          <StatusBadge status={p.status} overstay={over} />
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button className="btn btn-outline btn-sm" onClick={() => onViewPass(p)}>
                              Pass
                            </button>
                            {canOperateGate && (
                              <button className="btn btn-danger btn-sm" onClick={() => quickCheckOut(p)}>
                                <LogOut size={13} /> Out
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card">
            <div className="card-header">
              <h3>Traffic by Category</h3>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {categories.map((c) => (
                <div key={c.name}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span>{c.name}</span>
                    <strong>{c.count}</strong>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${Math.round((c.count / maxCategory) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3>Gate Checkpoint Volume</h3>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {gates.map((g) => (
                <div
                  key={g.name}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '8px 10px',
                    background: '#f8fafc',
                    borderRadius: 8,
                    fontSize: 13.5,
                  }}
                >
                  <span>{g.name}</span>
                  <strong className="mono">{g.count} passes</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3>Recent Gate Audit Events</h3>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Action</th>
                <th>Visitor</th>
                <th>Pass Code</th>
                <th>Gate</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {recentLogs.map((log) => (
                <tr key={log.id}>
                  <td style={{ whiteSpace: 'nowrap', color: '#64748b' }}>{formatDateTime(log.timestamp)}</td>
                  <td>
                    <span className="badge badge-checked_out" style={{ textTransform: 'capitalize' }}>
                      {log.action.replace('_', ' ')}
                    </span>
                  </td>
                  <td><strong>{log.visitor_name}</strong></td>
                  <td className="mono">{log.pass_code || '—'}</td>
                  <td>{log.gate_name}</td>
                  <td>{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
