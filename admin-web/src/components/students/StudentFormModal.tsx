import { FormEvent, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { apiFetch } from '../../api';
import { BusRouteItem, StaffOption } from '../bus-routes/types';
import { StudentItem } from './types';

interface StudentFormModalProps {
  initial?: StudentItem | null;
  buses: BusRouteItem[];
  parents: StaffOption[];
  defaultVehicleId?: string;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}

export function StudentFormModal({
  initial,
  buses,
  parents,
  defaultVehicleId,
  onClose,
  onSaved,
}: StudentFormModalProps) {
  const isEdit = Boolean(initial);

  const [vehicleId, setVehicleId] = useState<string>(
    initial?.vehicleId
      ? String(initial.vehicleId)
      : defaultVehicleId || (buses[0] ? String(buses[0].id) : '')
  );
  const selectedBus = useMemo(
    () => buses.find((b) => String(b.id) === vehicleId) || null,
    [buses, vehicleId]
  );

  const [pickupStopId, setPickupStopId] = useState<string>(
    initial?.pickupStopId
      ? String(initial.pickupStopId)
      : selectedBus?.stops[0]?.id
      ? String(selectedBus.stops[0].id)
      : ''
  );

  const [fullName, setFullName] = useState(initial?.fullName || '');
  const [gradeSection, setGradeSection] = useState(initial?.gradeSection || '');
  const [parentId, setParentId] = useState<string>(
    initial?.parentId ? String(initial.parentId) : ''
  );
  const [parentName, setParentName] = useState(initial?.parentName || '');
  const [parentPhone, setParentPhone] = useState(initial?.parentPhone || '');
  const [parentEmail, setParentEmail] = useState(initial?.parentEmail || '');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleBusChange = (nextVehicleId: string) => {
    setVehicleId(nextVehicleId);
    const nextBus = buses.find((b) => String(b.id) === nextVehicleId);
    setPickupStopId(nextBus?.stops[0]?.id ? String(nextBus.stops[0].id) : '');
  };

  const handleParentSelect = (nextParentId: string) => {
    setParentId(nextParentId);
    const match = parents.find((p) => String(p.id) === nextParentId);
    if (match) {
      setParentName(match.fullName);
      setParentPhone(match.phone);
      setParentEmail(match.email);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!vehicleId || !pickupStopId) {
      setError('Please select a bus and pickup stop.');
      return;
    }

    try {
      setSaving(true);
      const res = await apiFetch<{ message: string }>(
        isEdit ? `/api/admin/students/${initial!.id}` : '/api/admin/students',
        {
          method: isEdit ? 'PATCH' : 'POST',
          body: JSON.stringify({
            vehicleId: Number(vehicleId),
            pickupStopId: Number(pickupStopId),
            fullName: fullName.trim(),
            gradeSection: gradeSection.trim(),
            parentId: parentId ? Number(parentId) : null,
            parentName: parentName.trim(),
            parentPhone: parentPhone.trim(),
            parentEmail: parentEmail.trim(),
          }),
        }
      );
      await onSaved(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save student');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{isEdit ? `Edit ${initial?.fullName}` : 'Add Student & Parent Info'}</h3>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        {error ? (
          <div className="alert alert-error" style={{ marginBottom: 12 }}>
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field">
              <label>Bus Number</label>
              <select
                value={vehicleId}
                onChange={(e) => handleBusChange(e.target.value)}
                required
              >
                <option value="">-- Select Bus --</option>
                {buses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.busCode} ({b.routeCode} — {b.routeName})
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label>Pickup / Drop Stop (from Bus Route)</label>
              <select
                value={pickupStopId}
                onChange={(e) => setPickupStopId(e.target.value)}
                required
              >
                <option value="">-- Select Stop --</option>
                {(selectedBus?.stops || []).map((s) => (
                  <option key={s.id} value={s.id}>
                    #{s.stopOrder} {s.name} ({s.scheduledTime})
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label>Student Full Name</label>
              <input
                type="text"
                placeholder="e.g. Aarav Krishnan"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label>Class / Grade & Section</label>
              <input
                type="text"
                placeholder="e.g. Grade 5 - B"
                value={gradeSection}
                onChange={(e) => setGradeSection(e.target.value)}
                required
              />
            </div>
          </div>

          <div
            style={{
              marginTop: 18,
              paddingTop: 14,
              borderTop: '1px solid var(--border)',
            }}
          >
            <h4 style={{ margin: '0 0 10px 0', fontSize: 14 }}>Parent / Guardian Contact Info</h4>
            <div className="form-grid" style={{ marginTop: 0 }}>
              <div className="field">
                <label>Link Existing Parent User (optional)</label>
                <select value={parentId} onChange={(e) => handleParentSelect(e.target.value)}>
                  <option value="">-- Enter Manually Below --</option>
                  {parents.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.phone})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Parent Name</label>
                <input
                  type="text"
                  placeholder="e.g. Arvind Krishnan"
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>Parent Phone Number</label>
                <input
                  type="tel"
                  placeholder="e.g. 9876543210"
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>Parent Email (optional)</label>
                <input
                  type="email"
                  placeholder="e.g. parent@gmail.com"
                  value={parentEmail}
                  onChange={(e) => setParentEmail(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Save Student' : 'Add Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
