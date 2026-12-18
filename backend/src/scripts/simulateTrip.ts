import dotenv from 'dotenv';
import path from 'path';
import { RowDataPacket } from 'mysql2';
import { TRACKING_QUERIES } from '../constants/trackingQueries.constants';
import { initializeDatabase } from '../db/init';
import { processBusLocationUpdate } from '../services/tracking.service';
import { pool } from '../db/pool';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const DEFAULT_TRIP_ID = 1;
const TICK_INTERVAL_MS = 2500;

const SIMULATED_ROUTE_POINTS = [
  { latitude: 13.0853, longitude: 80.2016, speedKmph: 24, heading: 85 },
  { latitude: 13.0861, longitude: 80.2058, speedKmph: 28, heading: 90 },
  { latitude: 13.0869, longitude: 80.2102, speedKmph: 26, heading: 105 },
  { latitude: 13.0852, longitude: 80.2141, speedKmph: 30, heading: 118 },
  { latitude: 13.0836, longitude: 80.2179, speedKmph: 27, heading: 112 },
  { latitude: 13.0825, longitude: 80.2221, speedKmph: 25, heading: 108 },
  { latitude: 13.0815, longitude: 80.2264, speedKmph: 18, heading: 100 },
];

async function resetTripToFirstStop(tripId: number): Promise<void> {
  const [tripRows] = await pool.query<RowDataPacket[]>(
    TRACKING_QUERIES.TRIP_WITH_VEHICLE_AND_STOPS,
    [tripId]
  );
  const trip = tripRows[0];
  if (!trip) return;

  const [stops] = await pool.query<RowDataPacket[]>(
    TRACKING_QUERIES.ROUTE_STOPS_WITH_COORDS,
    [trip.routeId]
  );
  if (stops[0]?.name) {
    await pool.query(TRACKING_QUERIES.UPDATE_TRIP_NEXT_STOP, [stops[0].name, tripId]);
  }
}

async function runTripSimulation(): Promise<void> {
  await initializeDatabase();
  const tripId = Number(process.argv[2] || DEFAULT_TRIP_ID);
  await resetTripToFirstStop(tripId);
  console.log(`Starting dev GPS simulation for tripId=${tripId} (interval ${TICK_INTERVAL_MS}ms)...`);

  for (let i = 0; i < SIMULATED_ROUTE_POINTS.length; i += 1) {
    const point = SIMULATED_ROUTE_POINTS[i];
    const result = await processBusLocationUpdate({ tripId, ...point });
    if (!result) {
      console.error(`Trip ${tripId} not found.`);
      break;
    }

    console.log(
      `[Tick ${i + 1}/${SIMULATED_ROUTE_POINTS.length}] lat=${point.latitude}, lng=${point.longitude}, eta=${result.locationUpdate.etaMinutes}m, progress=${result.locationUpdate.progressPercent}%`
    );

    if (result.stopArrived) {
      console.log(`  -> Stop arrived: ${result.stopArrived.stopName} (Next: ${result.stopArrived.nextStopName})`);
    }

    if (i < SIMULATED_ROUTE_POINTS.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, TICK_INTERVAL_MS));
    }
  }

  await pool.end();
  console.log('Trip simulation completed.');
}

runTripSimulation().catch(async (error) => {
  console.error('Trip simulation failed:', error);
  await pool.end();
  process.exit(1);
});
