import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Bell, RefreshCw, Send, X } from 'lucide-react';
import { apiFetch } from '../../api';
import {
  AdminAnnouncementItem,
  AdminNotificationLogItem,
  AdminRouteOption,
  AnnouncementCategory,
  AnnouncementSeverity,
  ANNOUNCEMENTS_API_ENDPOINTS,
} from './types';

function severityBadgeClass(severity: AnnouncementSeverity): string {
  switch (severity) {
    case 'critical':
      return 'badge-danger';
    case 'warning':
      return 'badge-warning';
    default:
      return 'badge-info';
  }
}

function logStatusBadgeClass(status: string): string {
  switch (status) {
    case 'sent':
      return 'badge-success';
    case 'failed':
      return 'badge-danger';
    case 'skipped_unconfigured':
      return 'badge-info';
    default:
      return 'badge-warning';
  }
}

export function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<AdminAnnouncementItem[]>([]);
  const [logs, setLogs] = useState<AdminNotificationLogItem[]>([]);
  const [routes, setRoutes] = useState<AdminRouteOption[]>([]);
  const [fcmConfigured, setFcmConfigured] = useState(false);

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [severity, setSeverity] = useState<AnnouncementSeverity>('info');
  const [category, setCategory] = useState<AnnouncementCategory>('trip');
  const [routeId, setRouteId] = useState<string>('all');
  const [sendPush, setSendPush] = useState(true);

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      const [annRes, busesRes] = await Promise.all([
        apiFetch<{
          fcmConfigured: boolean;
          announcements: AdminAnnouncementItem[];
          logs: AdminNotificationLogItem[];
        }>(ANNOUNCEMENTS_API_ENDPOINTS.LIST_AND_SEND),
        apiFetch<{ buses: Array<{ routeId: number | null; routeCode: string; routeName: string }> }>(
          ANNOUNCEMENTS_API_ENDPOINTS.ROUTES_SOURCE
        ),
      ]);

      setFcmConfigured(Boolean(annRes.fcmConfigured));
      setAnnouncements(annRes.announcements || []);
      setLogs(annRes.logs || []);

      const routeMap = new Map<number, AdminRouteOption>();
      (busesRes.buses || []).forEach((b) => {
        if (b.routeId) {
          routeMap.set(b.routeId, {
            routeId: b.routeId,
            routeCode: b.routeCode,
            routeName: b.routeName,
          });
        }
      });
      setRoutes(Array.from(routeMap.values()));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load announcements');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBanner(null);

    if (title.trim().length < 3) {
      setError('Announcement title must be at least 3 characters.');
      return;
    }
    if (message.trim().length < 5) {
      setError('Announcement message must be at least 5 characters.');
      return;
    }

    setSending(true);
    try {
      const res = await apiFetch<{
        message: string;
        summary: { recipientCount: number; pushSent: number; skipped: number };
      }>(ANNOUNCEMENTS_API_ENDPOINTS.LIST_AND_SEND, {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          message: message.trim(),
          severity,
          category,
          routeId: routeId === 'all' ? null : Number(routeId),
          sendPush,
        }),
      });

      setTitle('');
      setMessage('');
      setBanner(
        `${res.message} Recipients: ${res.summary.recipientCount}, Push Sent: ${res.summary.pushSent}, Deferred/Skipped: ${res.summary.skipped}.`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish announcement');
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Announcements &amp; Push Alerts</h2>
          <p className="muted">
            Broadcast school transport alerts to consented parents and monitor delivery status
          </p>
        </div>
        <button
          type="button"
          className="btn btn-outline"
          onClick={loadData}
          disabled={loading}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      <div className={`alert ${fcmConfigured ? 'alert-success' : 'alert-info'}`} style={{ marginBottom: 16 }}>
        <Bell size={15} style={{ verticalAlign: 'middle', marginRight: 8 }} />
        {fcmConfigured
          ? 'Firebase FCM HTTP v1 is configured — remote push delivery is active alongside In-App Alerts.'
          : 'FCM credentials are not configured yet (Dev Preview Mode): alerts are persisted in MySQL for Mobile In-App Alerts & read-tracking, and push attempts are logged.'}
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

      <div className="panel">
        <h3>Compose Parent Announcement</h3>
        <form onSubmit={handlePublish}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="ann-title">Title</label>
              <input
                id="ann-title"
                type="text"
                maxLength={160}
                placeholder="e.g. Route RT-01 Morning Delay Notice"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="ann-route">Target Audience</label>
              <select
                id="ann-route"
                value={routeId}
                onChange={(e) => setRouteId(e.target.value)}
              >
                <option value="all">All Consented Parents</option>
                {routes.map((r) => (
                  <option key={r.routeId} value={String(r.routeId)}>
                    {r.routeCode} — {r.routeName}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="ann-category">Category</label>
              <select
                id="ann-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as AnnouncementCategory)}
              >
                <option value="trip">Trip Announcement</option>
                <option value="delay">Bus Delay Alert</option>
                <option value="emergency">Emergency Safety Notice</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="ann-severity">Severity</label>
              <select
                id="ann-severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as AnnouncementSeverity)}
              >
                <option value="info">Info</option>
                <option value="warning">Warning</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>

          <div className="field" style={{ marginTop: 14 }}>
            <label htmlFor="ann-message">Message</label>
            <textarea
              id="ann-message"
              rows={3}
              maxLength={255}
              placeholder="Write clear instructions for parents..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
            />
          </div>

          <div className="toolbar" style={{ marginTop: 14, marginBottom: 0 }}>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={sendPush}
                onChange={(e) => setSendPush(e.target.checked)}
              />
              Also send Push Notification to registered parent devices
            </label>
            <button type="submit" className="btn btn-primary" disabled={sending}>
              <Send size={15} />
              {sending ? 'Publishing...' : 'Publish Announcement'}
            </button>
          </div>
        </form>
      </div>

      <div className="panel">
        <h3>Published Announcements</h3>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Announcement</th>
                <th>Audience</th>
                <th>Category</th>
                <th>Severity</th>
                <th>Read Progress</th>
                <th>Published</th>
              </tr>
            </thead>
            <tbody>
              {announcements.map((item) => (
                <tr key={item.id}>
                  <td style={{ maxWidth: 320 }}>
                    <div style={{ fontWeight: 700 }}>{item.title}</div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {item.message}
                    </div>
                  </td>
                  <td>{item.routeCode ? `${item.routeCode} (${item.routeName})` : 'All Parents'}</td>
                  <td>{item.category.toUpperCase()}</td>
                  <td>
                    <span className={`badge ${severityBadgeClass(item.severity)}`}>
                      {item.severity}
                    </span>
                  </td>
                  <td>
                    {item.readCount} / {item.recipientCount} read
                  </td>
                  <td className="muted" style={{ fontSize: 12 }}>
                    {new Date(item.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
              {!loading && announcements.length === 0 ? (
                <tr>
                  <td colSpan={6} className="muted">
                    No announcements published yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel">
        <h3>Recent Notification Delivery Logs</h3>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Parent</th>
                <th>Alert</th>
                <th>Channel</th>
                <th>Category</th>
                <th>Status</th>
                <th>Details</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td>{log.parentName}</td>
                  <td>{log.alertTitle || '—'}</td>
                  <td>{log.channel.toUpperCase()}</td>
                  <td>{log.category}</td>
                  <td>
                    <span className={`badge ${logStatusBadgeClass(log.status)}`}>
                      {log.status}
                    </span>
                  </td>
                  <td className="muted" style={{ fontSize: 12 }}>
                    {log.errorMessage || log.providerMessageId || 'OK'}
                  </td>
                  <td className="muted" style={{ fontSize: 12 }}>
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
              {!loading && logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="muted">
                    No delivery logs recorded yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
