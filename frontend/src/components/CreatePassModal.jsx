import { useEffect, useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';

const GATES = ['Main Gate A', 'Logistics Gate B', 'Service Gate C', 'Executive Reception'];
const CATEGORIES = ['Business', 'Delivery', 'Interview', 'Maintenance', 'Contractor', 'VIP', 'Personal'];
const ID_TYPES = ['National ID', 'Passport', 'Driving License', 'Employee Badge', 'Other'];

export default function CreatePassModal({ isOpen, onClose, onCreated }) {
  const { user } = useAuth();
  const canImmediateCheckIn = user?.role === 'admin' || user?.role === 'security';
  const [hosts, setHosts] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    email: '',
    company: '',
    id_type: 'National ID',
    id_number: '',
    vehicle_number: '',
    host_id: '',
    gate_name: 'Main Gate A',
    category: 'Business',
    purpose: '',
    valid_hours: 8,
    belongings: '',
    notes: '',
    immediate_check_in: false,
    badge_number: '',
  });

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    apiRequest('/api/hosts')
      .then((data) => {
        setHosts(data);
        if (data.length > 0) {
          const defaultHost = user?.role === 'host' ? data.find((h) => h.id === user.id) || data[0] : data[0];
          setForm((prev) => ({ ...prev, host_id: prev.host_id || defaultHost.id }));
        }
      })
      .catch((err) => setError(err.message));
  }, [isOpen, user]);

  if (!isOpen) return null;

  const updateField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const created = await apiRequest('/api/passes', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          valid_hours: Number(form.valid_hours) || 8,
        }),
      });
      setForm((prev) => ({
        ...prev,
        full_name: '',
        phone: '',
        email: '',
        company: '',
        id_number: '',
        vehicle_number: '',
        purpose: '',
        belongings: '',
        notes: '',
        badge_number: '',
        immediate_check_in: false,
      }));
      onCreated(created);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="card-header">
          <div>
            <h3>Issue Visitor Gate Pass</h3>
            <p style={{ margin: '2px 0 0', fontSize: 13, color: '#64748b' }}>
              Pre-register a visitor or check in a walk-in directly at the gate.
            </p>
          </div>
          <button className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {error && (
          <div className="alert alert-danger">
            <ShieldAlert size={18} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label>Visitor Full Name *</label>
              <input
                className="input"
                required
                placeholder="e.g. Jordan Patel"
                value={form.full_name}
                onChange={(e) => updateField('full_name', e.target.value)}
              />
            </div>
            <div className="form-field">
              <label>Phone Number *</label>
              <input
                className="input"
                required
                placeholder="+15551234567"
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
              />
            </div>
            <div className="form-field">
              <label>Company / Organization</label>
              <input
                className="input"
                placeholder="e.g. Acme Logistics"
                value={form.company}
                onChange={(e) => updateField('company', e.target.value)}
              />
            </div>
            <div className="form-field">
              <label>Email</label>
              <input
                className="input"
                type="email"
                placeholder="visitor@company.com"
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
              />
            </div>
            <div className="form-field">
              <label>ID Document Type</label>
              <select className="select" value={form.id_type} onChange={(e) => updateField('id_type', e.target.value)}>
                {ID_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label>ID Number</label>
              <input
                className="input"
                placeholder="e.g. DL-88412"
                value={form.id_number}
                onChange={(e) => updateField('id_number', e.target.value)}
              />
            </div>
            <div className="form-field">
              <label>Host Employee *</label>
              <select
                className="select"
                required
                value={form.host_id}
                onChange={(e) => updateField('host_id', e.target.value)}
              >
                {hosts.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.department})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label>Entry Gate</label>
              <select className="select" value={form.gate_name} onChange={(e) => updateField('gate_name', e.target.value)}>
                {GATES.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label>Visit Category</label>
              <select className="select" value={form.category} onChange={(e) => updateField('category', e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label>Vehicle Plate (if driving)</label>
              <input
                className="input"
                placeholder="e.g. KA-01-MG-2040"
                value={form.vehicle_number}
                onChange={(e) => updateField('vehicle_number', e.target.value)}
              />
            </div>
            <div className="form-field full">
              <label>Purpose of Visit *</label>
              <input
                className="input"
                required
                placeholder="Meeting, equipment maintenance, parcel delivery..."
                value={form.purpose}
                onChange={(e) => updateField('purpose', e.target.value)}
              />
            </div>
            <div className="form-field">
              <label>Carried Belongings / Assets</label>
              <input
                className="input"
                placeholder="Laptop, tool bag, demo kit"
                value={form.belongings}
                onChange={(e) => updateField('belongings', e.target.value)}
              />
            </div>
            <div className="form-field">
              <label>Pass Validity (Hours)</label>
              <input
                className="input"
                type="number"
                min={1}
                max={72}
                value={form.valid_hours}
                onChange={(e) => updateField('valid_hours', e.target.value)}
              />
            </div>

            {canImmediateCheckIn && (
              <div
                className="form-field full"
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 10,
                  padding: 12,
                }}
              >
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', color: '#0f172a' }}>
                  <input
                    type="checkbox"
                    checked={form.immediate_check_in}
                    onChange={(e) => updateField('immediate_check_in', e.target.checked)}
                  />
                  <span>Walk-in visitor is at the gate right now — Check In immediately</span>
                </label>
                {form.immediate_check_in && (
                  <input
                    className="input"
                    style={{ marginTop: 8 }}
                    placeholder="Optional physical badge # (auto-assigned if blank)"
                    value={form.badge_number}
                    onChange={(e) => updateField('badge_number', e.target.value)}
                  />
                )}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Creating Pass...' : form.immediate_check_in ? 'Register & Check In' : 'Create Gate Pass'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
