'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type AuthRole = 'user' | 'admin';

export interface AuthUser {
  user_id: number;
  username: string;
  email: string;
  role: AuthRole;
}

export type BackendMode = 'api' | 'offline';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  backendMode: BackendMode;
  login: (identifier: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const DEMO_SESSION_KEY = 'nusantara_demo_session_v1';

export const DEMO_ACCOUNTS: Record<
  AuthRole,
  { username: string; email: string; password: string; label: string; description: string }
> = {
  user: {
    username: 'pengirim',
    email: 'pengirim@logistics.local',
    password: 'Pengirim123!',
    label: 'Demo Pengirim',
    description: 'Pencarian rute, tarif door-to-door, Compare Side-by-Side, 3D Visualizer, Simpan & Riwayat.',
  },
  admin: {
    username: 'admin',
    email: 'admin@logistics.local',
    password: 'AdminLogistics123!',
    label: 'Admin',
    description: 'Semua fitur pengirim + akses eksklusif Admin Database Schema Viewer (read-only).',
  },
};

const AuthContext = createContext<AuthContextValue | null>(null);

function readOfflineSession(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUser;
    if (!parsed || !parsed.username || (parsed.role !== 'user' && parsed.role !== 'admin')) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeOfflineSession(user: AuthUser | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!user) {
      window.localStorage.removeItem(DEMO_SESSION_KEY);
    } else {
      window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(user));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function matchOfflineCredentials(identifier: string, password: string): AuthUser | null {
  const idLower = identifier.trim().toLowerCase();
  if (
    (idLower === DEMO_ACCOUNTS.admin.username || idLower === DEMO_ACCOUNTS.admin.email) &&
    password === DEMO_ACCOUNTS.admin.password
  ) {
    return {
      user_id: 1,
      username: DEMO_ACCOUNTS.admin.username,
      email: DEMO_ACCOUNTS.admin.email,
      role: 'admin',
    };
  }
  if (
    (idLower === DEMO_ACCOUNTS.user.username || idLower === DEMO_ACCOUNTS.user.email) &&
    password === DEMO_ACCOUNTS.user.password
  ) {
    return {
      user_id: 2,
      username: DEMO_ACCOUNTS.user.username,
      email: DEMO_ACCOUNTS.user.email,
      role: 'user',
    };
  }
  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [backendMode, setBackendMode] = useState<BackendMode>('offline');

  useEffect(() => {
    let active = true;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1400);

    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/auth/me`, {
          credentials: 'include',
          signal: ctrl.signal,
        });
        clearTimeout(timer);
        if (!active) return;

        if (res.ok) {
          const json = (await res.json()) as { user: AuthUser };
          setBackendMode('api');
          setUser(json.user);
          writeOfflineSession(null);
          setLoading(false);
          return;
        }

        if (res.status === 401) {
          setBackendMode('api');
          setUser(null);
          writeOfflineSession(null);
          setLoading(false);
          return;
        }
      } catch {
        clearTimeout(timer);
      }

      if (!active) return;
      setBackendMode('offline');
      setUser(readOfflineSession());
      setLoading(false);
    })();

    return () => {
      active = false;
      clearTimeout(timer);
      ctrl.abort();
    };
  }, []);

  const login = useCallback(async (identifier: string, password: string) => {
    const trimmedId = identifier.trim();
    if (!trimmedId || !password) {
      return { ok: false, error: 'Username/email dan kata sandi wajib diisi.' };
    }

    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2200);
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ identifier: trimmedId, password }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);

      if (res.ok) {
        const json = (await res.json()) as { user: AuthUser };
        setBackendMode('api');
        setUser(json.user);
        writeOfflineSession(null);
        return { ok: true };
      }

      const errJson = (await res.json().catch(() => null)) as {
        error?: { message?: string };
        message?: string;
      } | null;
      setBackendMode('api');
      return {
        ok: false,
        error:
          errJson?.error?.message ??
          errJson?.message ??
          'Username/email atau kata sandi tidak sesuai.',
      };
    } catch {
      // Backend offline -> fallback ke demo session lokal
      setBackendMode('offline');
      const matched = matchOfflineCredentials(trimmedId, password);
      if (matched) {
        writeOfflineSession(matched);
        setUser(matched);
        return { ok: true };
      }
      return {
        ok: false,
        error: 'Kredensial tidak cocok untuk akun demo lokal (backend offline).',
      };
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // Ignore network errors when backend is offline
    }
    writeOfflineSession(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, backendMode, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
