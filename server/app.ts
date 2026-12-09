/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import engineRoutes from './routes/engineRoutes';
import integrationRoutes from './routes/integrationRoutes';
import gameRoutes from './routes/gameRoutes';
import dashboardRoutes from './routes/dashboardRoutes';
import coachRoutes from './routes/coachRoutes';

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';

export const app = express();

// Trust Vercel / reverse-proxy headers so req.protocol and req.get('host') resolve accurately
app.set('trust proxy', 1);

// 1. CORS Configuration
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);

app.use(express.json());

// 2. Normalize Vercel rewritten API paths and strip internal __vercel_path query parameter
app.use((req: Request, _res: Response, next: NextFunction) => {
  const pathParam = req.query.__vercel_path;
  if (typeof pathParam === 'string') {
    const queryEntries = new URLSearchParams();
    for (const [k, v] of Object.entries(req.query)) {
      if (k === '__vercel_path') continue;
      if (Array.isArray(v)) {
        for (const item of v) queryEntries.append(k, String(item));
      } else if (v !== undefined) {
        queryEntries.append(k, String(v));
      }
    }
    const qs = queryEntries.toString();
    const isRootApiPath = req.path === '/api' || req.path === '/api/index' || req.path === '/api/index.ts';
    const targetPath = isRootApiPath
      ? `/api/${pathParam.replace(/^\/+/, '')}`.replace(/\/+$/, '') || '/api'
      : req.path;
    req.url = `${targetPath}${qs ? `?${qs}` : ''}`;
    delete req.query.__vercel_path;
  }
  next();
});

// 3. Request Logging Middleware
app.use((req: Request, _res: Response, next: NextFunction) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.originalUrl || req.url}`);
  next();
});

// 4. Health Check Endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    service: 'Grandmaster AI Backend',
    environment: isProduction ? 'production' : 'development',
  });
});

// 5. Stockfish Chess Engine API
app.use('/api/engine', engineRoutes);

// 6. Lichess & Chess.com Integrations API
app.use('/api/integrations', integrationRoutes);

// 7. Imported Chess Games API
app.use('/api/games', gameRoutes);

// 8. Dashboard Overview & Training Tasks API
app.use('/api/dashboard', dashboardRoutes);

// 9. AI Coach (Mikhail Tal & Gemini) API
app.use('/api/coach', coachRoutes);

// 10. API 404 Guard: Ensure all unmatched /api/* requests return JSON 404, NEVER fall through to HTML
app.all('/api/*', (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// 11. Centralized API Error Handling Middleware
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[Server Error]:', err);
  const status = typeof err?.status === 'number' ? err.status : 500;
  const message =
    typeof err?.message === 'string' && err.message.trim()
      ? err.message
      : 'Internal Server Error';
  res.status(status).json({
    success: false,
    error: message,
    status,
  });
});

export default app;
