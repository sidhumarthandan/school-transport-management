import { ParentChildItem } from '../types/parent.types';

/**
 * Synchronizes route stop progress states from live nextStopName and tripStatus updates.
 */
export function syncStopsState(
  stops: ParentChildItem['stops'],
  nextStopName: string | null | undefined,
  tripStatus: string | null | undefined,
  arrivedStop?: { stopName: string; actualTime: string }
): ParentChildItem['stops'] {
  if (stops.length === 0) return stops;

  if (tripStatus === 'completed') {
    return stops.map((s) => ({
      ...s,
      state: 'completed' as const,
      ...(arrivedStop && s.name.toLowerCase() === arrivedStop.stopName.toLowerCase()
        ? { actualTime: arrivedStop.actualTime }
        : { actualTime: s.actualTime || s.scheduledTime }),
    }));
  }

  const targetName = nextStopName?.toLowerCase();
  const targetIdx = targetName
    ? stops.findIndex((s) => s.name.toLowerCase() === targetName)
    : -1;

  if (targetIdx < 0 && !arrivedStop) {
    return stops;
  }

  return stops.map((s, idx) => {
    const isJustArrived =
      arrivedStop && s.name.toLowerCase() === arrivedStop.stopName.toLowerCase();

    let nextState = s.state;
    if (targetIdx >= 0) {
      nextState = idx < targetIdx ? 'completed' : idx === targetIdx ? 'current' : 'upcoming';
    } else if (isJustArrived) {
      nextState = 'completed';
    }

    return {
      ...s,
      state: nextState,
      ...(isJustArrived
        ? { actualTime: arrivedStop.actualTime }
        : nextState === 'completed' && !s.actualTime
          ? { actualTime: s.scheduledTime }
          : {}),
    };
  });
}
