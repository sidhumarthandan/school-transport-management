import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { apiFetch } from '../../api';
import { StudentItem } from '../students/types';
import { BusRouteItem } from './types';

interface BusIncidentItem {
  id: number;
  severity: string;
  title: string;
  description: string | null;
  status: string;
  createdAt: string;
  reporterName: string;
}

interface BusDetailsModalProps {
  busId: number;
  onClose: () => void;
}

export function BusDetailsModal({ busId, onClose }: BusDetailsModalProps) {
  const [bus, setBus] = useState<BusRouteItem | null>(null);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [incidents, setIncidents] = useState<BusIncidentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const res = await apiFetch<{
          bus: BusRouteItem;
          students: StudentItem[];
          incidents: BusIncidentItem[];
        }>(`/api/admin/buses/${busId}/details`);
        if (!active) return;
        setBus(res.bus);
        setStudents(res.students);
        setIncidents(res.incidents);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load bus mapping');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [busId]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>
            {bus
              ? `${bus.busCode} — ${bus.routeCode} (${bus.routeName})`
              : 'Bus Full Mapping Details'}
          </h3>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        {loading ? (
          <p className="muted">Loading bus mapping...</p>
        ) : error ? (
          <div className="alert alert-error">{error}</div>
        ) : bus ? (
          <div style={{ display: 'grid', gap: 16 }}>
            <div className="form-grid" style={{ marginTop: 0 }}>
              <div className="stat-card" style={{ padding: 12 }}>
                <div className="stat-label">Assigned Driver</div>
                <div style={{ fontWeight: 700, marginTop: 4 }}>
                  {bus.driverName || 'Unassigned'}
                </div>
                {bus.driverPhone ? (
                  <div className="muted" style={{ fontSize: 12 }}>
                    {bus.driverPhone} • {bus.driverEmail}
                  </div>
                ) : null}
                {bus.driverLicense ? (
                  <div className="muted" style={{ fontSize: 12 }}>
                    License: {bus.driverLicense}
                    {bus.driverBadge ? ` (${bus.driverBadge})` : ''}
                  </div>
                ) : null}
              </div>

              <div className="stat-card" style={{ padding: 12, borderTopColor: 'var(--warning)' }}>
                <div className="stat-label">Assigned Attendant</div>
                <div style={{ fontWeight: 700, marginTop: 4 }}>
                  {bus.attendantName || 'Unassigned'}
                </div>
                {bus.attendantPhone ? (
                  <div className="muted" style={{ fontSize: 12 }}>
                    {bus.attendantPhone} • {bus.attendantEmail}
                  </div>
                ) : null}
                <div className="muted" style={{ fontSize: 12 }}>
                  Trip: {bus.tripStatus || 'scheduled'} • Start {bus.scheduledStart}
                </div>
              </div>
            </div>

            {bus.attendanceSummary ? (
              <div className="chip-row">
                <span className="stop-pill">
                  Total Students: <strong>{bus.attendanceSummary.total}</strong>
                </span>
                <span className="stop-pill">
                  Boarded: <strong>{bus.attendanceSummary.boarded}</strong>
                </span>
                <span className="stop-pill">
                  Dropped: <strong>{bus.attendanceSummary.dropped}</strong>
                </span>
                <span className="stop-pill">
                  Pending: <strong>{bus.attendanceSummary.pending}</strong>
                </span>
                <span className="stop-pill">
                  Absent: <strong>{bus.attendanceSummary.absent}</strong>
                </span>
              </div>
            ) : null}

            <div>
              <h4 style={{ margin: '0 0 8px 0', fontSize: 14 }}>
                Ordered Route Stops ({bus.stops.length})
              </h4>
              <div className="chip-row">
                {bus.stops.map((s, idx) => {
                  const count = students.filter((st) => st.pickupStopId === s.id).length;
                  return (
                    <span key={s.id ?? idx} className="stop-pill">
                      <strong>#{idx + 1}</strong> {s.name} ({s.scheduledTime}) — {count} student(s)
                    </span>
                  );
                })}
              </div>
            </div>

            <div>
              <h4 style={{ margin: '0 0 8px 0', fontSize: 14 }}>
                Mapped Students ({students.length})
              </h4>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Stop</th>
                      <th>Status</th>
                      <th>Parent Contact</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((st) => (
                      <tr key={st.id}>
                        <td>
                          <strong>{st.fullName}</strong>
                          <div className="muted" style={{ fontSize: 12 }}>
                            {st.gradeSection}
                          </div>
                        </td>
                        <td>
                          #{st.stopOrder} {st.stopName}
                          <div className="muted" style={{ fontSize: 12 }}>
                            {st.stopTime}
                          </div>
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              st.boardingStatus === 'boarded' || st.boardingStatus === 'dropped'
                                ? 'badge-success'
                                : st.boardingStatus === 'absent'
                                ? 'badge-danger'
                                : 'badge-warning'
                            }`}
                          >
                            {st.boardingStatus}
                          </span>
                        </td>
                        <td>
                          <strong>{st.parentName || '—'}</strong>
                          <div className="muted" style={{ fontSize: 12 }}>
                            {st.parentPhone}
                            {st.parentEmail ? ` • ${st.parentEmail}` : ''}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {students.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="muted">
                          No students assigned to this bus yet.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>

            {incidents.length > 0 ? (
              <div>
                <h4 style={{ margin: '0 0 8px 0', fontSize: 14 }}>
                  Recent Bus Incidents / SOS ({incidents.length})
                </h4>
                <div style={{ display: 'grid', gap: 8 }}>
                  {incidents.map((inc) => (
                    <div
                      key={inc.id}
                      style={{
                        border: '1px solid var(--border)',
                        borderRadius: 10,
                        padding: '10px 12px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <strong>{inc.title}</strong>
                        <span
                          className={`badge ${
                            inc.status === 'open' ? 'badge-danger' : 'badge-success'
                          }`}
                        >
                          {inc.severity} • {inc.status}
                        </span>
                      </div>
                      {inc.description ? (
                        <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                          {inc.description}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="modal-footer">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
