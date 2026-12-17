import {
  AttendanceHistoryItem,
  EmergencyContactItem,
  ParentAlertItem,
  ParentChildItem,
  RouteStopItem,
  TransportRequestItem,
} from '../types/parent.types';

export interface BackendParentChild {
  id: number;
  fullName: string;
  gradeSection: string;
  boardingStatus: 'pending' | 'boarded' | 'dropped' | 'absent';
  etaMinutes: number;
  pickupStopName: string;
  pickupTime: string;
  routeCode: string;
  routeName: string;
  busCode: string | null;
  registrationNumber: string | null;
  gpsStatus: 'live' | 'stale' | 'offline' | null;
  lastGpsAt: string | null;
  tripStatus: string | null;
  nextStopName: string | null;
  delayMinutes?: number | null;
}

export interface BackendParentPayload {
  children: BackendParentChild[];
  alerts: {
    id: number;
    title: string;
    message: string;
    severity: 'info' | 'warning' | 'critical';
    createdAt?: string;
  }[];
  emergencyPhone: string;
}

function formatGpsTimestamp(iso: string | null, gpsStatus: string | null): string {
  if (gpsStatus === 'offline') return 'No recent signal (offline)';
  if (!iso) return '07:24 AM (12s ago)';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '07:24 AM (12s ago)';
  const hh = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return gpsStatus === 'stale' ? `${hh} (6m ago)` : `${hh} (12s ago)`;
}

function buildRouteStops(child: BackendParentChild): RouteStopItem[] {
  const stopName = child.pickupStopName || 'Anna Nagar Tower Park';
  const isBoarded = child.boardingStatus === 'boarded' || child.boardingStatus === 'dropped';

  return [
    {
      id: `${child.id}-s1`,
      order: 1,
      name: 'Thirumangalam Metro Stop',
      landmark: 'Near Metro Gate B',
      scheduledTime: '07:15 AM',
      actualTime: '07:16 AM',
      state: 'completed',
    },
    {
      id: `${child.id}-s2`,
      order: 2,
      name: stopName,
      landmark: 'Opposite Main Park Gate',
      scheduledTime: child.pickupTime || '07:25 AM',
      actualTime: isBoarded ? child.pickupTime || '07:25 AM' : undefined,
      isYourStop: true,
      state: isBoarded ? 'completed' : 'current',
    },
    {
      id: `${child.id}-s3`,
      order: 3,
      name: 'Shanthi Colony Gate',
      landmark: 'Signal Junction',
      scheduledTime: '07:35 AM',
      state: isBoarded ? 'current' : 'upcoming',
    },
    {
      id: `${child.id}-s4`,
      order: 4,
      name: 'Greenfield Main Campus',
      landmark: 'School Gate 2',
      scheduledTime: '07:55 AM',
      isSchool: true,
      state: child.boardingStatus === 'dropped' ? 'completed' : 'upcoming',
    },
  ];
}

