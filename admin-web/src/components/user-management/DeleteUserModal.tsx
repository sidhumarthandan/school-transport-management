import { useState } from 'react';
import { X } from 'lucide-react';
import { apiFetch } from '../../api';
import { ManagedUser } from './types';

interface DeleteUserModalProps {
  user: ManagedUser;
  onClose: () => void;
  onSuccess: (message: string) => Promise<void>;
  onError: (message: string) => void;
}

export function DeleteUserModal({ user, onClose, onSuccess, onError }: DeleteUserModalProps) {
  const [deleting, setDeleting] = useState(false);

  const handleConfirm = async () => {
    try {
      setDeleting(true);
      const res = await apiFetch<{ message: string }>(`/api/admin/users/${user.id}`, {
        method: 'DELETE',
      });
      await onSuccess(res.message);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to delete user');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Delete User</h3>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <p className="muted" style={{ fontSize: 14 }}>
          Are you sure you want to permanently delete{' '}
          <strong style={{ color: 'var(--text)' }}>{user.fullName}</strong> ({user.email})? This
          action cannot be undone.
        </p>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={deleting}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger-solid"
            onClick={handleConfirm}
            disabled={deleting}
          >
            {deleting ? 'Deleting...' : 'Delete User'}
          </button>
        </div>
      </div>
    </div>
  );
}
