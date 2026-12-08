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

// 1. CORS Configuration
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);

app.use(express.json());

// 2. Request Logging Middleware
app.use((req: Request, _res: Response, next: NextFunction) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.url}`);
  next();
});

// 3. Health Check Endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    service: 'Grandmaster AI Backend',
    environment: isProduction ? 'production' : 'development',
  });
});

// 4. Stockfish Chess Engine API
app.use('/api/engine', engineRoutes);

// 5. Lichess & Chess.com Integrations API
app.use('/api/integrations', integrationRoutes);

// 6. Imported Chess Games API
app.use('/api/games', gameRoutes);

// 7. Dashboard Overview & Training Tasks API
app.use('/api/dashboard', dashboardRoutes);

// 8. AI Coach (Mikhail Tal & Gemini) API
app.use('/api/coach', coachRoutes);

// 9. API 404 Guard: Ensure all unmatched /api/* requests return JSON 404, NEVER fall through to HTML
app.all('/api/*', (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// 10. Centralized API Error Handling Middleware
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
