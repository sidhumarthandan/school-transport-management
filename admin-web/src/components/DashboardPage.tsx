import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { apiFetch } from '../api';

interface AdminOverviewData {
  metrics: {
    activeTrips: number;
    busesOnRoad: number;
    delayedTrips: number;
    gpsDisconnected: number;
    pendingRequests: number;
    openIncidents: number;
  };
  fleet: {
    id: number;
    busCode: string;
    registrationNumber: string;
    status: string;
    gpsStatus: string;
    routeName: string | null;
    tripStatus: string | null;
    delayMinutes: number | null;
  }[];
  incidents: {
    id: number;
    severity: string;
    title: string;
    status: string;
  }[];
}

export function DashboardPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      const res = await apiFetch<AdminOverviewData>('/api/home/admin');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load operations overview');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Operations Overview</h1>
          <p className="muted">Live fleet, trips, GPS health, and operational exceptions</p>
        </div>
        <button className="btn btn-outline" onClick={load} disabled={loading}>
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      {loading && !data ? (
        <p className="muted">Loading overview...</p>
      ) : data ? (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-value">{data.metrics.activeTrips}</div>
              <div className="stat-label">Active Trips</div>
            </div>
            <div className="stat-card" style={{ borderTopColor: 'var(--success)' }}>
              <div className="stat-value">{data.metrics.busesOnRoad}</div>
              <div className="stat-label">Buses On Road</div>
            </div>
            <div className="stat-card" style={{ borderTopColor: 'var(--warning)' }}>
              <div className="stat-value">{data.metrics.delayedTrips}</div>
              <div className="stat-label">Delayed Trips</div>
            </div>
            <div className="stat-card" style={{ borderTopColor: 'var(--danger)' }}>
              <div className="stat-value">{data.metrics.gpsDisconnected}</div>
              <div className="stat-label">GPS Disconnected</div>
            </div>
            <div className="stat-card" style={{ borderTopColor: 'var(--info)' }}>
              <div className="stat-value">{data.metrics.pendingRequests}</div>
              <div className="stat-label">Pending Requests</div>
            </div>
            <div className="stat-card" style={{ borderTopColor: 'var(--danger)' }}>
              <div className="stat-value">{data.metrics.openIncidents}</div>
              <div className="stat-label">Open Incidents</div>
            </div>
          </div>

          <div className="panel">
            <h3>Fleet Status</h3>
            <table>
              <thead>
                <tr>
                  <th>Bus</th>
                  <th>Registration</th>
                  <th>Route</th>
                  <th>Trip</th>
                  <th>GPS</th>
                </tr>
              </thead>
              <tbody>
                {data.fleet.map((bus) => (
                  <tr key={bus.id}>
                    <td><strong>{bus.busCode}</strong></td>
                    <td>{bus.registrationNumber}</td>
                    <td>{bus.routeName || 'Unassigned'}</td>
                    <td>
                      {bus.tripStatus || 'idle'}
                      {bus.delayMinutes ? ` (+${bus.delayMinutes}m)` : ''}
                    </td>
                    <td>
                      <span className={`badge ${bus.gpsStatus === 'live' ? 'badge-success' : 'badge-warning'}`}>
                        {bus.gpsStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="panel">
            <h3>Recent Incidents</h3>
            <table>
              <thead>
                <tr>
                  <th>Severity</th>
                  <th>Title</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.incidents.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <span className={`badge ${item.severity === 'sos' ? 'badge-danger' : 'badge-warning'}`}>
                        {item.severity}
                      </span>
                    </td>
                    <td>{item.title}</td>
                    <td>
                      <span className={`badge ${item.status === 'open' ? 'badge-danger' : 'badge-success'}`}>
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </div>
  );
}
