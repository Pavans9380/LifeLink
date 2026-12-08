import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { ensureDatabaseSeeded } from './src/db/seed.ts';
import authRoutes from './src/routes/auth.ts';
import bloodRoutes from './src/routes/blood.ts';
import communityRoutes from './src/routes/community.ts';
import sosRoutes from './src/routes/sos.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Lightweight health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'lifelink' });
});

// Lazily ensure demonstration data is seeded on first API interaction
app.use('/api', async (_req, _res, next) => {
  await ensureDatabaseSeeded();
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api/sos', sosRoutes);
app.use('/api', bloodRoutes);
app.use('/api', communityRoutes);

// Global API error handler
app.use('/api', (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled API error:', err);
  res.status(err?.status || 500).json({
    error: err?.message || 'An unexpected server error occurred.',
  });
});

async function startServer() {
  const distDir = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LifeLink server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
