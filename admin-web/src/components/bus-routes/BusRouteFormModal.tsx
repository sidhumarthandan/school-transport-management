import { FormEvent, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { apiFetch } from '../../api';
import { BusRouteItem, RouteStopItem, StaffOptionsResponse } from './types';

interface BusRouteFormModalProps {
  initial?: BusRouteItem | null;
  staff: StaffOptionsResponse;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}

export function BusRouteFormModal({
  initial,
  staff,
  onClose,
  onSaved,
}: BusRouteFormModalProps) {
  const isEdit = Boolean(initial);

  const [busCode, setBusCode] = useState(initial?.busCode || '');
  const [registrationNumber, setRegistrationNumber] = useState(initial?.registrationNumber || '');
  const [capacity, setCapacity] = useState(String(initial?.capacity ?? 40));
  const [status, setStatus] = useState<'on_road' | 'idle' | 'maintenance'>(
    initial?.status || 'on_road'
  );
  const [routeCode, setRouteCode] = useState(initial?.routeCode || '');
  const [routeName, setRouteName] = useState(initial?.routeName || '');
  const [driverId, setDriverId] = useState<string>(initial?.driverId ? String(initial.driverId) : '');
  const [attendantId, setAttendantId] = useState<string>(
    initial?.attendantId ? String(initial.attendantId) : ''
  );
  const [tripType, setTripType] = useState<'morning_pickup' | 'afternoon_drop'>(
    initial?.tripType || 'morning_pickup'
  );
  const [scheduledStart, setScheduledStart] = useState(initial?.scheduledStart || '07:15 AM');
  const [stops, setStops] = useState<RouteStopItem[]>(
    initial?.stops.length
      ? initial.stops.map((s) => ({ id: s.id, name: s.name, scheduledTime: s.scheduledTime }))
      : [{ name: '', scheduledTime: '07:20 AM' }]
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleStopChange = (index: number, field: 'name' | 'scheduledTime', value: string) => {
    setStops((prev) => prev.map((s, idx) => (idx === index ? { ...s, [field]: value } : s)));
  };

  const handleAddStop = () => {
    setStops((prev) => [...prev, { name: '', scheduledTime: '07:30 AM' }]);
  };

  const handleRemoveStop = (index: number) => {
    if (stops.length <= 1) return;
    setStops((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanStops = stops
      .map((s) => ({
        ...(s.id ? { id: s.id } : {}),
        name: s.name.trim(),
        scheduledTime: s.scheduledTime.trim(),
      }))
      .filter((s) => s.name && s.scheduledTime);

    if (cleanStops.length === 0) {
      setError('Add at least one stop with name and time.');
      return;
    }

    try {
      setSaving(true);
      const payload = {
        busCode: busCode.trim(),
        registrationNumber: registrationNumber.trim(),
        capacity: Number(capacity) || 40,
        status,
        routeCode: routeCode.trim(),
        routeName: routeName.trim(),
        driverId: driverId ? Number(driverId) : null,
        attendantId: attendantId ? Number(attendantId) : null,
        tripType,
        scheduledStart: scheduledStart.trim() || '07:15 AM',
        stops: cleanStops,
      };

      const res = await apiFetch<{ message: string }>(
        isEdit ? `/api/admin/buses/${initial!.id}` : '/api/admin/buses',
        {
          method: isEdit ? 'PATCH' : 'POST',
          body: JSON.stringify(payload),
        }
      );

      await onSaved(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save bus and route');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{isEdit ? `Edit Bus ${initial?.busCode}` : 'Add Bus & Route'}</h3>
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
              <input
                type="text"
                placeholder="e.g. BUS-01"
                value={busCode}
                onChange={(e) => setBusCode(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Registration Number</label>
              <input
                type="text"
                placeholder="e.g. TN-09-AB-1001"
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Seat Capacity</label>
              <input
                type="number"
                min={5}
                max={120}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Bus Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'on_road' | 'idle' | 'maintenance')}
              >
                <option value="on_road">On Road</option>
                <option value="idle">Idle</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </div>
            <div className="field">
              <label>Route Code</label>
              <input
                type="text"
                placeholder="e.g. R-01"
                value={routeCode}
                onChange={(e) => setRouteCode(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Route Name</label>
              <input
                type="text"
                placeholder="e.g. Anna Nagar - Main Campus"
                value={routeName}
                onChange={(e) => setRouteName(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Assign Driver (optional)</label>
              <select value={driverId} onChange={(e) => setDriverId(e.target.value)}>
                <option value="">-- Unassigned --</option>
                {staff.drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName} ({d.phone})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Assign Attendant (optional)</label>
              <select value={attendantId} onChange={(e) => setAttendantId(e.target.value)}>
                <option value="">-- Unassigned --</option>
                {staff.attendants.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.fullName} ({a.phone})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Trip Type</label>
              <select
                value={tripType}
                onChange={(e) =>
                  setTripType(e.target.value as 'morning_pickup' | 'afternoon_drop')
                }
              >
                <option value="morning_pickup">Morning Pickup</option>
                <option value="afternoon_drop">Afternoon Drop</option>
              </select>
            </div>
            <div className="field">
              <label>Scheduled Start</label>
              <input
                type="text"
                placeholder="07:15 AM"
                value={scheduledStart}
                onChange={(e) => setScheduledStart(e.target.value)}
              />
            </div>
          </div>

          <div style={{ marginTop: 18 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 8,
              }}
            >
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)' }}>
                Ordered Route Stops ({stops.length})
              </label>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleAddStop}>
                <Plus size={14} />
                Add Stop
              </button>
            </div>

            <div className="stop-list-editor">
              {stops.map((stop, idx) => (
                <div key={idx} className="stop-row-editor">
                  <span className="badge badge-purple">#{idx + 1}</span>
                  <div className="field" style={{ flex: 2 }}>
                    <input
                      type="text"
                      placeholder="Stop name (e.g. Tower Park)"
                      value={stop.name}
                      onChange={(e) => handleStopChange(idx, 'name', e.target.value)}
                      required
                    />
                  </div>
                  <div className="field" style={{ flex: 1 }}>
                    <input
                      type="text"
                      placeholder="07:25 AM"
                      value={stop.scheduledTime}
                      onChange={(e) => handleStopChange(idx, 'scheduledTime', e.target.value)}
                      required
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleRemoveStop(idx)}
                    disabled={stops.length <= 1}
                    title="Remove stop"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Save Bus & Route' : 'Create Bus & Route'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