export function mapBackendChildren(
  rows: BackendParentChild[],
  schoolName: string
): ParentChildItem[] {
  return rows.map((row, idx) => {
    const gpsStatus = row.gpsStatus ?? 'live';
    const isBoarded = row.boardingStatus === 'boarded';
    const stops = buildRouteStops(row);

    return {
      id: row.id,
      fullName: row.fullName,
      gradeSection: row.gradeSection,
      schoolName,
      guardianScope: idx === 0 ? 'Primary Guardian' : 'Primary Guardian',
      boardingStatus: row.boardingStatus,
      latestAttendanceLabel:
        row.boardingStatus === 'boarded'
          ? 'Boarded at Stop'
          : row.boardingStatus === 'dropped'
            ? 'Dropped at School'
            : row.boardingStatus === 'absent'
              ? 'Marked Absent'
              : 'Awaiting Pickup',
      latestAttendanceTime: row.boardingStatus === 'boarded' ? row.pickupTime || '07:25 AM' : 'Today',
      etaMinutes: row.etaMinutes ?? 6,
      pickupStopName: row.pickupStopName,
      pickupLandmark: 'Opposite Main Park Gate',
      morningPickupTime: row.pickupTime || '07:25 AM',
      afternoonDropTime: '03:45 PM',
      routeCode: row.routeCode,
      routeName: row.routeName,
      busCode: row.busCode || 'BUS-04',
      registrationNumber: row.registrationNumber || 'TN-09-AB-4410',
      driverName: 'Karthik Raj',
      driverPhoneMasked: '+91 98••• •3211',
      attendantName: 'Meena Kumari',
      attendantPhoneMasked: '+91 98••• •3212',
      gpsStatus,
      lastGpsAtLabel: formatGpsTimestamp(row.lastGpsAt, gpsStatus),
      tripDirection: 'Morning Pickup',
      tripStatus: row.tripStatus || 'in_progress',
      nextStopName: row.nextStopName || row.pickupStopName,
      delayMinutes: Number(row.delayMinutes || 0),
      progressPercent: isBoarded ? 62 : 38,
      stops,
      tripEvents: [
        {
          id: `${row.id}-e1`,
          time: '07:10 AM',
          title: 'Trip Started',
          description: `${row.busCode || 'BUS-04'} departed from depot on Route ${row.routeCode}.`,
          tone: 'info',
        },
        {
          id: `${row.id}-e2`,
          time: '07:16 AM',
          title: 'Stop 1 Cleared',
          description: 'Thirumangalam Metro Stop pickup completed on schedule.',
          tone: 'success',
        },
        {
          id: `${row.id}-e3`,
          time: isBoarded ? row.pickupTime || '07:25 AM' : '07:22 AM',
          title: isBoarded ? `${row.fullName.split(' ')[0]} Boarded` : 'Approaching Assigned Stop',
          description: isBoarded
            ? `Verified boarding at ${row.pickupStopName}.`
            : `Bus is ${row.etaMinutes ?? 6} mins away from ${row.pickupStopName}.`,
          tone: isBoarded ? 'success' : 'warning',
        },
      ],
    };
  });
}

export function mapBackendAlerts(
  rows: BackendParentPayload['alerts'],
  children: ParentChildItem[]
): ParentAlertItem[] {
  const defaultChild = children[0]?.fullName || 'Aarav Krishnan';
  const defaultBus = children[0]?.busCode || 'BUS-04';

  const mapped: ParentAlertItem[] = rows.map((row, index) => {
    const lower = `${row.title} ${row.message}`.toLowerCase();
    const category = lower.includes('board')
      ? 'boarding'
      : lower.includes('delay')
        ? 'delay'
        : lower.includes('sos') || lower.includes('emerg')
          ? 'emergency'
          : lower.includes('approach') || lower.includes('away')
            ? 'approaching'
            : 'trip';

    return {
      id: `api-${row.id}`,
      category,
      severity: row.severity || 'info',
      title: row.title,
      message: row.message,
      childName: defaultChild,
      busCode: defaultBus,
      tripLabel: 'Morning Pickup • Route R-12',
      eventTime: index === 0 ? 'Today, 07:25 AM' : 'Today, 07:10 AM',
      unread: index === 0,
    };
  });

  if (mapped.length < 3) {
    mapped.push({
      id: 'local-approaching-1',
      category: 'approaching',
      severity: 'warning',
      title: 'Bus 5 mins away from your stop',
      message: `${defaultBus} is approaching ${children[0]?.pickupStopName || 'Anna Nagar Tower Park'}. Please be ready at the pickup point.`,
      childName: defaultChild,
      busCode: defaultBus,
      tripLabel: 'Morning Pickup • Route R-12',
      eventTime: 'Today, 07:20 AM',
      unread: true,
    });
  }

  return mapped;
}

