import { config } from '@/constants/config';
import { decodeJwt, isExpired, type JwtClaims } from '@/lib/jwt';
import { createPkcePair } from '@/lib/pkce';
import type { HttpClient } from '@/services/http/client';
import { ApiError, isNetworkError, UnauthorizedError } from '@/services/http/errors';
import type { KeyValueStore } from '@/services/device/storage';
import type { Role } from '@/types/domain';

export const REFRESH_TOKEN_KEY = 'auth.refresh_token';
export const SESSION_SNAPSHOT_KEY = 'auth.session';

export interface Session {
  accessToken: string;
  refreshToken: string;
  claims: JwtClaims;
  role: Role;
}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: 'Bearer';
  expires_in: number;
}

export type LoginErrorCode = 'invalid_credentials' | 'account_locked' | 'account_suspended' | 'network' | 'unknown';

export class LoginError extends Error {
  constructor(public code: LoginErrorCode, message: string) {
    super(message);
    this.name = 'LoginError';
  }
}

export const LOGIN_ERROR_MESSAGES: Record<LoginErrorCode, string> = {
  invalid_credentials: 'Correo o contraseña incorrectos. Revisa tus datos e inténtalo de nuevo.',
  account_locked: 'Tu cuenta está bloqueada por intentos fallidos. Usa "Recuperar acceso" o contacta a coordinación.',
  account_suspended: 'Tu cuenta está suspendida. Contacta a un administrador.',
  network: 'Sin conexión. Necesitas señal para iniciar sesión por primera vez.',
  unknown: 'No pudimos iniciar sesión. Inténtalo más tarde.',
};

/**
 * AUTH · OAuth 2.0 authorization-code flow with PKCE (A1), refresh, recover and
 * logout (R7). The refresh token is kept in secure storage only when the user
 * chooses "Recordar sesión".
 */
export function createAuthService(http: HttpClient, secure: KeyValueStore) {
  let session: Session | null = null;
  let remember = false;
  const listeners = new Set<(s: Session | null) => void>();

  const setSession = (s: Session | null) => {
    session = s;
    listeners.forEach((l) => l(s));
  };

  function toSession(t: TokenResponse): Session {
    const claims = decodeJwt(t.access_token);
    return { accessToken: t.access_token, refreshToken: t.refresh_token, claims, role: claims.role };
  }

  async function persist(s: Session | null) {
    if (s && remember) {
      await secure.setItem(REFRESH_TOKEN_KEY, s.refreshToken);
      // Snapshot lets a field responder reopen the app without signal (offline-first).
      await secure.setItem(SESSION_SNAPSHOT_KEY, JSON.stringify({ accessToken: s.accessToken, refreshToken: s.refreshToken }));
    } else {
      await secure.removeItem(REFRESH_TOKEN_KEY);
      await secure.removeItem(SESSION_SNAPSHOT_KEY);
    }
  }

  /** Returns the new session, null when the grant was rejected; throws on network errors. */
  async function exchangeRefresh(refreshToken: string): Promise<Session | null> {
    try {
      const t = await http.post<TokenResponse>(
        '/auth/token',
        { grant_type: 'refresh_token', refresh_token: refreshToken, client_id: config.oauthClientId },
        { anonymous: true },
      );
      return toSession(t);
    } catch (e) {
      if (isNetworkError(e)) throw e;
      return null;
    }
  }

  const service = {
    getSession: () => session,
    subscribe(listener: (s: Session | null) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    async login(email: string, password: string, rememberSession: boolean): Promise<Session> {
      remember = rememberSession;
      const pkce = await createPkcePair();
      try {
        const { code } = await http.post<{ code: string }>(
          '/auth/authorize',
          {
            email: email.trim().toLowerCase(),
            password,
            client_id: config.oauthClientId,
            code_challenge: pkce.challenge,
            code_challenge_method: pkce.method,
          },
          { anonymous: true },
        );
        const tokens = await http.post<TokenResponse>(
          '/auth/token',
          { grant_type: 'authorization_code', code, code_verifier: pkce.verifier, client_id: config.oauthClientId },
          { anonymous: true },
        );
        const s = toSession(tokens);
        await persist(s);
        setSession(s);
        return s;
      } catch (e) {
        if (e instanceof UnauthorizedError) throw new LoginError('invalid_credentials', LOGIN_ERROR_MESSAGES.invalid_credentials);
        if (e instanceof ApiError && e.code === 'account_locked') throw new LoginError('account_locked', LOGIN_ERROR_MESSAGES.account_locked);
        if (e instanceof ApiError && e.code === 'account_suspended') throw new LoginError('account_suspended', LOGIN_ERROR_MESSAGES.account_suspended);
        if (e instanceof Error && (e.name === 'NetworkError' || e.name === 'TimeoutError')) throw new LoginError('network', LOGIN_ERROR_MESSAGES.network);
        throw new LoginError('unknown', LOGIN_ERROR_MESSAGES.unknown);
      }
    },

    /** Restore a remembered session at launch. */
    async restore(): Promise<Session | null> {
      if (session) return session;
      const stored = await secure.getItem(REFRESH_TOKEN_KEY);
      if (!stored) return null;
      remember = true;
      try {
        const s = await exchangeRefresh(stored);
        await persist(s);
        setSession(s);
        return s;
      } catch {
        // No signal: resume the last session; API calls refresh it once there is coverage.
        const raw = await secure.getItem(SESSION_SNAPSHOT_KEY);
        if (!raw) return null;
        const snap = JSON.parse(raw) as { accessToken: string; refreshToken: string };
        const claims = decodeJwt(snap.accessToken);
        const s: Session = { ...snap, claims, role: claims.role };
        setSession(s);
        return s;
      }
    },

    async refresh(): Promise<string | null> {
      if (!session) return null;
      let s: Session | null;
      try {
        s = await exchangeRefresh(session.refreshToken);
      } catch {
        return null; // offline: keep the current session, the caller gets a network error
      }
      await persist(s);
      setSession(s);
      return s?.accessToken ?? null;
    },

    getAccessToken(): string | null {
      return session?.accessToken ?? null;
    },

    isAccessTokenExpired(): boolean {
      return session ? isExpired(session.claims) : true;
    },

    async recover(email: string): Promise<void> {
      await http.post('/auth/recover', { email: email.trim().toLowerCase() }, { anonymous: true });
    },

    /** R7 · Cerrar sesión → revoke tokens → A1. */
    async logout(): Promise<void> {
      const current = session;
      if (current) {
        try {
          await http.post('/auth/logout', { refresh_token: current.refreshToken });
        } catch {
          /* tokens are dropped locally even if revocation fails offline */
        }
      }
      await secure.removeItem(REFRESH_TOKEN_KEY);
      await secure.removeItem(SESSION_SNAPSHOT_KEY);
      setSession(null);
    },
  };

  http.setTokenProvider({ getAccessToken: service.getAccessToken, refresh: service.refresh });
  return service;
}

export type AuthService = ReturnType<typeof createAuthService>;
