import { useEffect, useState } from 'react';
import { Bell, Bus, Car, GraduationCap, LayoutDashboard, LogOut, MapPin, ShieldCheck, Users } from 'lucide-react';
import { apiFetch, AuthUser, tokenStore, VerificationInfo } from './api';
import { AnnouncementsPage } from './components/announcements/AnnouncementsPage';
import { AdminAuthView, ForceChangePasswordView } from './components/AuthPages';
import { BusRoutesPage } from './components/bus-routes/BusRoutesPage';
import { DashboardPage } from './components/DashboardPage';
import { DriverManagementPage } from './components/drivers/DriverManagementPage';
import { StopChangeRequestsPage } from './components/stop-change/StopChangeRequestsPage';
import { StudentsPage } from './components/students/StudentsPage';
import { UserManagementPage } from './components/UserManagementPage';

type AdminTab =
  | 'overview'
  | 'buses'
  | 'drivers'
  | 'students'
  | 'stop-changes'
  | 'announcements'
  | 'users';

export function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [verification, setVerification] = useState<VerificationInfo | undefined>(undefined);
  const [checkingSession, setCheckingSession] = useState(true);
  const [tab, setTab] = useState<AdminTab>('users');

  useEffect(() => {
    const restore = async () => {
      const token = tokenStore.get();
      if (!token) {
        setCheckingSession(false);
        return;
      }
      try {
        const res = await apiFetch<{ user: AuthUser }>('/api/auth/me');
        if (res.user.role !== 'admin') {
          tokenStore.clear();
          setUser(null);
        } else {
          setUser(res.user);
        }
      } catch {
        tokenStore.clear();
        setUser(null);
      } finally {
        setCheckingSession(false);
      }
    };
    restore();
  }, []);

  const handleLogout = () => {
    tokenStore.clear();
    setUser(null);
    setVerification(undefined);
  };

  if (checkingSession) {
    return (
      <div className="auth-shell">
        <p className="muted">Checking admin session...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <AdminAuthView
        onAuthenticated={(loggedUser, verif) => {
          setUser(loggedUser);
          setVerification(verif);
        }}
      />
    );
  }

  if (user.mustChangePassword) {
    return (
      <ForceChangePasswordView
        user={user}
        initialVerification={verification}
        onCompleted={(updatedUser) => {
          setUser(updatedUser);
          setVerification(undefined);
        }}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="admin-layout">
      <aside className="sidebar">
        <div className="brand-row" style={{ marginBottom: 0 }}>
          <div className="brand-icon">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h3>Admin Panel</h3>
            <p className="muted" style={{ fontSize: 12 }}>{user.schoolName}</p>
          </div>
        </div>

        <div className="nav-list">
          <button
            className={`nav-item ${tab === 'overview' ? 'active' : ''}`}
            onClick={() => setTab('overview')}
          >
            <LayoutDashboard size={18} />
            Operations Overview
          </button>
          <button
            className={`nav-item ${tab === 'buses' ? 'active' : ''}`}
            onClick={() => setTab('buses')}
          >
            <Bus size={18} />
            Bus & Routes
          </button>
          <button
            className={`nav-item ${tab === 'drivers' ? 'active' : ''}`}
            onClick={() => setTab('drivers')}
          >
            <Car size={18} />
            Driver Management
          </button>
          <button
            className={`nav-item ${tab === 'students' ? 'active' : ''}`}
            onClick={() => setTab('students')}
          >
            <GraduationCap size={18} />
            Students
          </button>
          <button
            className={`nav-item ${tab === 'stop-changes' ? 'active' : ''}`}
            onClick={() => setTab('stop-changes')}
          >
            <MapPin size={18} />
            Stop Change Requests
          </button>
          <button
            className={`nav-item ${tab === 'announcements' ? 'active' : ''}`}
            onClick={() => setTab('announcements')}
          >
            <Bell size={18} />
            Announcements
          </button>
          <button
            className={`nav-item ${tab === 'users' ? 'active' : ''}`}
            onClick={() => setTab('users')}
          >
            <Users size={18} />
            User Management
          </button>
        </div>

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>{user.fullName}</span>
            {user.isSuperAdmin ? <span className="badge badge-super">Super Admin</span> : null}
          </div>
          <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>{user.email}</div>
          <button className="btn btn-outline" style={{ width: '100%' }} onClick={handleLogout}>
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="main-content">
        {tab === 'overview' ? (
          <DashboardPage />
        ) : tab === 'buses' ? (
          <BusRoutesPage />
        ) : tab === 'drivers' ? (
          <DriverManagementPage />
        ) : tab === 'students' ? (
          <StudentsPage />
        ) : tab === 'stop-changes' ? (
          <StopChangeRequestsPage />
        ) : tab === 'announcements' ? (
          <AnnouncementsPage />
        ) : (
          <UserManagementPage currentUser={user} />
        )}
      </main>
    </div>
  );
}
