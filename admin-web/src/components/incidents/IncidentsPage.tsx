import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Bus,
  CheckCircle2,
  ExternalLink,
  MapPin,
  MoreVertical,
  Navigation,
  Phone,
  RefreshCw,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  deleteSosIncident,
  fetchSosIncidents,
  notifyParentsForSos,
  resolveSosIncident,
  SosIncident,
} from '../../api';
import { Pagination } from '../common/Pagination';

type FilterTab = 'all' | 'open' | 'resolved';
const PAGE_SIZE = 10;

function formatTripType(value: string | null): string {
  if (!value) return '';
  return value
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function formatDateTime(value: string | null): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function IncidentsPage() {
  const [incidents, setIncidents] = useState<SosIncident[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [resolvingId, setResolvingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [notifyingId, setNotifyingId] = useState<number | null>(null);
  const [notifiedIds, setNotifiedIds] = useState<Record<number, boolean>>({});
  const [filter, setFilter] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [menuOpenId, setMenuOpenId] = useState<number | null>(null);
  const [noteById, setNoteById] = useState<Record<number, string>>({});
  const [error, setError] = useState('');

  const loadIncidents = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError('');
    try {
      const res = await fetchSosIncidents();
      setIncidents(res.incidents || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load SOS incidents');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadIncidents();
    const timer = setInterval(() => loadIncidents(true), 15000);
    return () => clearInterval(timer);
  }, [loadIncidents]);

  const counts = useMemo(() => {
    const open = incidents.filter((i) => i.status === 'open').length;
    const resolved = incidents.filter((i) => i.status === 'resolved').length;
    return { total: incidents.length, open, resolved };
  }, [incidents]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return incidents.filter((i) => {
      if (filter !== 'all' && i.status !== filter) return false;
      if (!q) return true;
      return (
        (i.busCode || '').toLowerCase().includes(q) ||
        i.title.toLowerCase().includes(q) ||
        (i.description || '').toLowerCase().includes(q) ||
        (i.routeName || '').toLowerCase().includes(q) ||
        i.reporterName.toLowerCase().includes(q)
      );
    });
  }, [incidents, filter, search]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  useEffect(() => {
    setPage(1);
  }, [filter, search]);

  const selectedIncident = useMemo(
    () => incidents.find((i) => i.id === selectedId) || null,
    [incidents, selectedId]
  );

  useEffect(() => {
    document.body.style.overflow = selectedIncident ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [selectedIncident]);

  useEffect(() => {
    if (menuOpenId === null) return;
    const closeMenu = () => setMenuOpenId(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, [menuOpenId]);

  const handleResolve = async (id: number) => {
    setResolvingId(id);
    setError('');
    const note = noteById[id]?.trim() || undefined;
    try {
      await resolveSosIncident(id, note);
      setIncidents((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                status: 'resolved',
                resolvedAt: new Date().toISOString(),
                resolutionNote: note ?? item.resolutionNote,
              }
            : item
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark incident as solved');
    } finally {
      setResolvingId(null);
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    setError('');
    try {
      await deleteSosIncident(id);
      setIncidents((prev) => prev.filter((item) => item.id !== id));
      if (selectedId === id) setSelectedId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete incident');
    } finally {
      setDeletingId(null);
    }
  };

  const handleNotifyParents = async (id: number) => {
    setNotifyingId(id);
    setError('');
    try {
      await notifyParentsForSos(id);
      setNotifiedIds((prev) => ({ ...prev, [id]: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to notify parents');
    } finally {
      setNotifyingId(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>SOS & Incidents</h1>
          <p className="muted" style={{ fontSize: 13 }}>
            Click any alert row to view full details & take action
          </p>
        </div>
        <button
          className="btn btn-outline"
          onClick={() => loadIncidents(true)}
          disabled={refreshing}
        >
          <RefreshCw size={16} />
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      <div className="stats-grid" style={{ marginBottom: 20 }}>
        <div className="stat-card">
          <div className="stat-value">{counts.total}</div>
          <div className="stat-label">Total Alerts</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: 'var(--danger, #dc2626)' }}>
            {counts.open}
          </div>
          <div className="stat-label">Open Alerts</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: 'var(--success, #16a34a)' }}>
            {counts.resolved}
          </div>
          <div className="stat-label">Solved</div>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          gap: 12,
          marginBottom: 16,
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', gap: 8 }}>
          {(['all', 'open', 'resolved'] as FilterTab[]).map((tab) => (
            <button
              key={tab}
              className={`btn ${filter === tab ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setFilter(tab)}
            >
              {tab === 'all'
                ? `All (${counts.total})`
                : tab === 'open'
                  ? `Open (${counts.open})`
                  : `Solved (${counts.resolved})`}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search bus, issue, route, or driver..."
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            border: '1px solid rgba(255, 255, 255, 0.14)',
            background: 'rgba(255, 255, 255, 0.04)',
            color: 'inherit',
            minWidth: 240,
            fontSize: 13,
          }}
        />
      </div>

      {loading ? (
        <div className="card">Loading SOS alerts...</div>
      ) : filtered.length === 0 ? (
        <div className="card muted">No {filter === 'all' ? '' : filter} SOS incidents found.</div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left', padding: '12px 16px' }}>Time</th>
                <th style={{ textAlign: 'left', padding: '12px 16px' }}>Issue</th>
                <th style={{ textAlign: 'left', padding: '12px 16px' }}>Bus</th>
                <th style={{ textAlign: 'left', padding: '12px 16px' }}>Reported By</th>
                <th style={{ textAlign: 'left', padding: '12px 16px' }}>Status</th>
                <th style={{ textAlign: 'right', padding: '12px 16px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginated.map((item) => {
                const isOpen = item.status === 'open';
                const isSelected = selectedId === item.id;
                return (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    style={{
                      cursor: 'pointer',
                      borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                      background: isSelected ? 'rgba(99, 102, 241, 0.12)' : 'transparent',
                    }}
                  >
                    <td style={{ padding: '12px 16px', fontSize: 13 }} className="muted">
                      {formatDateTime(item.createdAt)}
                    </td>
                    <td style={{ padding: '12px 16px', fontWeight: 600, fontSize: 14 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <AlertTriangle size={15} color={isOpen ? '#ef4444' : '#22c55e'} />
                        {item.title}
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: 13 }}>
                      {item.busCode || '-'}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: 13 }}>
                      {item.reporterName}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span className={`badge ${isOpen ? 'badge-danger' : 'badge-success'}`}>
                        {isOpen ? 'OPEN' : 'SOLVED'}
                      </span>
                    </td>
                    <td
                      style={{ padding: '12px 16px', textAlign: 'right', position: 'relative' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        className="btn btn-outline"
                        style={{ padding: '4px 8px' }}
                        onClick={() => setMenuOpenId(menuOpenId === item.id ? null : item.id)}
                      >
                        <MoreVertical size={16} />
                      </button>
                      {menuOpenId === item.id ? (
                        <div
                          style={{
                            position: 'absolute',
                            right: 16,
                            top: 42,
                            background: '#1e293b',
                            border: '1px solid rgba(255, 255, 255, 0.12)',
                            borderRadius: 8,
                            padding: 4,
                            minWidth: 120,
                            zIndex: 20,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 2,
                            boxShadow: '0 8px 20px rgba(0,0,0,0.4)',
                          }}
                        >
                          <button
                            style={{
                              display: 'block',
                              width: '100%',
                              textAlign: 'left',
                              padding: '7px 12px',
                              fontSize: 13,
                              fontWeight: 500,
                              color: '#f8fafc',
                              background: 'transparent',
                              border: 'none',
                              borderRadius: 6,
                              cursor: 'pointer',
                            }}
                            onClick={() => {
                              setSelectedId(item.id);
                              setMenuOpenId(null);
                            }}
                          >
                            View
                          </button>
                          <button
                            style={{
                              display: 'block',
                              width: '100%',
                              textAlign: 'left',
                              padding: '7px 12px',
                              fontSize: 13,
                              fontWeight: 500,
                              color: '#ef4444',
                              background: 'transparent',
                              border: 'none',
                              borderRadius: 6,
                              cursor: 'pointer',
                            }}
                            disabled={deletingId === item.id}
                            onClick={() => {
                              setMenuOpenId(null);
                              handleDelete(item.id);
                            }}
                          >
                            {deletingId === item.id ? 'Deleting...' : 'Delete'}
                          </button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div style={{ padding: '0 16px 14px' }}>
            <Pagination
              currentPage={page}
              totalItems={filtered.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        </div>
      )}

      {selectedIncident ? (
        <div
          onClick={() => setSelectedId(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.55)',
            zIndex: 50,
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 440,
              height: '100%',
              boxSizing: 'border-box',
              background: '#0f172a',
              borderLeft: '1px solid rgba(255, 255, 255, 0.1)',
              padding: 20,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
                paddingBottom: 14,
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
              }}
            >
              <div>
                <span
                  className={`badge ${
                    selectedIncident.status === 'open' ? 'badge-danger' : 'badge-success'
                  }`}
                >
                  {selectedIncident.status === 'open' ? 'OPEN' : 'SOLVED'}
                </span>
                <h2 style={{ margin: '8px 0 4px', fontSize: 18, lineHeight: 1.3 }}>
                  {selectedIncident.title}
                </h2>
                <div className="muted" style={{ fontSize: 12 }}>
                  Reported {formatDateTime(selectedIncident.createdAt)}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  className="btn btn-outline"
                  style={{ padding: 6, color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.3)' }}
                  onClick={() => handleDelete(selectedIncident.id)}
                  disabled={deletingId === selectedIncident.id}
                  title="Delete SOS"
                >
                  <Trash2 size={16} />
                </button>
                <button
                  className="btn btn-outline"
                  style={{ padding: 6 }}
                  onClick={() => setSelectedId(null)}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div
              style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.07)',
                padding: 14,
                borderRadius: 12,
                fontSize: 13,
                lineHeight: 1.5,
              }}
            >
              <div className="muted" style={{ fontSize: 11, fontWeight: 700, letterSpacing: 0.7, marginBottom: 6 }}>
                DRIVER DETAILS / LANDMARK
              </div>
              <div style={{ color: selectedIncident.description ? 'inherit' : '#94a3b8' }}>
                {selectedIncident.description || 'No landmark or details provided.'}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                fontSize: 13,
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.07)',
                borderRadius: 12,
                padding: 14,
              }}
            >
              <div className="muted" style={{ fontSize: 11, fontWeight: 700, letterSpacing: 0.7 }}>
                BUS & LOCATION
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Bus size={14} /> Bus
                </span>
                <strong>
                  {selectedIncident.busCode || 'No Bus'}
                  {selectedIncident.registrationNumber
                    ? ` (${selectedIncident.registrationNumber})`
                    : ''}
                </strong>
              </div>
              {selectedIncident.routeName ? (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <span className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    <Navigation size={14} /> Route
                  </span>
                  <span style={{ textAlign: 'right' }}>
                    {selectedIncident.routeCode ? `${selectedIncident.routeCode} - ` : ''}
                    {selectedIncident.routeName}
                    {selectedIncident.tripType
                      ? ` (${formatTripType(selectedIncident.tripType)})`
                      : ''}
                  </span>
                </div>
              ) : null}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <MapPin size={14} /> Location
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  {selectedIncident.nextStopName
                    ? `Near ${selectedIncident.nextStopName}`
                    : 'Unavailable'}
                  {selectedIncident.currentLat != null && selectedIncident.currentLng != null ? (
                    <a
                      href={`https://www.google.com/maps?q=${selectedIncident.currentLat},${selectedIncident.currentLng}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        color: 'var(--primary, #3b82f6)',
                        fontWeight: 600,
                      }}
                    >
                      Map <ExternalLink size={12} />
                    </a>
                  ) : null}
                </span>
              </div>
              {selectedIncident.boardedCount != null ? (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Users size={14} /> Students
                  </span>
                  <span>{selectedIncident.boardedCount} on bus</span>
                </div>
              ) : null}
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <User size={14} /> Reported By
                </span>
                <span>
                  {selectedIncident.reporterName}
                  {selectedIncident.reporterRole ? ` (${selectedIncident.reporterRole})` : ''}
                </span>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                fontSize: 13,
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.06)',
                borderRadius: 12,
                padding: 14,
              }}
            >
              <div className="muted" style={{ fontSize: 11, fontWeight: 700, letterSpacing: 0.6 }}>
                CONTACT DETAILS
              </div>

              {selectedIncident.driverName ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{selectedIncident.driverName}</div>
                    <div className="muted" style={{ fontSize: 12 }}>DRIVER</div>
                  </div>
                  {selectedIncident.driverPhone ? (
                    <a
                      href={`tel:${selectedIncident.driverPhone}`}
                      className="btn btn-outline"
                      style={{ padding: '6px 10px', fontSize: 12, textDecoration: 'none' }}
                    >
                      <Phone size={13} /> {selectedIncident.driverPhone}
                    </a>
                  ) : (
                    <span className="muted" style={{ fontSize: 12 }}>No phone</span>
                  )}
                </div>
              ) : null}

              {selectedIncident.attendantName ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{selectedIncident.attendantName}</div>
                    <div className="muted" style={{ fontSize: 12 }}>ATTENDANT</div>
                  </div>
                  {selectedIncident.attendantPhone ? (
                    <a
                      href={`tel:${selectedIncident.attendantPhone}`}
                      className="btn btn-outline"
                      style={{ padding: '6px 10px', fontSize: 12, textDecoration: 'none' }}
                    >
                      <Phone size={13} /> {selectedIncident.attendantPhone}
                    </a>
                  ) : (
                    <span className="muted" style={{ fontSize: 12 }}>No phone</span>
                  )}
                </div>
              ) : null}
            </div>

            <div
              style={{
                marginTop: 'auto',
                paddingTop: 16,
                borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <button
                className="btn btn-outline"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={() => handleNotifyParents(selectedIncident.id)}
                disabled={notifyingId === selectedIncident.id || notifiedIds[selectedIncident.id]}
              >
                <Bell size={15} />
                {notifiedIds[selectedIncident.id]
                  ? 'Parents Notified'
                  : notifyingId === selectedIncident.id
                    ? 'Notifying...'
                    : 'Notify Parents'}
              </button>
              {selectedIncident.status === 'open' ? (
                <>
                  <textarea
                    rows={3}
                    value={noteById[selectedIncident.id] || ''}
                    onChange={(e) =>
                      setNoteById((prev) => ({
                        ...prev,
                        [selectedIncident.id]: e.target.value,
                      }))
                    }
                    placeholder="Resolution note (optional)"
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: '1px solid rgba(255, 255, 255, 0.14)',
                      background: 'rgba(255, 255, 255, 0.04)',
                      color: 'inherit',
                      fontSize: 13,
                      resize: 'vertical',
                      fontFamily: 'inherit',
                    }}
                  />
                  <button
                    className="btn btn-primary"
                    style={{ width: '100%', justifyContent: 'center' }}
                    onClick={() => handleResolve(selectedIncident.id)}
                    disabled={resolvingId === selectedIncident.id}
                  >
                    <CheckCircle2 size={16} />
                    {resolvingId === selectedIncident.id ? 'Solving...' : 'Mark as Solved'}
                  </button>
                </>
              ) : (
                <div
                  style={{
                    background: 'rgba(22, 163, 74, 0.08)',
                    border: '1px solid rgba(22, 163, 74, 0.25)',
                    borderRadius: 10,
                    padding: 12,
                    fontSize: 13,
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 0.7, color: '#4ade80', marginBottom: 4 }}>
                    RESOLUTION NOTE
                  </div>
                  <div>{selectedIncident.resolutionNote || 'Resolved without note.'}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
