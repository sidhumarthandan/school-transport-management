import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { authRouter } from './routes/auth';
import { homeRouter } from './routes/home';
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

app.listen(port, '0.0.0.0', () => {
  console.log(`School Transport API listening on http://localhost:${port}`);
});
