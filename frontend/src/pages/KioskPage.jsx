import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Search, Shield, ShieldAlert } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { apiRequest, formatDateTime } from '../api';
import StatusBadge from '../components/StatusBadge';

const CATEGORIES = ['Business', 'Interview', 'Delivery', 'Maintenance', 'Contractor', 'Personal'];
const ID_TYPES = ['National ID', 'Passport', 'Driving License', 'Employee Badge', 'Other'];

export default function KioskPage() {
  const [hosts, setHosts] = useState([]);
  const [createdPass, setCreatedPass] = useState(null);
  const [lookupCode, setLookupCode] = useState('');
  const [lookupResult, setLookupResult] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
    belongings: '',
  });

  useEffect(() => {
    apiRequest('/api/kiosk/hosts', { public: true })
      .then((list) => {
        setHosts(list);
        if (list.length > 0) {
          setForm((prev) => ({ ...prev, host_id: list[0].id }));
        }
      })
      .catch((err) => setError(err.message));
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const passDoc = await apiRequest('/api/kiosk/check-in', {
        method: 'POST',
        public: true,
        body: JSON.stringify(form),
      });
      setCreatedPass(passDoc);
      setLookupResult(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLookup(e) {
    e.preventDefault();
    if (!lookupCode.trim()) return;
    setError('');
    try {
      const passDoc = await apiRequest(`/api/kiosk/pass/${encodeURIComponent(lookupCode.trim())}`, {
        public: true,
      });
      setLookupResult(passDoc);
      setCreatedPass(null);
    } catch (err) {
      setError(err.message);
    }
  }

  const activePass = createdPass || lookupResult;

  return (
    <div className="kiosk-shell">
      <div className="kiosk-container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, color: '#fff' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="brand-icon">
              <Shield size={20} />
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: 22 }}>GateFlow Reception Kiosk</h1>
              <p style={{ margin: '2px 0 0', fontSize: 13.5, color: '#cbd5e1' }}>
                Visitor Self-Registration & Pass Status Check
              </p>
            </div>
          </div>
          <Link to="/login" className="btn btn-outline">
            <ArrowLeft size={15} /> Staff Portal
          </Link>
        </div>

        <div className="card" style={{ marginBottom: 20 }}>
          <form onSubmit={handleLookup} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <input
              className="input"
              placeholder="Already registered? Check Pass Status by Pass Code (e.g. VG-20261203-1003)"
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value)}
            />
            <button className="btn btn-outline" type="submit" style={{ whiteSpace: 'nowrap' }}>
              <Search size={15} /> Check Status
            </button>
          </form>
        </div>

        {error && (
          <div className="alert alert-danger">
            <ShieldAlert size={18} />
            <span>{error}</span>
          </div>
        )}

        {activePass ? (
          <div className="card">
            <div className="alert alert-success">
              <CheckCircle2 size={18} />
              <span>
                {createdPass
                  ? 'Registration submitted! Show this QR code or Pass Code to Gate Security.'
                  : 'Pass details loaded.'}
              </span>
            </div>

            <div className="pass-card">
              <div className="pass-top">
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#2563eb' }}>SELF-CHECK-IN PASS</div>
                  <h2 style={{ margin: '6px 0' }}>{activePass.visitor_snapshot?.full_name}</h2>
                  <p style={{ margin: '0 0 10px', color: '#64748b', fontSize: 14 }}>
                    Visiting <strong>{activePass.host_name}</strong> ({activePass.host_department})
                  </p>
                  <StatusBadge status={activePass.status} />
                </div>
                <div style={{ background: '#fff', padding: 8, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                  <QRCodeSVG
                    value={JSON.stringify({ pass_code: activePass.pass_code, token: activePass.qr_token })}
                    size={100}
                  />
                </div>
              </div>
              <div className="pass-meta-grid">
                <div>
                  <small>Pass Code</small>
                  <strong className="mono">{activePass.pass_code}</strong>
                </div>
                <div>
                  <small>Entry Gate</small>
                  <strong>{activePass.gate_name}</strong>
                </div>
                <div>
                  <small>Purpose</small>
                  <span>{activePass.purpose}</span>
                </div>
                <div>
                  <small>Valid Until</small>
                  <span>{formatDateTime(activePass.valid_until)}</span>
                </div>
              </div>
            </div>

            <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setCreatedPass(null);
                  setLookupResult(null);
                }}
              >
                Register Another Visitor
              </button>
            </div>
          </div>
        ) : (
          <div className="card">
            <div className="card-header">
              <div>
                <h3>Visitor Arrival Registration</h3>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
                  Complete your details to notify your host and receive a gate pass code.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-grid">
                <div className="form-field">
                  <label>Full Name *</label>
                  <input
                    className="input"
                    required
                    value={form.full_name}
                    onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label>Mobile Phone *</label>
                  <input
                    className="input"
                    required
                    placeholder="+1555..."
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label>Company / Organization</label>
                  <input
                    className="input"
                    value={form.company}
                    onChange={(e) => setForm((p) => ({ ...p, company: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label>Email</label>
                  <input
                    className="input"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label>ID Type</label>
                  <select
                    className="select"
                    value={form.id_type}
                    onChange={(e) => setForm((p) => ({ ...p, id_type: e.target.value }))}
                  >
                    {ID_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>ID Number</label>
                  <input
                    className="input"
                    value={form.id_number}
                    onChange={(e) => setForm((p) => ({ ...p, id_number: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label>Person You Are Visiting *</label>
                  <select
                    className="select"
                    required
                    value={form.host_id}
                    onChange={(e) => setForm((p) => ({ ...p, host_id: e.target.value }))}
                  >
                    {hosts.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} — {h.department}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Visit Type</label>
                  <select
                    className="select"
                    value={form.category}
                    onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Vehicle Number (Optional)</label>
                  <input
                    className="input"
                    value={form.vehicle_number}
                    onChange={(e) => setForm((p) => ({ ...p, vehicle_number: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label>Carried Devices / Items</label>
                  <input
                    className="input"
                    placeholder="Laptop, backpack..."
                    value={form.belongings}
                    onChange={(e) => setForm((p) => ({ ...p, belongings: e.target.value }))}
                  />
                </div>
                <div className="form-field full">
                  <label>Purpose of Visit *</label>
                  <input
                    className="input"
                    required
                    value={form.purpose}
                    onChange={(e) => setForm((p) => ({ ...p, purpose: e.target.value }))}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
                <button className="btn btn-primary" type="submit" disabled={submitting}>
                  {submitting ? 'Generating Pass...' : 'Submit & Get Visitor Pass'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
