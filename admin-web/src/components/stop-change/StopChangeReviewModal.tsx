import { FormEvent, useState } from 'react';
import { CheckCircle2, X, XCircle } from 'lucide-react';
import { apiFetch } from '../../api';
import {
  AdminStopChangeItem,
  STOP_CHANGE_API_ENDPOINTS,
  StopChangeReviewDecision,
} from './types';

interface Props {
  request: AdminStopChangeItem;
  initialDecision: StopChangeReviewDecision;
  onClose: () => void;
  onReviewed: (message: string, updated: AdminStopChangeItem) => void;
}

export function StopChangeReviewModal({
  request,
  initialDecision,
  onClose,
  onReviewed,
}: Props) {
  const [decision, setDecision] = useState<StopChangeReviewDecision>(initialDecision);
  const [adminRemarks, setAdminRemarks] = useState(request.adminRemarks || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string; request: AdminStopChangeItem }>(
        STOP_CHANGE_API_ENDPOINTS.REVIEW(request.id),
        {
          method: 'PATCH',
          body: JSON.stringify({
            decision,
            adminRemarks: adminRemarks.trim() || undefined,
          }),
        }
      );
      onReviewed(res.message, res.request);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review stop change request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>Review Stop Change Request</h3>
            <p className="muted" style={{ fontSize: 12, marginTop: 2 }}>
              {request.childName} ({request.gradeSection}) • {request.effectiveDate}
            </p>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="panel" style={{ padding: 14, marginBottom: 14 }}>
          <div style={{ display: 'grid', gap: 6, fontSize: 13 }}>
            <div>
              <span className="muted">Bus & Trips:</span>{' '}
              <strong>
                {request.routeCode || 'Unassigned'} • {request.tripsAffected}
              </strong>
            </div>
            <div>
              <span className="muted">Assigned Stop:</span>{' '}
              <strong>{request.currentStopName || 'Not assigned'}</strong>
            </div>
            <div>
              <span className="muted">Requested Temporary Stop:</span>{' '}
              <strong>{request.temporaryStop}</strong>
            </div>
            <div>
              <span className="muted">Authorized Receiver:</span>{' '}
              <strong>{request.authorizedReceiver}</strong>
            </div>
            <div>
              <span className="muted">Parent Reason:</span> {request.reason}
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="field" style={{ marginBottom: 14 }}>
            <label>Decision</label>
            <div className="filter-pills">
              <button
                type="button"
                className={`pill ${decision === 'approved' ? 'active' : ''}`}
                onClick={() => setDecision('approved')}
              >
                <CheckCircle2 size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                Approve
              </button>
              <button
                type="button"
                className={`pill ${decision === 'rejected' ? 'active' : ''}`}
                onClick={() => setDecision('rejected')}
              >
                <XCircle size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                Reject
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="adminRemarks">Admin Remarks (optional)</label>
            <textarea
              id="adminRemarks"
              rows={3}
              maxLength={300}
              placeholder={
                decision === 'approved'
                  ? 'e.g. Driver & attendant notified for Gate 2 drop'
                  : 'e.g. Temporary stop is outside the approved route zone'
              }
              value={adminRemarks}
              onChange={(e) => setAdminRemarks(e.target.value)}
            />
          </div>

          {error ? <div className="alert alert-error">{error}</div> : null}

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-outline"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={decision === 'rejected' ? 'btn btn-danger-solid' : 'btn btn-primary'}
              disabled={submitting}
            >
              {submitting
                ? 'Saving...'
                : decision === 'approved'
                  ? 'Approve Request'
                  : 'Reject Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
