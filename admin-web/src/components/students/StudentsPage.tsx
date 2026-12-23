import { useCallback, useEffect, useMemo, useState } from 'react';
import { GraduationCap, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { apiFetch } from '../../api';
import { BusRouteItem, StaffOptionsResponse } from '../bus-routes/types';
import { StudentFormModal } from './StudentFormModal';
import { StudentItem } from './types';

export function StudentsPage() {
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [buses, setBuses] = useState<BusRouteItem[]>([]);
  const [staff, setStaff] = useState<StaffOptionsResponse>({
    drivers: [],
    attendants: [],
    parents: [],
  });
  const [busFilter, setBusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentItem | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<StudentItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      const [studRes, busRes, staffRes] = await Promise.all([
        apiFetch<{ students: StudentItem[] }>('/api/admin/students'),
        apiFetch<{ buses: BusRouteItem[] }>('/api/admin/buses'),
        apiFetch<StaffOptionsResponse>('/api/admin/staff-options'),
      ]);
      setStudents(studRes.students);
      setBuses(busRes.buses);
      setStaff(staffRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load students');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const matchesBus = busFilter === 'all' || String(s.vehicleId) === busFilter;
      const matchesSearch =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.gradeSection.toLowerCase().includes(q) ||
        s.parentName.toLowerCase().includes(q) ||
        s.parentPhone.toLowerCase().includes(q) ||
        s.stopName.toLowerCase().includes(q) ||
        (s.busCode || '').toLowerCase().includes(q);
      return matchesBus && matchesSearch;
    });
  }, [students, busFilter, search]);

  const handleConfirmDelete = async () => {
    if (!deletingStudent) return;
    try {
      setDeleting(true);
      const res = await apiFetch<{ message: string }>(`/api/admin/students/${deletingStudent.id}`, {
        method: 'DELETE',
      });
      setBanner(res.message);
      setDeletingStudent(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete student');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Student Management</h1>
          <p className="muted">
            Add students with parent contact info assigned by bus number and route stop
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowAddModal(true)}
            disabled={buses.length === 0}
          >
            <Plus size={15} />
            Add Student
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
        <div className="alert alert-info" style={{ marginBottom: 16 }}>
          <GraduationCap size={16} style={{ verticalAlign: 'middle', marginRight: 8 }} />
          Add at least one Bus & Route in <strong>Bus & Routes</strong> first before adding
          students.
        </div>
      ) : null}

      <div className="panel">
        <div className="toolbar">
          <div className="filter-pills">
            <button
              type="button"
              className={`pill ${busFilter === 'all' ? 'active' : ''}`}
              onClick={() => setBusFilter('all')}
            >
              ALL BUSES ({students.length})
            </button>
            {buses.map((b) => (
              <button
                key={b.id}
                type="button"
                className={`pill ${busFilter === String(b.id) ? 'active' : ''}`}
                onClick={() => setBusFilter(String(b.id))}
              >
                {b.busCode} ({students.filter((s) => s.vehicleId === b.id).length})
              </button>
            ))}
          </div>

          <div className="field" style={{ minWidth: 240 }}>
            <input
              type="text"
              placeholder="Search student, parent, phone, stop..."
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
                <th>Bus & Route</th>
                <th>Assigned Stop</th>
                <th>Parent Contact Info</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.map((s) => (
                <tr key={s.id}>
                  <td>
                    <strong>{s.fullName}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {s.gradeSection}
                    </div>
                  </td>
                  <td>
                    <span className="badge badge-purple">{s.busCode || 'Unassigned'}</span>
                    <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                      {s.routeCode} — {s.routeName}
                    </div>
                  </td>
                  <td>
                    <strong>{s.stopName}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>
                      Stop #{s.stopOrder} • {s.stopTime}
                    </div>
                  </td>
                  <td>
                    <strong>{s.parentName || '—'}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {s.parentPhone}
                      {s.parentEmail ? ` • ${s.parentEmail}` : ''}
                    </div>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        s.boardingStatus === 'boarded' || s.boardingStatus === 'dropped'
                          ? 'badge-success'
                          : s.boardingStatus === 'absent'
                          ? 'badge-danger'
                          : 'badge-warning'
                      }`}
                    >
                      {s.boardingStatus}
                    </span>
                  </td>
                  <td>
                    <div className="action-group">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setEditingStudent(s)}
                      >
                        <Pencil size={13} />
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => setDeletingStudent(s)}
                      >
                        <Trash2 size={13} />
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="muted">
                    No students found.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      {showAddModal ? (
        <StudentFormModal
          buses={buses}
          parents={staff.parents}
          defaultVehicleId={busFilter !== 'all' ? busFilter : undefined}
          onClose={() => setShowAddModal(false)}
          onSaved={async (msg) => {
            setBanner(msg);
            setShowAddModal(false);
            await loadData();
          }}
        />
      ) : null}

      {editingStudent ? (
        <StudentFormModal
          initial={editingStudent}
          buses={buses}
          parents={staff.parents}
          onClose={() => setEditingStudent(null)}
          onSaved={async (msg) => {
            setBanner(msg);
            setEditingStudent(null);
            await loadData();
          }}
        />
      ) : null}

      {deletingStudent ? (
        <div className="modal-backdrop" onClick={() => setDeletingStudent(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Remove Student</h3>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setDeletingStudent(null)}
              >
                <X size={15} />
              </button>
            </div>
            <p className="muted" style={{ fontSize: 14 }}>
              Remove <strong style={{ color: 'var(--text)' }}>{deletingStudent.fullName}</strong>{' '}
              from {deletingStudent.busCode}?
            </p>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setDeletingStudent(null)}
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
                {deleting ? 'Removing...' : 'Remove Student'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
