import { useCallback, useEffect, useState } from 'react';
import { Bus, Eye, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { apiFetch } from '../../api';
import { BusDetailsModal } from './BusDetailsModal';
import { BusRouteFormModal } from './BusRouteFormModal';
import { BusRouteItem, StaffOptionsResponse } from './types';

export function BusRoutesPage() {
  const [buses, setBuses] = useState<BusRouteItem[]>([]);
  const [staff, setStaff] = useState<StaffOptionsResponse>({
    drivers: [],
    attendants: [],
    parents: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [viewingBusId, setViewingBusId] = useState<number | null>(null);
  const [editingBus, setEditingBus] = useState<BusRouteItem | null>(null);
  const [deletingBus, setDeletingBus] = useState<BusRouteItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      const [busRes, staffRes] = await Promise.all([
        apiFetch<{ buses: BusRouteItem[] }>('/api/admin/buses'),
        apiFetch<StaffOptionsResponse>('/api/admin/staff-options'),
      ]);
      setBuses(busRes.buses);
      setStaff(staffRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load buses and routes');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleConfirmDelete = async () => {
    if (!deletingBus) return;
    try {
      setDeleting(true);
      const res = await apiFetch<{ message: string }>(`/api/admin/buses/${deletingBus.id}`, {
        method: 'DELETE',
      });
      setBanner(res.message);
      setDeletingBus(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete bus');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Bus & Route Setup</h1>
          <p className="muted">
            Add buses by bus number, configure their route and stops, and assign drivers &
            attendants
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn btn-primary" onClick={() => setShowAddModal(true)}>
            <Plus size={15} />
            Add Bus & Route
          </button>
          <button type="button" className="btn btn-outline" onClick={loadData} disabled={loading}>
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>
      </div>

      {error ? (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      ) : null}

      {banner ? (
        <div
          className="alert alert-success"
          style={{
            marginBottom: 16,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{banner}</span>
          <button
            type="button"
            className="link-btn"
            style={{ color: 'inherit' }}
            onClick={() => setBanner(null)}
          >
            <X size={16} />
          </button>
        </div>
      ) : null}

      {!loading && buses.length === 0 ? (
        <div className="panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <Bus size={20} color="var(--accent)" />
            <h3>No Buses Configured Yet</h3>
          </div>
          <p className="muted">
            Click <strong>Add Bus & Route</strong> to register a bus number, its route stops, and
            assigned staff before adding students.
          </p>
        </div>
      ) : null}

      <div style={{ display: 'grid', gap: 16 }}>
        {buses.map((bus) => (
          <div key={bus.id} className="panel" style={{ marginBottom: 0 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h3 style={{ fontSize: 18 }}>{bus.busCode}</h3>
                  <span className="badge badge-purple">
                    {bus.routeCode ? `${bus.routeCode} • ${bus.routeName}` : 'No Route'}
                  </span>
                  <span
                    className={`badge ${
                      bus.status === 'on_road'
                        ? 'badge-success'
                        : bus.status === 'maintenance'
                        ? 'badge-danger'
                        : 'badge-warning'
                    }`}
                  >
                    {bus.status.replace('_', ' ')}
                  </span>
                  <span className="badge badge-info">{bus.studentCount} Students</span>
                </div>
                <p className="muted" style={{ marginTop: 6 }}>
                  Reg: {bus.registrationNumber} &nbsp;|&nbsp; Capacity: {bus.capacity} &nbsp;|&nbsp;
                  Start: {bus.scheduledStart} &nbsp;|&nbsp; Driver:{' '}
                  <strong>{bus.driverName || 'Unassigned'}</strong>
                  {bus.driverPhone ? ` (${bus.driverPhone})` : ''} &nbsp;|&nbsp; Attendant:{' '}
                  <strong>{bus.attendantName || 'Unassigned'}</strong>
                  {bus.attendantPhone ? ` (${bus.attendantPhone})` : ''}
                </p>
              </div>

              <div className="action-group">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setViewingBusId(bus.id)}
                >
                  <Eye size={13} />
                  Full Mapping
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setEditingBus(bus)}
                >
                  <Pencil size={13} />
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => setDeletingBus(bus)}
                >
                  <Trash2 size={13} />
                  Delete
                </button>
              </div>
            </div>

            {bus.stops.length > 0 ? (
              <div className="chip-row" style={{ marginTop: 12 }}>
                {bus.stops.map((stop, idx) => (
                  <span key={stop.id ?? idx} className="stop-pill">
                    <strong>#{idx + 1}</strong> {stop.name} ({stop.scheduledTime})
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {showAddModal ? (
        <BusRouteFormModal
          staff={staff}
          onClose={() => setShowAddModal(false)}
          onSaved={async (msg) => {
            setBanner(msg);
            setShowAddModal(false);
            await loadData();
          }}
        />
      ) : null}

      {viewingBusId ? (
        <BusDetailsModal busId={viewingBusId} onClose={() => setViewingBusId(null)} />
      ) : null}

      {editingBus ? (
        <BusRouteFormModal
          initial={editingBus}
          staff={staff}
          onClose={() => setEditingBus(null)}
          onSaved={async (msg) => {
            setBanner(msg);
            setEditingBus(null);
            await loadData();
          }}
        />
      ) : null}

      {deletingBus ? (
        <div className="modal-backdrop" onClick={() => setDeletingBus(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Delete Bus & Route</h3>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setDeletingBus(null)}
              >
                <X size={15} />
              </button>
            </div>
            <p className="muted" style={{ fontSize: 14 }}>
              Delete <strong style={{ color: 'var(--text)' }}>{deletingBus.busCode}</strong> and
              its route ({deletingBus.routeName})? Students on this route will also be removed.
            </p>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setDeletingBus(null)}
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
                {deleting ? 'Deleting...' : 'Delete Bus'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
