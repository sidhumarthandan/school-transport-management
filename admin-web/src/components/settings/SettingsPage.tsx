import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Phone, Plus, Trash2 } from 'lucide-react';
import {
  createEmergencyContact,
  deleteEmergencyContact,
  EmergencyContact,
  fetchEmergencyContacts,
} from '../../api';

export function SettingsPage() {
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [label, setLabel] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadContacts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchEmergencyContacts();
      setContacts(res.contacts || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load emergency contacts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContacts();
  }, [loadContacts]);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !phone.trim()) return;
    setSaving(true);
    setError('');
    try {
      const res = await createEmergencyContact({
        label: label.trim(),
        phone: phone.trim(),
      });
      setContacts((prev) => [...prev, res.contact]);
      setLabel('');
      setPhone('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add contact');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    setError('');
    try {
      await deleteEmergencyContact(id);
      setContacts((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete contact');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Settings</h1>
          <p className="muted" style={{ fontSize: 13 }}>
            Manage Emergency Contacts shown in the Driver & Attendant mobile app
          </p>
        </div>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      <div className="card" style={{ marginBottom: 20 }}>
        <h3 style={{ marginBottom: 12 }}>Emergency Contacts</h3>
        <form
          onSubmit={handleAdd}
          style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}
        >
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Service / Name (e.g. Police, Principal)"
            required
            style={{
              flex: 1,
              minWidth: 200,
              padding: '9px 12px',
              borderRadius: 8,
              border: '1px solid rgba(255, 255, 255, 0.14)',
              background: 'rgba(255, 255, 255, 0.04)',
              color: 'inherit',
              fontSize: 13,
            }}
          />
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone number (e.g. 100)"
            required
            style={{
              width: 200,
              padding: '9px 12px',
              borderRadius: 8,
              border: '1px solid rgba(255, 255, 255, 0.14)',
              background: 'rgba(255, 255, 255, 0.04)',
              color: 'inherit',
              fontSize: 13,
            }}
          />
          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Plus size={16} />
            {saving ? 'Adding...' : 'Add Contact'}
          </button>
        </form>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 16 }}>Loading emergency contacts...</div>
        ) : contacts.length === 0 ? (
          <div className="muted" style={{ padding: 16 }}>
            No emergency contacts added yet.
          </div>
        ) : (
          <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left', padding: '12px 16px' }}>Service / Label</th>
                <th style={{ textAlign: 'left', padding: '12px 16px' }}>Phone Number</th>
                <th style={{ textAlign: 'right', padding: '12px 16px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {contacts.map((c) => (
                <tr key={c.id} style={{ borderTop: '1px solid rgba(255, 255, 255, 0.06)' }}>
                  <td style={{ padding: '12px 16px', fontWeight: 600 }}>{c.label}</td>
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Phone size={14} /> {c.phone}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    <button
                      className="btn btn-outline"
                      style={{
                        padding: '5px 10px',
                        color: '#ef4444',
                        borderColor: 'rgba(239, 68, 68, 0.3)',
                      }}
                      onClick={() => handleDelete(c.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
