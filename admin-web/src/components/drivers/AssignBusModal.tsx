import { FormEvent, useState } from 'react';
import { X } from 'lucide-react';
import { apiFetch } from '../../api';
import { DriverBusOption, DriverItem } from './types';

interface AssignBusModalProps {
  driver: DriverItem;
  buses: DriverBusOption[];
  onClose: () => void;
  onAssigned: (message: string) => Promise<void>;
}

export function AssignBusModal({ driver, buses, onClose, onAssigned }: AssignBusModalProps) {
  const [vehicleId, setVehicleId] = useState<string>(
    driver.vehicleId ? String(driver.vehicleId) : ''
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedBus = buses.find((b) => String(b.id) === vehicleId);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      setSaving(true);
      const res = await apiFetch<{ message: string }>(`/api/admin/drivers/${driver.id}/assign-bus`, {
        method: 'PATCH',
        body: JSON.stringify({ vehicleId: vehicleId ? Number(vehicleId) : null }),
      });
      await onAssigned(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to assign bus');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Assign Bus — {driver.fullName}</h3>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        {error ? (
          <div className="alert alert-error" style={{ marginBottom: 12 }}>
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="form-stack" style={{ marginTop: 0 }}>
          <div className="field">
            <label>Select Bus & Route</label>
            <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
              <option value="">-- Unassign Bus --</option>
              {buses.map((b) => (
                <option key={b.id} value={b.id} disabled={!b.routeCode}>
                  {b.busCode}
                  {b.routeCode ? ` (${b.routeCode} — ${b.routeName})` : ' (Configure route first)'}
                </option>
              ))}
            </select>
          </div>

          {selectedBus?.currentDriverId && selectedBus.currentDriverId !== driver.id ? (
            <div className="alert alert-info" style={{ marginTop: 0 }}>
              <strong>{selectedBus.busCode}</strong> is currently assigned to{' '}
              <strong>{selectedBus.currentDriverName}</strong>. Saving will reassign this bus to{' '}
              <strong>{driver.fullName}</strong>.
            </div>
          ) : null}

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Updating...' : 'Update Assignment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
