import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RefreshCw, X, XCircle } from 'lucide-react';
import { apiFetch } from '../../api';
import { StopChangeReviewModal } from './StopChangeReviewModal';
import {
  AdminStopChangeItem,
  STOP_CHANGE_API_ENDPOINTS,
  STOP_CHANGE_FILTER_OPTIONS,
  StopChangeFilterStatus,
  StopChangeReviewDecision,
  StopChangeStatus,
} from './types';

function statusBadgeClass(status: StopChangeStatus): string {
  switch (status) {
    case 'APPROVED':
      return 'badge-success';
    case 'REJECTED':
      return 'badge-danger';
    case 'CANCELLED':
      return 'badge-info';
    default:
      return 'badge-warning';
  }
}

export function StopChangeRequestsPage() {
  const [requests, setRequests] = useState<AdminStopChangeItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<StopChangeFilterStatus>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<{
    item: AdminStopChangeItem;
    decision: StopChangeReviewDecision;
  } | null>(null);

  const loadRequests = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      const res = await apiFetch<{ requests: AdminStopChangeItem[] }>(
        STOP_CHANGE_API_ENDPOINTS.LIST
      );
      setRequests(res.requests || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load stop change requests'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const counts = useMemo(
    () => ({
      all: requests.length,
      pending: requests.filter((r) => r.status === 'PENDING').length,
      approved: requests.filter((r) => r.status === 'APPROVED').length,
      rejected: requests.filter((r) => r.status === 'REJECTED').length,
      cancelled: requests.filter((r) => r.status === 'CANCELLED').length,
    }),
    [requests]
  );

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      const matchesStatus =
        statusFilter === 'all' || r.status.toLowerCase() === statusFilter;
      const matchesSearch =
        !q ||
        r.childName.toLowerCase().includes(q) ||
        r.gradeSection.toLowerCase().includes(q) ||
        (r.parentName || '').toLowerCase().includes(q) ||
        (r.parentPhone || '').toLowerCase().includes(q) ||
        r.temporaryStop.toLowerCase().includes(q) ||
        (r.currentStopName || '').toLowerCase().includes(q) ||
        r.authorizedReceiver.toLowerCase().includes(q) ||
        (r.routeCode || '').toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [requests, statusFilter, search]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Stop Change Requests</h2>
          <p className="muted">
            Review temporary pickup &amp; drop change requests submitted by parents
          </p>
        </div>
        <button
          type="button"
          className="btn btn-outline"
          onClick={loadRequests}
          disabled={loading}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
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

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{counts.all}</div>
          <div className="stat-label">Total Requests</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{counts.pending}</div>
          <div className="stat-label">Pending Review</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{counts.approved}</div>
          <div className="stat-label">Approved</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{counts.rejected + counts.cancelled}</div>
          <div className="stat-label">Rejected / Cancelled</div>
        </div>
      </div>

      <div className="panel">
        <div className="toolbar">
          <div className="filter-pills">
            {STOP_CHANGE_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`pill ${statusFilter === opt.key ? 'active' : ''}`}
                onClick={() => setStatusFilter(opt.key)}
              >
                {opt.label.toUpperCase()} ({counts[opt.key]})
              </button>
            ))}
          </div>

          <div className="field" style={{ minWidth: 250 }}>
            <input
              type="text"
              placeholder="Search student, parent, stop, receiver..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Route &amp; Stop Change</th>
                <th>Date &amp; Trips</th>
                <th>Receiver &amp; Reason</th>
                <th>Parent Contact</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredRequests.map((req) => (
                <tr key={req.id}>
                  <td>
                    <div style={{ fontWeight: 700 }}>{req.childName}</div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {req.gradeSection}
                    </div>
                  </td>
                  <td>
                    <div style={{ fontSize: 12 }} className="muted">
                      {req.routeCode || 'Unassigned'} • From: {req.currentStopName || 'N/A'}
                    </div>
                    <div style={{ fontWeight: 700 }}>To: {req.temporaryStop}</div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 700 }}>{req.effectiveDate}</div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {req.tripsAffected}
                    </div>
                  </td>
                  <td style={{ maxWidth: 260 }}>
                    <div style={{ fontWeight: 600 }}>{req.authorizedReceiver}</div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {req.reason}
                    </div>
                    {req.adminRemarks ? (
                      <div style={{ fontSize: 12, marginTop: 4 }}>
                        <strong>Remarks:</strong> {req.adminRemarks}
                      </div>
                    ) : null}
                  </td>
                  <td>
                    <div>{req.parentName || 'Parent'}</div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {req.parentPhone || '—'}
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${statusBadgeClass(req.status)}`}>
                      {req.status}
                    </span>
                  </td>
                  <td>
                    {req.status === 'PENDING' ? (
                      <div className="action-group">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() =>
                            setReviewTarget({ item: req, decision: 'approved' })
                          }
                        >
                          <CheckCircle2 size={13} />
                          Approve
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() =>
                            setReviewTarget({ item: req, decision: 'rejected' })
                          }
                        >
                          <XCircle size={13} />
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span className="muted" style={{ fontSize: 12 }}>
                        {req.status === 'CANCELLED' ? 'Cancelled by parent' : 'Reviewed'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="muted">
                    No stop change requests found.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      {reviewTarget ? (
        <StopChangeReviewModal
          request={reviewTarget.item}
          initialDecision={reviewTarget.decision}
          onClose={() => setReviewTarget(null)}
          onReviewed={(message, updated) => {
            setRequests((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item))
            );
            setBanner(message);
            setReviewTarget(null);
          }}
        />
      ) : null}
    </div>
  );
}
