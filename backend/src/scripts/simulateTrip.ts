import 'reflect-metadata';
import dotenv from 'dotenv';
import path from 'path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { TrackingService } from '../tracking/tracking.service';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const TICK_INTERVAL_MS = 2500;

async function runTripSimulation(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
    const trackingService = app.get(TrackingService);
    const argTripId = process.argv[2] ? Number(process.argv[2]) : null;
    if (argTripId !== null && (!Number.isInteger(argTripId) || argTripId <= 0)) {
      console.error('Invalid tripId argument. Usage: npm run simulate:trip -- <tripId>');
      process.exitCode = 1;
      return;
    }

    const tripId = argTripId ?? (await trackingService.findDefaultSimulationTripId());
    if (!tripId) {
      console.error(
        'No trips found in database. Assign a driver or attendant to a bus in Admin Panel -> Bus & Routes first.'
      );
      process.exitCode = 1;
      return;
    }

    const waypoints = await trackingService.prepareTripSimulation(tripId);
    if (waypoints.length === 0) {
      console.error(`Trip ${tripId} or its route stops were not found.`);
      process.exitCode = 1;
      return;
    }

    console.log(
      `Starting dev GPS simulation for tripId=${tripId} across ${waypoints.length} waypoints (interval ${TICK_INTERVAL_MS}ms)...`
    );

    for (let i = 0; i < waypoints.length; i += 1) {
      const point = waypoints[i];
      const result = await trackingService.processBusLocationUpdate({ tripId, ...point });
      if (!result) {
        console.error(`Trip ${tripId} not found.`);
        break;
      }

      console.log(
        `[Tick ${i + 1}/${waypoints.length}] lat=${point.latitude}, lng=${point.longitude}, eta=${result.locationUpdate.etaMinutes}m, progress=${result.locationUpdate.progressPercent}%`
      );

      if (result.stopArrived) {
        console.log(
          `  -> Stop arrived: ${result.stopArrived.stopName} (Next: ${
            result.stopArrived.nextStopName || 'Route Completed'
          })`
        );
      }

      if (i < waypoints.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, TICK_INTERVAL_MS));
      }
    }
  } finally {
    await app.close();
  }

  console.log('Trip simulation completed.');
}

runTripSimulation().catch((error) => {
  console.error('Trip simulation failed:', error);
  process.exit(1);
});
