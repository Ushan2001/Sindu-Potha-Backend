import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { connectDB } from './config/db.js';
import playlistRoutes from './routes/playlists.js';
import songRoutes from './routes/songs.js';

const app = express();

const allowedOrigins = process.env.CLIENT_URL
  ? [
      ...new Set([
        ...process.env.CLIENT_URL.split(',').map((s) => s.trim()).filter(Boolean),
        'http://localhost:3000',
        'http://localhost:5173',
      ]),
    ]
  : '*';

app.set('trust proxy', 1);
app.use(helmet());
app.use(
  cors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.options('*', cors({ origin: allowedOrigins }));
app.use(express.json());
app.use(morgan('dev'));
app.use('/api', rateLimit({ windowMs: 60_000, max: 120 }));

const ensureDB = async (_req, _res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
};

app.get('/', (_req, res) => res.json({ ok: true, service: 'Sindu Potha API' }));
app.get('/health', (_req, res) => res.json({ ok: true }));
app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.use('/api/playlists', ensureDB, playlistRoutes);
app.use('/api/songs', ensureDB, songRoutes);

app.use((_req, res) => res.status(404).json({ message: 'Not found' }));
app.use((err, _req, res, _next) => {
  console.error(err);
  res
    .status(err.status || 500)
    .json({ message: err.message || 'Server error' });
});

if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;
  connectDB()
    .then(() => app.listen(PORT, () => console.log(`API running on :${PORT}`)))
    .catch((e) => {
      console.error('DB connection failed', e);
      process.exit(1);
    });
}

export default app;
