/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, Session, AuthError } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured, UserProfile } from '../lib/supabase';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  isLoading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<{ error: AuthError | Error | null }>;
  signUp: (
    email: string,
    password: string,
    username?: string
  ) => Promise<{ error: AuthError | Error | null; user: User | null }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: AuthError | Error | null }>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<{ error: Error | null }>;
  loginAsDemoUser: () => void;
}

const DEMO_STORAGE_KEY = 'grandmaster_ai_demo_session';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const configured = isSupabaseConfigured();

  // Fetch or initialize user profile from public.profiles
  const fetchProfile = async (userId: string, userEmail?: string) => {
    if (!configured) {
      // Local fallback profile
      setProfile({
        id: userId,
        username: userEmail ? userEmail.split('@')[0] : 'ChessGrandmaster',
        avatar_url: null,
      });
      return;
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error && error.code === 'PGRST116') {
        // Profile does not exist yet; create it
        const fallbackUsername = userEmail ? userEmail.split('@')[0] : `user_${userId.slice(0, 4)}`;
        const { data: newProfile } = await supabase
          .from('profiles')
          .insert({ id: userId, username: fallbackUsername })
          .select()
          .single();
        if (newProfile) setProfile(newProfile);
      } else if (data) {
        setProfile(data);
      }
    } catch (err) {
      console.warn('Error fetching Supabase profile:', err);
    }
  };

  useEffect(() => {
    // 1. If Supabase is genuinely configured, listen to real Supabase Auth
    if (configured) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        setSession(session);
        setUser(session?.user ?? null);
        if (session?.user) {
          fetchProfile(session.user.id, session.user.email);
        }
        setIsLoading(false);
      });

      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        if (session?.user) {
          fetchProfile(session.user.id, session.user.email);
        } else {
          setProfile(null);
        }
        setIsLoading(false);
      });

      return () => {
        subscription.unsubscribe();
      };
    } else {
      // 2. Fallback: check if user is logged into the local sandbox demo session
      try {
        const stored = localStorage.getItem(DEMO_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          setUser(parsed.user);
          setProfile(parsed.profile);
        }
      } catch {
        // ignore
      }
      setIsLoading(false);
    }
  }, [configured]);

  // Sign in with Email and Password
  const signIn = async (email: string, password: string) => {
    if (!configured) {
      // Emulate signin for preview testing when project credentials are not yet entered
      const mockUser: User = {
        id: 'demo-user-1234',
        app_metadata: {},
        user_metadata: { username: email.split('@')[0] },
        aud: 'authenticated',
        created_at: new Date().toISOString(),
        email,
      } as any;
      const mockProfile: UserProfile = {
        id: 'demo-user-1234',
        username: email.split('@')[0],
        avatar_url: null,
      };
      setUser(mockUser);
      setProfile(mockProfile);
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify({ user: mockUser, profile: mockProfile }));
      return { error: null };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (data?.user) {
      await fetchProfile(data.user.id, data.user.email);
    }

    return { error };
  };

  // Sign up with Email and Password
  const signUp = async (email: string, password: string, username?: string) => {
    if (!configured) {
      const mockUser: User = {
        id: `user-${Date.now()}`,
        app_metadata: {},
        user_metadata: { username: username || email.split('@')[0] },
        aud: 'authenticated',
        created_at: new Date().toISOString(),
        email,
      } as any;
      const mockProfile: UserProfile = {
        id: mockUser.id,
        username: username || email.split('@')[0],
        avatar_url: null,
      };
      setUser(mockUser);
      setProfile(mockProfile);
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify({ user: mockUser, profile: mockProfile }));
      return { error: null, user: mockUser };
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username: username || email.split('@')[0],
        },
      },
    });

    if (data?.user) {
      await fetchProfile(data.user.id, data.user.email);
    }

    return { error, user: data?.user ?? null };
  };

  // Sign out
  const signOut = async () => {
    if (configured) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setSession(null);
    setProfile(null);
    localStorage.removeItem(DEMO_STORAGE_KEY);
  };

  // Password Reset
  const resetPassword = async (email: string) => {
    if (!configured) {
      return { error: null };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    return { error };
  };

  // Update Profile
  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!user) return { error: new Error('User not authenticated') };

    if (!configured) {
      setProfile((prev) => (prev ? { ...prev, ...updates } : null));
      return { error: null };
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', user.id)
        .select()
        .single();

      if (error) throw error;
      if (data) setProfile(data);
      return { error: null };
    } catch (err: any) {
      return { error: err };
    }
  };

  // Convenient Demo / Instant Login
  const loginAsDemoUser = () => {
    const demoUser: User = {
      id: 'grandmaster-demo-id',
      app_metadata: {},
      user_metadata: { username: 'AlexeiCandidate' },
      aud: 'authenticated',
      created_at: new Date().toISOString(),
      email: 'alexei.candidate@chessmaster.ai',
    } as any;
    const demoProfile: UserProfile = {
      id: 'grandmaster-demo-id',
      username: 'AlexeiCandidate',
      avatar_url: null,
    };
    setUser(demoUser);
    setProfile(demoProfile);
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify({ user: demoUser, profile: demoProfile }));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        isLoading,
        isConfigured: configured,
        signIn,
        signUp,
        signOut,
        resetPassword,
        updateProfile,
        loginAsDemoUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
