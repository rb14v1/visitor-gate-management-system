import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, Shield, ShieldAlert, TabletSmartphone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@gateflow.io', pass: 'Admin@123' },
  { label: 'Gate Guard', email: 'guard@gateflow.io', pass: 'Guard@123' },
  { label: 'Host', email: 'priya@gateflow.io', pass: 'Host@123' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('guard@gateflow.io');
  const [password, setPassword] = useState('Guard@123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-hero">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="brand-icon">
              <Shield size={22} />
            </div>
            <strong style={{ fontSize: 18 }}>GateFlow VMS</strong>
          </div>
          <h1 style={{ fontSize: 38, lineHeight: 1.15, marginTop: 42, marginBottom: 16 }}>
            Smart Visitor & Gate Control for Modern Facilities
          </h1>
          <p style={{ color: '#cbd5e1', fontSize: 16, lineHeight: 1.6, maxWidth: 460 }}>
            Pre-register guests, verify digital QR passes at the gate, enforce security watchlists,
            track overstays, and maintain a tamper-evident MongoDB audit trail.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          <Link to="/kiosk" className="btn btn-outline" style={{ background: '#fff' }}>
            <TabletSmartphone size={16} /> Open Reception Self-Check-In Kiosk
          </Link>
        </div>
      </div>

      <div className="auth-form-pane">
        <div className="auth-box">
          <div style={{ marginBottom: 20 }}>
            <h2 style={{ margin: 0, fontSize: 22 }}>Staff Sign In</h2>
            <p style={{ margin: '6px 0 0', fontSize: 13.5, color: '#64748b' }}>
              Sign in as Facility Admin, Gate Security Guard, or Employee Host.
            </p>
          </div>

          {error && (
            <div className="alert alert-danger">
              <ShieldAlert size={17} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-field">
              <label>Work Email</label>
              <input
                className="input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label>Password</label>
              <input
                className="input"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button className="btn btn-primary" type="submit" disabled={submitting} style={{ marginTop: 4 }}>
              <KeyRound size={15} /> {submitting ? 'Signing in...' : 'Sign In to GateFlow'}
              <ArrowRight size={15} />
            </button>
          </form>

          <div style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
              Quick Demo Credentials
            </div>
            <div className="demo-roles">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.email}
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setEmail(acct.email);
                    setPassword(acct.pass);
                  }}
                >
                  {acct.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