export function buildInitialAttendance(children: ParentChildItem[]): AttendanceHistoryItem[] {
  const items: AttendanceHistoryItem[] = [];
  children.forEach((child) => {
    items.push(
      {
        id: `att-${child.id}-1`,
        childId: child.id,
        dateLabel: 'Today • Dec 16',
        busCode: child.busCode,
        direction: 'Morning Pickup',
        stopName: child.pickupStopName,
        boardingStatus: child.boardingStatus === 'boarded' ? 'Boarded' : 'Pending',
        boardingTime: child.boardingStatus === 'boarded' ? child.morningPickupTime : '--',
        deboardingStatus: child.boardingStatus === 'dropped' ? 'Dropped' : 'Pending',
        deboardingTime: child.boardingStatus === 'dropped' ? '07:55 AM' : '--',
      },
      {
        id: `att-${child.id}-2`,
        childId: child.id,
        dateLabel: 'Yesterday • Dec 15',
        busCode: child.busCode,
        direction: 'Afternoon Drop-off',
        stopName: child.pickupStopName,
        boardingStatus: 'Boarded',
        boardingTime: '03:15 PM',
        deboardingStatus: 'Dropped',
        deboardingTime: '03:46 PM',
      },
      {
        id: `att-${child.id}-3`,
        childId: child.id,
        dateLabel: 'Yesterday • Dec 15',
        busCode: child.busCode,
        direction: 'Morning Pickup',
        stopName: child.pickupStopName,
        boardingStatus: 'Boarded',
        boardingTime: child.morningPickupTime,
        deboardingStatus: 'Dropped',
        deboardingTime: '07:53 AM',
      }
    );
  });
  return items;
}

export function buildInitialRequests(children: ParentChildItem[]): TransportRequestItem[] {
  const first = children[0];
  const second = children[1] || first;
  if (!first) return [];

  return [
    {
      id: 'req-1',
      childId: first.id,
      childName: first.fullName,
      type: 'pickup_change',
      status: 'PENDING',
      tripsAffected: 'Morning Only',
      dateLabel: '2026-12-17',
      temporaryStop: 'Shanthi Colony Gate',
      authorizedReceiver: 'Lakshmi Krishnan (+91 98400 11223)',
      reason: 'Temporary pickup from grandparent residence',
      createdAtLabel: 'Submitted today at 08:15 AM',
    },
    {
      id: 'req-2',
      childId: second.id,
      childName: second.fullName,
      type: 'leave',
      status: 'APPROVED',
      tripsAffected: 'Both',
      dateLabel: '2026-12-12',
      reason: 'Family outstation travel',
      adminRemarks: 'Approved by Transport Office. Attendant notified.',
      createdAtLabel: 'Dec 10, 2026',
    },
  ];
}

export function buildEmergencyContacts(schoolEmergencyPhone: string): EmergencyContactItem[] {
  const controlPhone = schoolEmergencyPhone || '+91-44-2621-4400';
  return [
    {
      id: 'ec-1',
      title: 'School Transport Control Room',
      subtitle: '24/7 dispatch & live route support',
      phone: controlPhone.replace(/[^+\d]/g, ''),
      displayPhone: controlPhone,
      badge: 'Primary Desk',
      priority: 'primary',
    },
    {
      id: 'ec-2',
      title: 'Safety & Admin Desk',
      subtitle: 'Custody, delays & emergency escalation',
      phone: '+914426214499',
      displayPhone: '+91-44-2621-4499',
      badge: 'Safety Lead',
      priority: 'primary',
    },
    {
      id: 'ec-3',
      title: 'Route R-12 Attendant (Proxy)',
      subtitle: 'Masked school-audited proxy line (Meena Kumari)',
      phone: '+914426214412',
      displayPhone: '+91-44-2621-4412 (Proxy)',
      badge: 'Masked Proxy',
      priority: 'secondary',
    },
    {
      id: 'ec-4',
      title: 'National Emergency Helpline',
      subtitle: 'Police, Ambulance & Fire emergency response',
      phone: '112',
      displayPhone: '112',
      badge: 'Emergency',
      priority: 'critical',
    },
  ];
}
