import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Mail, RefreshCw, UserPlus } from 'lucide-react';
import { apiFetch } from '../api';

type CreatableRole = 'driver' | 'attendant' | 'parent';

interface ManagedUser {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  roles: string[];
  mustChangePassword: boolean;
  isActive: boolean;
}

export function UserManagementPage() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [role, setRole] = useState<CreatableRole>('driver');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    message: string;
    emailSent: boolean;
    temporaryPassword?: string;
    email?: string;
  } | null>(null);

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiFetch<{ users: ManagedUser[] }>('/api/admin/users');
      setUsers(res.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleAddUser = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBanner(null);

    try {
      setSubmitting(true);
      const res = await apiFetch<{
        message: string;
        emailSent: boolean;
        temporaryPassword?: string;
        user: ManagedUser;
      }>('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          role,
        }),
      });

      setBanner({
        message: res.message,
        emailSent: res.emailSent,
        temporaryPassword: res.temporaryPassword,
        email: res.user.email,
      });
      setFullName('');
      setEmail('');
      setPhone('');
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (user: ManagedUser) => {
    try {
      setError(null);
      await apiFetch(`/api/admin/users/${user.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !user.isActive }),
      });
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
    }
  };

  const handleResendTempPassword = async (user: ManagedUser) => {
    try {
      setError(null);
      setBanner(null);
      const res = await apiFetch<{
        message: string;
        emailSent: boolean;
        temporaryPassword?: string;
      }>(`/api/admin/users/${user.id}/resend-temp-password`, { method: 'POST' });

      setBanner({
        message: res.message,
        emailSent: res.emailSent,
        temporaryPassword: res.temporaryPassword,
        email: user.email,
      });
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend temporary password');
    }
  };

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchesRole = roleFilter === 'all' || u.roles.includes(roleFilter);
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q);
      return matchesRole && matchesSearch;
    });
  }, [users, roleFilter, search]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>User Management</h1>
          <p className="muted">
            Add Drivers, Attendants, and Parents — temporary credentials are emailed via Gmail
          </p>
        </div>
        <button className="btn btn-outline" onClick={loadUsers} disabled={loading}>
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      <div className="panel">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <UserPlus size={20} color="var(--accent)" />
          <h3>Add New User</h3>
        </div>
        <p className="muted" style={{ marginTop: 4 }}>
          Auto-generates a temporary password and emails the username + password via Gmail. Users must verify an email code and change their password on first login.
        </p>

        {error ? <div className="alert alert-error">{error}</div> : null}

        {banner ? (
          <div className={`alert ${banner.emailSent ? 'alert-success' : 'alert-info'}`}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
              <Mail size={16} />
              <span>{banner.message}</span>
            </div>
            {banner.temporaryPassword ? (
              <div style={{ marginTop: 6 }}>
                <strong>Username:</strong> {banner.email} &nbsp;|&nbsp;{' '}
                <strong>Temp Password:</strong> <code>{banner.temporaryPassword}</code>
              </div>
            ) : null}
          </div>
        ) : null}

        <form onSubmit={handleAddUser}>
          <div className="form-grid">
            <div className="field">
              <label>Role</label>
              <select value={role} onChange={(e) => setRole(e.target.value as CreatableRole)}>
                <option value="driver">Driver</option>
                <option value="attendant">Attendant</option>
                <option value="parent">Parent</option>
              </select>
            </div>
            <div className="field">
              <label>Full Name</label>
              <input
                type="text"
                placeholder="e.g. Suresh Kumar"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Email (Username & Verification Target)</label>
              <input
                type="email"
                placeholder="e.g. suresh@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Phone Number</label>
              <input
                type="tel"
                placeholder="e.g. 9876501234"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>
          </div>
          <div style={{ marginTop: 16 }}>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Creating & Sending Email...' : 'Create User & Email Temporary Password'}
            </button>
          </div>
        </form>
      </div>

      <div className="panel">
        <div className="toolbar">
          <div className="filter-pills">
            {['all', 'admin', 'driver', 'attendant', 'parent'].map((r) => (
              <button
                key={r}
                className={`pill ${roleFilter === r ? 'active' : ''}`}
                onClick={() => setRoleFilter(r)}
              >
                {r.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="field" style={{ minWidth: 240 }}>
            <input
              type="text"
              placeholder="Search name, email, or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Role</th>
              <th>Password Status</th>
              <th>Account</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.map((u) => (
              <tr key={u.id}>
                <td><strong>{u.fullName}</strong></td>
                <td>{u.email}</td>
                <td>{u.phone}</td>
                <td>
                  <span className="badge badge-purple">{u.roles.join(', ')}</span>
                </td>
                <td>
                  <span className={`badge ${u.mustChangePassword ? 'badge-warning' : 'badge-success'}`}>
                    {u.mustChangePassword ? 'First Login Pending' : 'Verified'}
                  </span>
                </td>
                <td>
                  <span className={`badge ${u.isActive ? 'badge-info' : 'badge-danger'}`}>
                    {u.isActive ? 'Active' : 'Disabled'}
                  </span>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => handleResendTempPassword(u)}
                    >
                      Resend Temp Pass
                    </button>
                    {!u.roles.includes('admin') ? (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => handleToggleStatus(u)}
                      >
                        {u.isActive ? 'Disable' : 'Enable'}
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
            {!loading && filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={7} className="muted">
                  No users match your filter.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
