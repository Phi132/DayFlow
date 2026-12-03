import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { verifyDatabaseConnection } from './config/db';
import { isRealAIEnabled } from './services/naviService';
import authRoutes from './routes/authRoutes';
import scheduleRoutes from './routes/scheduleRoutes';
import naviRoutes from './routes/naviRoutes';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 4000;

// Allow localhost & local LAN IPs (e.g. 192.168.x.x:5173) so mobile testing on Wi-Fi works seamlessly
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'DayFlow API',
    aiMode: isRealAIEnabled() ? 'openai' : 'navi-builtin',
    timestamp: new Date().toISOString(),
  });
});

// Core API Routes
app.use('/api/auth', authRoutes);
app.use('/api/tasks', scheduleRoutes);
app.use('/api/schedules', scheduleRoutes);
app.use('/api/navi', naviRoutes);

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error('[Unhandled Express Error]:', err);
    res.status(500).json({ error: 'Đã có lỗi hệ thống xảy ra.' });
  }
);

app.listen(PORT, '0.0.0.0', async () => {
  console.log(`\n🚀 DayFlow Backend running at http://0.0.0.0:${PORT}`);
  console.log(
    `✨ Navi AI Engine: ${
      isRealAIEnabled()
        ? 'OpenAI SDK Connected'
        : 'Built-in Structured Engine (set OPENAI_API_KEY in .env to enable OpenAI)'
    }`
  );
  await verifyDatabaseConnection();
});
