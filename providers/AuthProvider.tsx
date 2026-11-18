import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Session } from '@/services/auth/authService';
import { useServices } from './ServicesProvider';

interface AuthContextValue {
  session: Session | null;
  booting: boolean;
  login(email: string, password: string, remember: boolean): Promise<Session>;
  logout(): Promise<void>;
  recover(email: string): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { auth, http } = useServices();
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(auth.getSession());
  const [booting, setBooting] = useState(true);

  useEffect(() => auth.subscribe(setSession), [auth]);

  useEffect(() => {
    let alive = true;
    auth
      .restore()
      .catch(() => null)
      .finally(() => alive && setBooting(false));
    return () => {
      alive = false;
    };
  }, [auth]);

  // Refresh failed / session revoked (e.g. account suspended) → back to A1.
  useEffect(() => http.events.on('unauthorized', () => void auth.logout()), [http, auth]);

  const logout = useCallback(async () => {
    await auth.logout();
    queryClient.clear();
  }, [auth, queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      booting,
      login: (e, p, r) => auth.login(e, p, r),
      logout,
      recover: (e) => auth.recover(e),
    }),
    [session, booting, auth, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** Current session (throws if called on a public screen). */
export function useSession(): Session {
  const { session } = useAuth();
  if (!session) throw new Error('No active session');
  return session;
}
