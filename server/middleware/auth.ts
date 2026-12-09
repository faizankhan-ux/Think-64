/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Request, Response, NextFunction } from 'express';
import {
  supabaseAdmin,
  supabaseAnon,
  isAdminSupabaseConfigured,
  isAnonSupabaseConfigured,
  isServerSupabaseConfigured,
} from '../lib/supabase';

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      userId?: string;
      userEmail?: string;
      accessToken?: string;
    }
  }
}

const isDemoToken = (token: string): boolean =>
  token === 'demo-token' || token.startsWith('demo-user-') || token === 'grandmaster-demo-id';

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      error: 'Authentication required. Missing or malformed Authorization header.',
    });
    return;
  }

  const token = authHeader.slice(7).trim();

  // Support demo/sandbox credentials when explicitly requested
  if (isDemoToken(token)) {
    req.userId = token.startsWith('demo-user-') ? token : 'grandmaster-demo-id';
    req.userEmail = 'alexei.candidate@chessmaster.ai';
    req.accessToken = token;
    next();
    return;
  }

  if (!isServerSupabaseConfigured()) {
    const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
    if (isProd) {
      res.status(503).json({
        success: false,
        error:
          'Server Supabase configuration is missing. Configure SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY (or VITE_SUPABASE_ANON_KEY) in environment variables.',
      });
      return;
    }

    // Graceful fallback for local dev sandbox without Supabase configured
    req.userId = 'grandmaster-demo-id';
    req.userEmail = 'alexei.candidate@chessmaster.ai';
    req.accessToken = token;
    next();
    return;
  }

  try {
    const authClient = isAdminSupabaseConfigured()
      ? supabaseAdmin
      : isAnonSupabaseConfigured()
      ? supabaseAnon
      : supabaseAdmin;

    const {
      data: { user },
      error,
    } = await authClient.auth.getUser(token);

    if (error || !user) {
      res.status(401).json({
        success: false,
        error: error?.message || 'Invalid or expired session token.',
      });
      return;
    }

    req.userId = user.id;
    req.userEmail = user.email;
    req.accessToken = token;
    next();
  } catch (err: any) {
    console.error('[Auth Middleware Error]:', err);
    res.status(401).json({
      success: false,
      error: err?.message || 'Authentication verification failed.',
    });
  }
}

/**
 * Optional authentication: attaches user if token exists, but doesn't reject if missing.
 */
export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }

  const token = authHeader.slice(7).trim();
  if (isDemoToken(token)) {
    req.userId = token.startsWith('demo-user-') ? token : 'grandmaster-demo-id';
    req.userEmail = 'alexei.candidate@chessmaster.ai';
    req.accessToken = token;
    next();
    return;
  }

  if (isServerSupabaseConfigured()) {
    try {
      const authClient = isAdminSupabaseConfigured()
        ? supabaseAdmin
        : isAnonSupabaseConfigured()
        ? supabaseAnon
        : supabaseAdmin;
      const {
        data: { user },
      } = await authClient.auth.getUser(token);
      if (user) {
        req.userId = user.id;
        req.userEmail = user.email;
        req.accessToken = token;
      }
    } catch {
      // Ignore errors for optional auth
    }
  }

  next();
}
