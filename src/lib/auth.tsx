'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { getSupabase } from '@/lib/supabase/client';

export type AppUser = {
  id: string;
  email: string | null;
  firstName: string | null;
  imageUrl: string | null;
  hasImage: boolean;
  primaryEmailAddress: { emailAddress: string } | null;
};

type AuthState = {
  isLoaded: boolean;
  isSignedIn: boolean;
  user: AppUser | null;
  signOut: (options?: { redirectUrl?: string }) => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

function toAppUser(user: User | null | undefined): AppUser | null {
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const fullName = typeof meta.full_name === 'string' ? meta.full_name : typeof meta.name === 'string' ? meta.name : '';
  const imageUrl = typeof meta.avatar_url === 'string' ? meta.avatar_url : typeof meta.picture === 'string' ? meta.picture : null;
  const email = user.email ?? null;
  return {
    id: user.id,
    email,
    firstName: fullName.trim().split(/\s+/)[0] || null,
    imageUrl,
    hasImage: Boolean(imageUrl),
    primaryEmailAddress: email ? { emailAddress: email } : null,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [user, setUser] = useState<AppUser | null>(null);

  useEffect(() => {
    const supabase = getSupabase();
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      setUser(toAppUser(data.user));
      setIsLoaded(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = toAppUser(session?.user);
      setUser((current) => (current?.id === next?.id && current?.email === next?.email ? current : next));
      setIsLoaded(true);
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);

  const signOut = useCallback(async (options?: { redirectUrl?: string }) => {
    const { error } = await getSupabase().auth.signOut();
    if (error) throw error;
    window.location.assign(options?.redirectUrl ?? '/');
  }, []);

  const value = useMemo<AuthState>(() => ({ isLoaded, isSignedIn: Boolean(user), user, signOut }), [isLoaded, user, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthState(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuthState deve stare dentro <AuthProvider>');
  return ctx;
}

/** Stessa forma di useUser() di Clerk usata dall'app: { isLoaded, isSignedIn, user }. */
export function useUser() {
  const { isLoaded, isSignedIn, user } = useAuthState();
  return { isLoaded, isSignedIn, user };
}

export function useSignOut() {
  return useAuthState().signOut;
}
