-- ==============================================================================
-- GRANDMASTER AI — SUPABASE PROFILES SCHEMA & AUTH TRIGGER
-- Run this migration in your Supabase SQL Editor: Dashboard -> SQL Editor -> New Query
-- ==============================================================================

-- 1. Create the profiles table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  avatar_url TEXT,
  chessboard_settings JSONB DEFAULT '{
    "theme_id": "classic_wood",
    "piece_style": "staunton",
    "board_size": "responsive",
    "show_coordinates": true,
    "show_legal_moves": true,
    "show_last_move": true,
    "show_selected_square": true,
    "use_custom_colors": false
  }'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 3. Define RLS Policies
-- Allow anyone authenticated to read public profile details
DROP POLICY IF EXISTS "Profiles are readable by authenticated users" ON public.profiles;
CREATE POLICY "Profiles are readable by authenticated users"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (true);

-- Allow users to update only their own profile row
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Allow users to insert their own profile row if needed
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- 4. Function & Trigger to automatically create a profile when a new user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  extracted_username TEXT;
BEGIN
  -- Extract username from metadata if provided, otherwise derive from email
  extracted_username := COALESCE(
    NEW.raw_user_meta_data->>'username',
    split_part(NEW.email, '@', 1) || '_' || substr(NEW.id::text, 1, 4)
  );

  INSERT INTO public.profiles (id, username, avatar_url, created_at, updated_at)
  VALUES (
    NEW.id,
    extracted_username,
    NEW.raw_user_meta_data->>'avatar_url',
    now(),
    now()
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to execute handle_new_user on auth.users insert
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 5. Updated_at automated timestamp updater function
CREATE OR REPLACE FUNCTION public.set_current_timestamp_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_profiles_updated_at ON public.profiles;
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();


-- ==============================================================================
-- 6. CONNECTED ACCOUNTS TABLE (Lichess & Chess.com)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.connected_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('lichess', 'chesscom')),
  external_username TEXT NOT NULL,
  external_user_id TEXT,
  access_token TEXT, -- Encrypted/protected access token (Lichess OAuth only, NULL for Chess.com)
  refresh_token TEXT,
  token_expires_at TIMESTAMPTZ,
  connected_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  last_synced_at TIMESTAMPTZ,
  sync_status TEXT DEFAULT 'idle' CHECK (sync_status IN ('idle', 'syncing', 'completed', 'error')),
  sync_error TEXT,
  games_imported INTEGER DEFAULT 0,
  
  CONSTRAINT uq_user_platform UNIQUE(user_id, platform)
);

CREATE INDEX IF NOT EXISTS idx_connected_accounts_user_id ON public.connected_accounts(user_id);

ALTER TABLE public.connected_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read their own connected accounts" ON public.connected_accounts;
CREATE POLICY "Users can read their own connected accounts"
  ON public.connected_accounts FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own connected accounts" ON public.connected_accounts;
CREATE POLICY "Users can insert their own connected accounts"
  ON public.connected_accounts FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own connected accounts" ON public.connected_accounts;
CREATE POLICY "Users can update their own connected accounts"
  ON public.connected_accounts FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own connected accounts" ON public.connected_accounts;
CREATE POLICY "Users can delete their own connected accounts"
  ON public.connected_accounts FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- ==============================================================================
-- 7. IMPORTED GAMES TABLE
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.imported_games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('lichess', 'chesscom')),
  external_game_id TEXT NOT NULL,
  external_game_url TEXT,
  pgn TEXT NOT NULL,
  white_player TEXT NOT NULL,
  black_player TEXT NOT NULL,
  white_rating INTEGER,
  black_rating INTEGER,
  user_color TEXT CHECK (user_color IN ('white', 'black')),
  result TEXT, -- '1-0', '0-1', '1/2-1/2', '*'
  played_at TIMESTAMPTZ,
  time_control TEXT,
  time_class TEXT, -- 'bullet', 'blitz', 'rapid', 'classical', 'correspondence', 'daily'
  opening_name TEXT,
  eco_code TEXT,
  is_rated BOOLEAN DEFAULT false,
  variant TEXT DEFAULT 'standard',
  termination TEXT,
  starting_fen TEXT DEFAULT 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  final_fen TEXT,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),

  CONSTRAINT uq_user_platform_game UNIQUE(user_id, platform, external_game_id)
);

CREATE INDEX IF NOT EXISTS idx_imported_games_user_id ON public.imported_games(user_id);
CREATE INDEX IF NOT EXISTS idx_imported_games_platform ON public.imported_games(platform);
CREATE INDEX IF NOT EXISTS idx_imported_games_played_at ON public.imported_games(played_at DESC);
CREATE INDEX IF NOT EXISTS idx_imported_games_user_platform ON public.imported_games(user_id, platform);
CREATE INDEX IF NOT EXISTS idx_imported_games_time_class ON public.imported_games(time_class);

ALTER TABLE public.imported_games ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read their own imported games" ON public.imported_games;
CREATE POLICY "Users can read their own imported games"
  ON public.imported_games FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own imported games" ON public.imported_games;
CREATE POLICY "Users can insert their own imported games"
  ON public.imported_games FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own imported games" ON public.imported_games;
CREATE POLICY "Users can delete their own imported games"
  ON public.imported_games FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
