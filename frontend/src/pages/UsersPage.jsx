import { useEffect, useState } from 'react';
import { Plus, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../api';

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'host',
    department: 'Engineering',
    phone: '',
  });
  const [saving, setSaving] = useState(false);

  async function loadUsers() {
    setError('');
    try {
      const data = await apiRequest('/api/users');
      setUsers(data);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const created = await apiRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setUsers((prev) => [created, ...prev]);
      setForm({ name: '', email: '', password: '', role: 'host', department: 'Engineering', phone: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(u) {
    try {
      const updated = await apiRequest(`/api/users/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !u.is_active }),
      });
      setUsers((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="grid-2">
      <div className="card">
        <div className="card-header">
          <h3>Staff, Guards & Host Accounts</h3>
        </div>
        {error && (
          <div className="alert alert-danger">
            <ShieldAlert size={18} />
            <span>{error}</span>
          </div>
        )}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Role & Dept</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.name}</strong>
                    <div style={{ fontSize: 12, color: '#64748b' }}>{u.email}</div>
                  </td>
                  <td>
                    <span className="badge badge-approved" style={{ textTransform: 'uppercase' }}>{u.role}</span>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>{u.department}</div>
                  </td>
                  <td>
                    <span className={`badge ${u.is_active ? 'badge-checked_in' : 'badge-rejected'}`}>
                      {u.is_active ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => toggleActive(u)}>
                      {u.is_active ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3>Add Staff / Host</h3>
        </div>
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="form-field">
            <label>Full Name *</label>
            <input
              className="input"
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            />
          </div>
          <div className="form-field">
            <label>Work Email *</label>
            <input
              className="input"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            />
          </div>
          <div className="form-field">
            <label>Password *</label>
            <input
              className="input"
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
            />
          </div>
          <div className="form-field">
            <label>Role</label>
            <select
              className="select"
              value={form.role}
              onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
            >
              <option value="host">Host Employee</option>
              <option value="security">Gate Security Guard</option>
              <option value="admin">Facility Admin</option>
            </select>
          </div>
          <div className="form-field">
            <label>Department</label>
            <input
              className="input"
              value={form.department}
              onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
            />
          </div>
          <div className="form-field">
            <label>Phone</label>
            <input
              className="input"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            />
          </div>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            <Plus size={15} /> {saving ? 'Creating...' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
