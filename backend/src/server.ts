import http from 'http';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { PARENT_TRACKING_ROUTES } from './constants/api.constants';
import { initTrackingWebSocket } from './realtime/tracking.socket';
import { authRouter } from './routes/auth';
import { homeRouter } from './routes/home';
import { parentTrackingRouter } from './routes/parentTracking';
import { pool } from './db/pool';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();
const port = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json());

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    res.status(500).json({ status: 'error', database: 'disconnected', detail: String(error) });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/home', homeRouter);
app.use(PARENT_TRACKING_ROUTES.BASE, parentTrackingRouter);

const server = http.createServer(app);
initTrackingWebSocket(server);

server.listen(port, '0.0.0.0', () => {
  console.log(`School Transport API listening on http://localhost:${port}`);
});
