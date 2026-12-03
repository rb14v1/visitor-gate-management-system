import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import CreatePassModal from './components/CreatePassModal';
import PassBadgeModal from './components/PassBadgeModal';
import DashboardPage from './pages/DashboardPage';
import GateTerminalPage from './pages/GateTerminalPage';
import PassesPage from './pages/PassesPage';
import VisitorsPage from './pages/VisitorsPage';
import LogsPage from './pages/LogsPage';
import UsersPage from './pages/UsersPage';
import LoginPage from './pages/LoginPage';
import KioskPage from './pages/KioskPage';

function ProtectedRoutes() {
  const { user, loading } = useAuth();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedPass, setSelectedPass] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  if (loading) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', color: '#64748b' }}>
        Loading GateFlow VMS...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const bumpRefresh = () => setRefreshKey((k) => k + 1);

  return (
    <>
      <Routes>
        <Route element={<Layout onOpenCreatePass={() => setShowCreateModal(true)} />}>
          <Route
            path="/"
            element={
              <DashboardPage
                refreshKey={refreshKey}
                onViewPass={setSelectedPass}
                onActionDone={bumpRefresh}
              />
            }
          />
          <Route
            path="/terminal"
            element={
              <GateTerminalPage
                onViewPass={setSelectedPass}
                onActionDone={bumpRefresh}
              />
            }
          />
          <Route
            path="/passes"
            element={
              <PassesPage
                refreshKey={refreshKey}
                onViewPass={setSelectedPass}
                onActionDone={bumpRefresh}
              />
            }
          />
          <Route path="/visitors" element={<VisitorsPage />} />
          <Route path="/logs" element={<LogsPage />} />
          {user.role === 'admin' && <Route path="/users" element={<UsersPage />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>

      <CreatePassModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={(created) => {
          bumpRefresh();
          setSelectedPass(created);
        }}
      />

      <PassBadgeModal passItem={selectedPass} onClose={() => setSelectedPass(null)} />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/kiosk" element={<KioskPage />} />
          <Route path="/*" element={<ProtectedRoutes />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
