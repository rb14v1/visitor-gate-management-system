import { useEffect, useState } from 'react';
import { Check, LogIn, LogOut, QrCode, RefreshCw, ShieldAlert, X } from 'lucide-react';
import { apiRequest, formatDateTime, isOverstay } from '../api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';

const STATUS_TABS = [
  { key: 'all', label: 'All Passes' },
  { key: 'pending_approval', label: 'Pending Approval' },
  { key: 'approved', label: 'Approved' },
  { key: 'checked_in', label: 'Checked In' },
  { key: 'checked_out', label: 'Checked Out' },
  { key: 'rejected', label: 'Rejected' },
];

export default function PassesPage({ refreshKey, onViewPass, onActionDone }) {
  const { user } = useAuth();
  const canOperateGate = user?.role === 'admin' || user?.role === 'security';
  const [passes, setPasses] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [onlyMine, setOnlyMine] = useState(user?.role === 'host');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadPasses() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      if (onlyMine) params.set('only_mine', 'true');
      const data = await apiRequest(`/api/passes?${params.toString()}`);
      setPasses(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPasses();
  }, [statusFilter, onlyMine, refreshKey]);

  async function runAction(passItem, actionPath, body = {}) {
    setError('');
    try {
      await apiRequest(`/api/passes/${passItem.id}/${actionPath}`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      loadPasses();
      onActionDone?.();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h3>Visitor Gate Passes</h3>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: '#64748b' }}>
            Manage pre-registrations, host approvals, and gate entry/exit records.
          </p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={loadPasses}>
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
          {STATUS_TABS.map((t) => (
            <button
              key={t.key}
              className={`tab-btn ${statusFilter === t.key ? 'active' : ''}`}
              onClick={() => setStatusFilter(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#475569' }}>
            <input
              type="checkbox"
              checked={onlyMine}
              onChange={(e) => setOnlyMine(e.target.checked)}
            />
            My Hosted Visits
          </label>
          <input
            className="input"
            style={{ width: 250 }}
            placeholder="Search pass, name, phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadPasses()}
          />
          <button className="btn btn-outline btn-sm" onClick={loadPasses}>
            Search
          </button>
        </div>
      </div>

      {loading ? (
        <p style={{ color: '#64748b' }}>Loading passes...</p>
      ) : passes.length === 0 ? (
        <p style={{ color: '#64748b' }}>No gate passes match the current filter.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Pass Code</th>
                <th>Visitor</th>
                <th>Host & Gate</th>
                <th>Category & Purpose</th>
                <th>Schedule</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {passes.map((p) => {
                const v = p.visitor_snapshot || {};
                const canApprove =
                  p.status === 'pending_approval' &&
                  (canOperateGate || p.host_id === user?.id);
                return (
                  <tr key={p.id}>
                    <td>
                      <strong className="mono">{p.pass_code}</strong>
                      {p.badge_number && (
                        <div style={{ fontSize: 12, color: '#059669' }} className="mono">
                          Badge {p.badge_number}
                        </div>
                      )}
                    </td>
                    <td>
                      <strong>{v.full_name}</strong>
                      <div style={{ fontSize: 12, color: '#64748b' }}>
                        {v.company} • {v.phone}
                      </div>
                      {v.vehicle_number && (
                        <div style={{ fontSize: 11.5, color: '#475569' }} className="mono">
                          Vehicle: {v.vehicle_number}
                        </div>
                      )}
                    </td>
                    <td>
                      <strong>{p.host_name}</strong>
                      <div style={{ fontSize: 12, color: '#64748b' }}>{p.gate_name}</div>
                    </td>
                    <td style={{ maxWidth: 240 }}>
                      <span style={{ fontWeight: 600, fontSize: 12, color: '#2563eb' }}>{p.category}</span>
                      <div style={{ fontSize: 13 }}>{p.purpose}</div>
                    </td>
                    <td style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>
                      <div>Exp: {formatDateTime(p.expected_at)}</div>
                      {p.check_in_at && (
                        <div style={{ color: '#059669' }}>In: {formatDateTime(p.check_in_at)}</div>
                      )}
                      {p.check_out_at && (
                        <div style={{ color: '#64748b' }}>Out: {formatDateTime(p.check_out_at)}</div>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={p.status} overstay={isOverstay(p)} />
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        <button className="btn btn-outline btn-sm" onClick={() => onViewPass(p)} title="View QR Pass">
                          <QrCode size={13} />
                        </button>
                        {canApprove && (
                          <>
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => runAction(p, 'approve', { reason: 'Approved' })}
                              title="Approve"
                            >
                              <Check size={13} />
                            </button>
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => runAction(p, 'reject', { reason: 'Rejected' })}
                              title="Reject"
                            >
                              <X size={13} />
                            </button>
                          </>
                        )}
                        {canOperateGate && (p.status === 'approved' || p.status === 'pending_approval') && (
                          <button
                            className="btn btn-success btn-sm"
                            onClick={() => runAction(p, 'check-in', { gate_name: p.gate_name })}
                          >
                            <LogIn size={13} /> In
                          </button>
                        )}
                        {canOperateGate && p.status === 'checked_in' && (
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => runAction(p, 'check-out', { gate_name: p.gate_name })}
                          >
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
  );
}
