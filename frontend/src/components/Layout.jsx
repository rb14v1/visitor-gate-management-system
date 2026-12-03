import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  BadgeCheck,
  ClipboardList,
  LogOut,
  Plus,
  QrCode,
  Shield,
  TabletSmartphone,
  UserCog,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Layout({ onOpenCreatePass }) {
  const { user, logout } = useAuth();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Shield size={20} />
          </div>
          <div>
            <h1>GateFlow VMS</h1>
            <span>Perimeter & Visitor Control</span>
          </div>
        </div>

        <nav className="nav-list">
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Activity size={17} /> Command Dashboard
          </NavLink>
          <NavLink to="/terminal" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <QrCode size={17} /> Gate Check-In Terminal
          </NavLink>
          <NavLink to="/passes" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <BadgeCheck size={17} /> Visitor Passes
          </NavLink>
          <NavLink to="/visitors" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Users size={17} /> Directory & Watchlist
          </NavLink>
          <NavLink to="/logs" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <ClipboardList size={17} /> Gate Audit Logs
          </NavLink>
          {user?.role === 'admin' && (
            <NavLink to="/users" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <UserCog size={17} /> Staff & Roles
            </NavLink>
          )}
          <NavLink to="/kiosk" className="nav-link" style={{ marginTop: 10 }}>
            <TabletSmartphone size={17} /> Self-Service Kiosk
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div className="user-pill">
            <strong>{user?.name}</strong>
            <small>
              {user?.role} • {user?.department}
            </small>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={logout}>
            <LogOut size={15} /> Sign Out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-title">
            <h2>Visitor Gate Operations</h2>
            <p>Real-time entry verification, badge issuance, and perimeter audit trail</p>
          </div>
          <div className="topbar-actions">
            <button className="btn btn-primary" onClick={onOpenCreatePass}>
              <Plus size={16} /> New Visitor Pass
            </button>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
