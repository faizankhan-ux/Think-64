/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const supabaseAnonKey =
  process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
// Check for dedicated service role key or secret key
const supabaseServiceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  (supabaseAnonKey.startsWith('sb_secret_') ? supabaseAnonKey : '');

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const isUuid = (value: string | undefined | null): boolean =>
  Boolean(value && UUID_REGEX.test(value));

const isValidSupabaseUrl = (): boolean =>
  Boolean(
    supabaseUrl &&
      !supabaseUrl.includes('placeholder') &&
      !supabaseUrl.includes('your-project.supabase.co')
  );

export const isAdminSupabaseConfigured = (): boolean =>
  isValidSupabaseUrl() &&
  Boolean(
    supabaseServiceKey &&
      !supabaseServiceKey.includes('placeholder') &&
      !supabaseServiceKey.includes('your-supabase-service-role-key')
  );

export const isAnonSupabaseConfigured = (): boolean =>
  isValidSupabaseUrl() &&
  Boolean(
    supabaseAnonKey &&
      !supabaseAnonKey.includes('placeholder') &&
      !supabaseAnonKey.includes('your-anon-key') &&
      !supabaseAnonKey.startsWith('sb_secret_')
  );

export const isServerSupabaseConfigured = (): boolean =>
  isAdminSupabaseConfigured() || isAnonSupabaseConfigured();

// Admin client with service role key (bypasses RLS for system operations)
export const supabaseAdmin: SupabaseClient = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseServiceKey || 'placeholder-service-key',
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  }
);

// Anon client for JWT verification when service role key is not provided
export const supabaseAnon: SupabaseClient = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key',
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  }
);

// User-scoped Supabase client that respects RLS policies for a given JWT
export const createUserSupabaseClient = (accessToken: string): SupabaseClient => {
  return createClient(
    supabaseUrl || 'https://placeholder.supabase.co',
    supabaseAnonKey || 'placeholder-anon-key',
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    }
  );
};

/**
 * Returns the appropriate Supabase client for a request.
 * Prefers a user-scoped RLS client when a real JWT and anon key are available,
 * falling back to supabaseAdmin when only the service role key is configured.
 */
export const getSupabaseClient = (accessToken?: string): SupabaseClient => {
  if (
    accessToken &&
    accessToken.includes('.') &&
    isAnonSupabaseConfigured()
  ) {
    return createUserSupabaseClient(accessToken);
  }
  return supabaseAdmin;
};
