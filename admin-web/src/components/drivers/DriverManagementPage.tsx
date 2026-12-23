import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bus,
  Check,
  Copy,
  KeyRound,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch } from '../../api';
import { AssignBusModal } from './AssignBusModal';
import { DriverFormModal } from './DriverFormModal';
import { DriverBusOption, DriverItem, DriversSummary } from './types';

type DriverFilter = 'all' | 'assigned' | 'unassigned' | 'active' | 'disabled';

interface BannerState {
  message: string;
  emailSent: boolean;
  temporaryPassword?: string;
  email?: string;
}

function getLicenseExpiryState(expiry: string): 'expired' | 'expiring' | 'valid' | 'none' {
  if (!expiry) return 'none';
  const target = new Date(`${expiry}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 'none';
  const diffDays = (target.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  if (diffDays < 0) return 'expired';
  if (diffDays <= 30) return 'expiring';
  return 'valid';
}

export function DriverManagementPage() {
  const [drivers, setDrivers] = useState<DriverItem[]>([]);
  const [buses, setBuses] = useState<DriverBusOption[]>([]);
  const [summary, setSummary] = useState<DriversSummary>({
    total: 0,
    active: 0,
    assigned: 0,
    unassigned: 0,
    disabled: 0,
  });
  const [filter, setFilter] = useState<DriverFilter>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<BannerState | null>(null);
  const [copiedTemp, setCopiedTemp] = useState(false);

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingDriver, setEditingDriver] = useState<DriverItem | null>(null);
  const [assigningDriver, setAssigningDriver] = useState<DriverItem | null>(null);
  const [deletingDriver, setDeletingDriver] = useState<DriverItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      const res = await apiFetch<{
        drivers: DriverItem[];
        buses: DriverBusOption[];
        summary: DriversSummary;
      }>('/api/admin/drivers');
      setDrivers(res.drivers);
      setBuses(res.buses);
      setSummary(res.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load drivers');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredDrivers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return drivers.filter((d) => {
      const matchesFilter =
        filter === 'all' ||
        (filter === 'assigned' && Boolean(d.vehicleId)) ||
        (filter === 'unassigned' && !d.vehicleId) ||
        (filter === 'active' && d.isActive) ||
        (filter === 'disabled' && !d.isActive);

      const matchesSearch =
        !q ||
        d.fullName.toLowerCase().includes(q) ||
        d.email.toLowerCase().includes(q) ||
        d.phone.toLowerCase().includes(q) ||
        d.licenseNumber.toLowerCase().includes(q) ||
        d.badgeNumber.toLowerCase().includes(q) ||
        (d.busCode || '').toLowerCase().includes(q);

      return matchesFilter && matchesSearch;
    });
  }, [drivers, filter, search]);

  const handleToggleStatus = async (driver: DriverItem) => {
    try {
      setError(null);
      const res = await apiFetch<{ message: string }>(`/api/admin/users/${driver.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !driver.isActive }),
      });
      setBanner({ message: res.message, emailSent: true });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update driver status');
    }
  };

  const handleResetTempPassword = async (driver: DriverItem) => {
    try {
      setError(null);
      setBanner(null);
      const res = await apiFetch<{
        message: string;
        emailSent: boolean;
        temporaryPassword?: string;
      }>(`/api/admin/users/${driver.id}/resend-temp-password`, { method: 'POST' });

      if (res.temporaryPassword) {
        console.log(
          `[TEMP PASSWORD RESET] ${driver.email} | Temp Password: ${res.temporaryPassword}`
        );
      }

      setBanner({
        message: res.message,
        emailSent: res.emailSent,
        temporaryPassword: res.temporaryPassword,
        email: driver.email,
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset temporary password');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingDriver) return;
    try {
      setDeleting(true);
      const res = await apiFetch<{ message: string }>(`/api/admin/drivers/${deletingDriver.id}`, {
        method: 'DELETE',
      });
      setBanner({ message: res.message, emailSent: true });
      setDeletingDriver(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete driver');
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyTempPassword = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTemp(true);
      setTimeout(() => setCopiedTemp(false), 2000);
    } catch {
      // Clipboard unavailable in insecure contexts
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Driver Management</h1>
          <p className="muted">
            Manage driver profiles, driving licenses, bus assignments, and login status
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn btn-primary" onClick={() => setShowAddModal(true)}>
            <Plus size={15} />
            Add Driver
          </button>
          <button type="button" className="btn btn-outline" onClick={loadData} disabled={loading}>
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{summary.total}</div>
          <div className="stat-label">Total Drivers</div>
        </div>
        <div className="stat-card" style={{ borderTopColor: 'var(--success)' }}>
          <div className="stat-value">{summary.assigned}</div>
          <div className="stat-label">Assigned to Bus</div>
        </div>
        <div className="stat-card" style={{ borderTopColor: 'var(--warning)' }}>
          <div className="stat-value">{summary.unassigned}</div>
          <div className="stat-label">Unassigned Drivers</div>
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

      <div className="panel">
        <div className="toolbar">
          <div className="filter-pills">
            {(
              [
                ['all', `ALL (${summary.total})`],
                ['assigned', `ASSIGNED (${summary.assigned})`],
                ['unassigned', `UNASSIGNED (${summary.unassigned})`],
                ['active', `ACTIVE (${summary.active})`],
                ['disabled', `DISABLED (${summary.disabled})`],
              ] as [DriverFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`pill ${filter === key ? 'active' : ''}`}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="field" style={{ minWidth: 250 }}>
            <input
              type="text"
              placeholder="Search name, phone, license, bus..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Driver</th>
                <th>License & Badge</th>
                <th>Assigned Bus & Route</th>
                <th>Account</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredDrivers.map((d) => {
                const expiryState = getLicenseExpiryState(d.licenseExpiry);
                return (
                  <tr key={d.id}>
                    <td>
                      <strong>{d.fullName}</strong>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {d.email} • {d.phone}
                      </div>
                      <div style={{ marginTop: 4 }}>
                        <span
                          className={`badge ${
                            d.mustChangePassword ? 'badge-warning' : 'badge-success'
                          }`}
                        >
                          {d.mustChangePassword ? 'First Login Pending' : 'Verified'}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div>
                        <strong>{d.licenseNumber || 'No license added'}</strong>
                      </div>
                      <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                        {d.badgeNumber ? `Badge: ${d.badgeNumber}` : 'No badge'}
                        {d.emergencyContact ? ` • ICE: ${d.emergencyContact}` : ''}
                      </div>
                      {d.licenseExpiry ? (
                        <div style={{ marginTop: 4 }}>
                          <span
                            className={`badge ${
                              expiryState === 'expired'
                                ? 'badge-danger'
                                : expiryState === 'expiring'
                                ? 'badge-warning'
                                : 'badge-info'
                            }`}
                          >
                            {expiryState === 'expired'
                              ? `Expired ${d.licenseExpiry}`
                              : `Exp: ${d.licenseExpiry}`}
                          </span>
                        </div>
                      ) : null}
                    </td>
                    <td>
                      {d.busCode ? (
                        <>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span className="badge badge-purple">{d.busCode}</span>
                            <span className="badge badge-info">{d.studentCount} students</span>
                          </div>
                          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                            {d.routeCode} — {d.routeName}
                          </div>
                          <div className="muted" style={{ fontSize: 12 }}>
                            Attendant: {d.attendantName || 'Unassigned'}
                          </div>
                        </>
                      ) : (
                        <span className="badge badge-warning">Unassigned</span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${d.isActive ? 'badge-info' : 'badge-danger'}`}>
                        {d.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td>
                      <div className="action-group">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setEditingDriver(d)}
                        >
                          <Pencil size={13} />
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setAssigningDriver(d)}
                        >
                          <Bus size={13} />
                          Assign Bus
                        </button>
                        {d.mustChangePassword ? (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => handleResetTempPassword(d)}
                          >
                            <KeyRound size={13} />
                            Reset Temp Pass
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => handleToggleStatus(d)}
                        >
                          {d.isActive ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => setDeletingDriver(d)}
                        >
                          <Trash2 size={13} />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!loading && filteredDrivers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="muted">
                    No drivers found.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      {showAddModal ? (
        <DriverFormModal
          buses={buses}
          onClose={() => setShowAddModal(false)}
          onSaved={async (res) => {
            setBanner({
              message: res.message,
              emailSent: Boolean(res.emailSent),
              temporaryPassword: res.temporaryPassword,
              email: res.email,
            });
            setShowAddModal(false);
            await loadData();
          }}
        />
      ) : null}

      {editingDriver ? (
        <DriverFormModal
          initial={editingDriver}
          buses={buses}
          onClose={() => setEditingDriver(null)}
          onSaved={async (res) => {
            setBanner({ message: res.message, emailSent: true });
            setEditingDriver(null);
            await loadData();
          }}
        />
      ) : null}

      {assigningDriver ? (
        <AssignBusModal
          driver={assigningDriver}
          buses={buses}
          onClose={() => setAssigningDriver(null)}
          onAssigned={async (msg) => {
            setBanner({ message: msg, emailSent: true });
            setAssigningDriver(null);
            await loadData();
          }}
        />
      ) : null}

      {deletingDriver ? (
        <div className="modal-backdrop" onClick={() => setDeletingDriver(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Delete Driver</h3>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setDeletingDriver(null)}
              >
                <X size={15} />
              </button>
            </div>
            <p className="muted" style={{ fontSize: 14 }}>
              Delete driver{' '}
              <strong style={{ color: 'var(--text)' }}>{deletingDriver.fullName}</strong> (
              {deletingDriver.email})? They will be unassigned from any active bus route.
            </p>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setDeletingDriver(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger-solid"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete Driver'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
