import React from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, ROLE_THEMES } from '../../../core/theme/colors';
import { RoleHeader, StatCard, StatusBadge } from '../../../shared/components/UI';
import { useRoleHomeData } from '../../../shared/hooks/useRoleHomeData';

interface AdminHomePayload {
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

export function AdminHomeScreen() {
  const theme = ROLE_THEMES.admin;
  const { data, loading, refreshing, error, refresh } = useRoleHomeData<AdminHomePayload>('/api/home/admin');

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.accent} />}
      >
        <RoleHeader role="admin" />

        {loading && !data ? (
          <ActivityIndicator size="large" color={theme.accent} style={{ marginTop: 40 }} />
        ) : error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : data ? (
          <>
            <Text style={styles.sectionTitle}>Operations Overview</Text>
            <View style={styles.statsGrid}>
              <StatCard label="Active Trips" value={data.metrics.activeTrips} accent={theme.accent} />
              <StatCard label="Buses On Road" value={data.metrics.busesOnRoad} accent={COLORS.success} />
              <StatCard label="Delayed Trips" value={data.metrics.delayedTrips} accent={COLORS.warning} />
              <StatCard label="GPS Disconnected" value={data.metrics.gpsDisconnected} accent={COLORS.danger} />
              <StatCard label="Pending Requests" value={data.metrics.pendingRequests} accent={COLORS.info} />
              <StatCard label="Open Incidents" value={data.metrics.openIncidents} accent={COLORS.danger} />
            </View>

            <Text style={styles.sectionTitle}>Fleet Status</Text>
            <View style={styles.cardList}>
              {data.fleet.map((bus) => (
                <View key={bus.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>
                      {bus.busCode} • {bus.registrationNumber}
                    </Text>
                    <StatusBadge
                      label={bus.gpsStatus === 'live' ? 'GPS LIVE' : `GPS ${bus.gpsStatus}`}
                      tone={bus.gpsStatus === 'live' ? 'success' : 'warning'}
                    />
                  </View>
                  <Text style={styles.cardSub}>{bus.routeName || 'Unassigned route'}</Text>
                  <Text style={styles.cardMeta}>
                    Trip: {bus.tripStatus || 'idle'}
                    {bus.delayMinutes ? ` • Delayed ${bus.delayMinutes}m` : ''}
                  </Text>
                </View>
              ))}
            </View>

            <Text style={styles.sectionTitle}>Exceptions & Incidents</Text>
            <View style={styles.cardList}>
              {data.incidents.map((item) => (
                <View key={item.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <StatusBadge
                      label={item.severity}
                      tone={item.severity === 'sos' ? 'danger' : 'warning'}
                    />
                    <StatusBadge
                      label={item.status}
                      tone={item.status === 'open' ? 'danger' : 'success'}
                    />
                  </View>
                  <Text style={[styles.cardTitle, { marginTop: 8 }]}>{item.title}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: 16, paddingBottom: 32 },
  sectionTitle: { color: COLORS.text, fontSize: 16, fontWeight: '700', marginTop: 8, marginBottom: 10 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  cardList: { gap: 10, marginBottom: 12 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  cardSub: { color: COLORS.textMuted, fontSize: 13, marginTop: 6 },
  cardMeta: { color: COLORS.textMuted, fontSize: 12, marginTop: 4, textTransform: 'capitalize' },
  errorBox: { backgroundColor: COLORS.dangerBg, borderRadius: 12, padding: 14 },
  errorText: { color: '#FCA5A5', fontSize: 13 },
});
