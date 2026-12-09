import type { Session } from '@supabase/supabase-js';
import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';

import { isSupabaseConfigured, supabase } from '@/lib/supabase';

type AuthContextValue = {
  session: Session | null;
  /** True until the saved session has been read from storage. */
  isLoading: boolean;
  isConfigured: boolean;
  /**
   * True between entering the reset code and saving the new password.
   * Verifying the code logs the user in, but they must stay on the
   * "Create new password" screen until they finish.
   */
  isRecoveringPassword: boolean;
  setRecoveringPassword: (value: boolean) => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  // Nothing to load when Supabase isn't set up yet.
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const [isRecoveringPassword, setRecoveringPassword] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setSession(data.session);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    setRecoveringPassword(false);
    await supabase.auth.signOut();
  };

  return (
    <AuthContext
      value={{
        session,
        isLoading,
        isConfigured: isSupabaseConfigured,
        isRecoveringPassword,
        setRecoveringPassword,
        signOut,
      }}>
      {children}
    </AuthContext>
  );
}

export function useAuth() {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>.');
  return value;
}
