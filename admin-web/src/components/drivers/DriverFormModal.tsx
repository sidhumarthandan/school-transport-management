import { FormEvent, useState } from 'react';
import { X } from 'lucide-react';
import { apiFetch } from '../../api';
import { DriverBusOption, DriverItem } from './types';

interface DriverFormModalProps {
  initial?: DriverItem | null;
  buses: DriverBusOption[];
  onClose: () => void;
  onSaved: (result: {
    message: string;
    emailSent?: boolean;
    temporaryPassword?: string;
    email?: string;
  }) => Promise<void>;
}

export function DriverFormModal({
  initial,
  buses,
  onClose,
  onSaved,
}: DriverFormModalProps) {
  const isEdit = Boolean(initial);

  const [fullName, setFullName] = useState(initial?.fullName || '');
  const [email, setEmail] = useState(initial?.email || '');
  const [phone, setPhone] = useState(initial?.phone || '');
  const [licenseNumber, setLicenseNumber] = useState(initial?.licenseNumber || '');
  const [licenseExpiry, setLicenseExpiry] = useState(initial?.licenseExpiry || '');
  const [badgeNumber, setBadgeNumber] = useState(initial?.badgeNumber || '');
  const [emergencyContact, setEmergencyContact] = useState(initial?.emergencyContact || '');
  const [notes, setNotes] = useState(initial?.notes || '');
  const [vehicleId, setVehicleId] = useState<string>(
    initial?.vehicleId ? String(initial.vehicleId) : ''
  );
  const [isActive, setIsActive] = useState(initial ? initial.isActive : true);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      setSaving(true);
      const payload = {
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        licenseNumber: licenseNumber.trim(),
        licenseExpiry: licenseExpiry.trim(),
        badgeNumber: badgeNumber.trim(),
        emergencyContact: emergencyContact.trim(),
        notes: notes.trim(),
        vehicleId: vehicleId ? Number(vehicleId) : null,
        ...(isEdit ? { isActive } : {}),
      };

      const res = await apiFetch<{
        message: string;
        emailSent?: boolean;
        temporaryPassword?: string;
        email?: string;
      }>(isEdit ? `/api/admin/drivers/${initial!.id}` : '/api/admin/drivers', {
        method: isEdit ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });

      if (res.temporaryPassword) {
        console.log(
          `[DRIVER CREATED] ${res.email || email.trim()} | Temp Password: ${res.temporaryPassword}`
        );
      }

      await onSaved(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save driver');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{isEdit ? `Edit Driver — ${initial?.fullName}` : 'Add New Driver'}</h3>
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
              <label>Full Name</label>
              <input
                type="text"
                placeholder="e.g. Karthik Raj"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Email (Login Username)</label>
              <input
                type="email"
                placeholder="e.g. karthik@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Phone Number</label>
              <input
                type="tel"
                placeholder="e.g. 9876543211"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Assign Bus (optional)</label>
              <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
                <option value="">-- Unassigned --</option>
                {buses.map((b) => (
                  <option key={b.id} value={b.id} disabled={!b.routeCode}>
                    {b.busCode}
                    {b.routeCode ? ` (${b.routeCode} — ${b.routeName})` : ' (No route yet)'}
                    {b.currentDriverId && b.currentDriverId !== initial?.id
                      ? ` [Current: ${b.currentDriverName}]`
                      : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Driving License Number</label>
              <input
                type="text"
                placeholder="e.g. TN-09-20190012345"
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
              />
            </div>
            <div className="field">
              <label>License Expiry Date</label>
              <input
                type="date"
                value={licenseExpiry}
                onChange={(e) => setLicenseExpiry(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Badge / Staff ID</label>
              <input
                type="text"
                placeholder="e.g. DRV-104"
                value={badgeNumber}
                onChange={(e) => setBadgeNumber(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Emergency Contact</label>
              <input
                type="tel"
                placeholder="e.g. 9876500000"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
              />
            </div>
          </div>

          <div className="field" style={{ marginTop: 14 }}>
            <label>Notes (optional)</label>
            <input
              type="text"
              placeholder="Shift preference, heavy vehicle endorsement, etc."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {isEdit ? (
            <div style={{ marginTop: 14 }}>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                Driver Account Active
              </label>
            </div>
          ) : null}

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Save Driver' : 'Create Driver'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
