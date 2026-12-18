import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Mail,
  Pencil,
  RefreshCw,
  Shield,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { apiFetch, AuthUser } from '../api';
import { DeleteUserModal } from './user-management/DeleteUserModal';
import { EditUserModal } from './user-management/EditUserModal';
import { ManagedUser, RoleOption, UserRole } from './user-management/types';

type StatusFilter = 'all' | 'active' | 'disabled' | 'pending';

interface UsersSummary {
  total: number;
  active: number;
  disabled: number;
  pendingVerification: number;
}

interface BannerState {
  message: string;
  emailSent: boolean;
  temporaryPassword?: string;
  email?: string;
}

const ALL_ROLES: RoleOption[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'driver', label: 'Driver' },
  { value: 'attendant', label: 'Attendant' },
  { value: 'parent', label: 'Parent' },
];

export function UserManagementPage({ currentUser }: { currentUser: AuthUser }) {
  const isSuperAdmin = Boolean(currentUser.isSuperAdmin);

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [summary, setSummary] = useState<UsersSummary>({
    total: 0,
    active: 0,
    disabled: 0,
    pendingVerification: 0,
  });
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');

  const [showCreateForm, setShowCreateForm] = useState(true);
  const [role, setRole] = useState<UserRole>('driver');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [deletingUser, setDeletingUser] = useState<ManagedUser | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<BannerState | null>(null);
  const [copiedTemp, setCopiedTemp] = useState(false);

  const assignableRoles = useMemo(
    () => (isSuperAdmin ? ALL_ROLES : ALL_ROLES.filter((r) => r.value !== 'admin')),
    [isSuperAdmin]
  );

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiFetch<{ users: ManagedUser[]; summary?: UsersSummary }>(
        '/api/admin/users'
      );
      setUsers(res.users);
      if (res.summary) {
        setSummary(res.summary);
      } else {
        setSummary({
          total: res.users.length,
          active: res.users.filter((u) => u.isActive).length,
          disabled: res.users.filter((u) => !u.isActive).length,
          pendingVerification: res.users.filter((u) => u.mustChangePassword).length,
        });
      }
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

      if (res.temporaryPassword) {
        console.log(
          `[ADMIN CREATED USER] ${res.user.email} | Temp Password: ${res.temporaryPassword}`
        );
      }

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
      const res = await apiFetch<{ message: string }>(`/api/admin/users/${user.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !user.isActive }),
      });
      setBanner({ message: res.message, emailSent: true });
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

      if (res.temporaryPassword) {
        console.log(
          `[TEMP PASSWORD RESET] ${user.email} | Temp Password: ${res.temporaryPassword}`
        );
      }

      setBanner({
        message: res.message,
        emailSent: res.emailSent,
        temporaryPassword: res.temporaryPassword,
        email: user.email,
      });
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset temporary password');
    }
  };

  const handleCopyTempPassword = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTemp(true);
      setTimeout(() => setCopiedTemp(false), 2000);
    } catch {
      // Clipboard API may be unavailable in insecure contexts
    }
  };

  const roleCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: users.length,
      admin: 0,
      driver: 0,
      attendant: 0,
      parent: 0,
    };
    for (const u of users) {
      counts[u.role] = (counts[u.role] || 0) + 1;
    }
    return counts;
  }, [users]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchesRole = roleFilter === 'all' || u.role === roleFilter;
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && u.isActive) ||
        (statusFilter === 'disabled' && !u.isActive) ||
        (statusFilter === 'pending' && u.mustChangePassword);

      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q);

      return matchesRole && matchesStatus && matchesSearch;
    });
  }, [users, roleFilter, statusFilter, search]);

  const canManageUser = (target: ManagedUser) => {
    if (target.isSuperAdmin) return false;
    if (target.role === 'admin' && !isSuperAdmin) return false;
    return true;
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>User Management</h1>
          <p className="muted">
            Create, edit, disable, or remove staff and parent accounts manually
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowCreateForm((prev) => !prev)}
          >
            <UserPlus size={15} />
            {showCreateForm ? 'Hide Add Form' : 'Add User'}
          </button>
          <button className="btn btn-outline" onClick={loadUsers} disabled={loading}>
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{summary.total}</div>
          <div className="stat-label">Total Users</div>
        </div>
        <div className="stat-card" style={{ borderTopColor: 'var(--success)' }}>
          <div className="stat-value">{summary.active}</div>
          <div className="stat-label">Active Accounts</div>
        </div>
        <div className="stat-card" style={{ borderTopColor: 'var(--warning)' }}>
          <div className="stat-value">{summary.pendingVerification}</div>
          <div className="stat-label">First Login Pending</div>
        </div>
        <div className="stat-card" style={{ borderTopColor: 'var(--danger)' }}>
          <div className="stat-value">{summary.disabled}</div>
          <div className="stat-label">Disabled Accounts</div>
        </div>
      </div>

      {error ? (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      ) : null}

      {banner ? (
        <div
          className={`alert ${banner.emailSent ? 'alert-success' : 'alert-info'}`}
          style={{ marginBottom: 16 }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
              <Mail size={16} />
              <span>{banner.message}</span>
            </div>
            <button
              type="button"
              className="link-btn"
              onClick={() => setBanner(null)}
              style={{ color: 'inherit' }}
              aria-label="Dismiss message"
            >
              <X size={16} />
            </button>
          </div>
          {banner.temporaryPassword ? (
            <div
              style={{
                marginTop: 8,
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <span>
                <strong>Username:</strong> {banner.email} &nbsp;|&nbsp;{' '}
                <strong>Temp Password:</strong> <code>{banner.temporaryPassword}</code>
              </span>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => handleCopyTempPassword(banner.temporaryPassword!)}
              >
                {copiedTemp ? <Check size={13} /> : <Copy size={13} />}
                {copiedTemp ? 'Copied' : 'Copy Password'}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {showCreateForm ? (
        <div className="panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <UserPlus size={20} color="var(--accent)" />
            <h3>Add New User</h3>
          </div>
          <p className="muted" style={{ marginTop: 4 }}>
            Generates a temporary password for first-time login. Verification codes are logged to
            the server console until notification delivery is configured.
          </p>

          <form onSubmit={handleAddUser}>
            <div className="form-grid">
              <div className="field">
                <label>Role</label>
                <select value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                  {assignableRoles.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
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
                <label>Email (Username)</label>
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
                {submitting ? 'Creating User...' : 'Create User'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <div className="panel">
        <div className="toolbar">
          <div className="filter-pills">
            {['all', 'admin', 'driver', 'attendant', 'parent'].map((r) => (
              <button
                key={r}
                className={`pill ${roleFilter === r ? 'active' : ''}`}
                onClick={() => setRoleFilter(r)}
              >
                {r.toUpperCase()} ({roleCounts[r] ?? 0})
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="field" style={{ minWidth: 160 }}>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                aria-label="Filter by status"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="disabled">Disabled Only</option>
                <option value="pending">First Login Pending</option>
              </select>
            </div>
            <div className="field" style={{ minWidth: 230 }}>
              <input
                type="text"
                placeholder="Search name, email, or phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="table-scroll">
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
              {filteredUsers.map((u) => {
                const manageable = canManageUser(u);
                const isSelf = u.id === currentUser.id;

                return (
                  <tr key={u.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong>{u.fullName}</strong>
                        {u.isSuperAdmin ? (
                          <span className="badge badge-super">Super Admin</span>
                        ) : null}
                        {isSelf && !u.isSuperAdmin ? (
                          <span className="badge badge-info">You</span>
                        ) : null}
                      </div>
                    </td>
                    <td>{u.email}</td>
                    <td>{u.phone}</td>
                    <td>
                      <span className="badge badge-purple">{u.role}</span>
                    </td>
                    <td>
                      {u.isSuperAdmin ? (
                        <span className="badge badge-super">Fixed Password</span>
                      ) : (
                        <span
                          className={`badge ${
                            u.mustChangePassword ? 'badge-warning' : 'badge-success'
                          }`}
                        >
                          {u.mustChangePassword ? 'First Login Pending' : 'Verified'}
                        </span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${u.isActive ? 'badge-info' : 'badge-danger'}`}>
                        {u.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td>
                      {u.isSuperAdmin ? (
                        <span
                          className="muted"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                        >
                          <Shield size={14} /> Protected
                        </span>
                      ) : !manageable ? (
                        <span className="muted">Super Admin Only</span>
                      ) : (
                        <div className="action-group">
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setError(null);
                              setEditingUser(u);
                            }}
                            title="Edit user details and role"
                          >
                            <Pencil size={13} />
                            Edit
                          </button>
                          {u.mustChangePassword ? (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleResendTempPassword(u)}
                              title="Generate a new temporary password"
                            >
                              <KeyRound size={13} />
                              Reset Temp Pass
                            </button>
                          ) : null}
                          {!isSelf ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => handleToggleStatus(u)}
                              >
                                {u.isActive ? 'Disable' : 'Enable'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => {
                                  setError(null);
                                  setDeletingUser(u);
                                }}
                                title="Delete user"
                              >
                                <Trash2 size={13} />
                                Delete
                              </button>
                            </>
                          ) : null}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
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

      {editingUser ? (
        <EditUserModal
          user={editingUser}
          currentUserId={currentUser.id}
          assignableRoles={assignableRoles}
          onClose={() => setEditingUser(null)}
          onError={(msg) => setError(msg)}
          onSuccess={async (message) => {
            setBanner({ message, emailSent: true });
            setEditingUser(null);
            await loadUsers();
          }}
        />
      ) : null}

      {deletingUser ? (
        <DeleteUserModal
          user={deletingUser}
          onClose={() => setDeletingUser(null)}
          onError={(msg) => setError(msg)}
          onSuccess={async (message) => {
            setBanner({ message, emailSent: true });
            setDeletingUser(null);
            await loadUsers();
          }}
        />
      ) : null}
    </div>
  );
}
