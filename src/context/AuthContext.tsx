import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';

export interface UserBundle {
  id: number;
  uid: string;
  email: string;
  phone?: string | null;
  fullName: string;
  role: 'donor' | 'patient' | 'hospital' | 'blood_bank' | 'admin';
  emailVerified: boolean;
  phoneVerified: boolean;
  preferredLanguage: string;
  notificationPrefs: {
    inApp: boolean;
    email: boolean;
    sms: boolean;
    whatsapp: boolean;
    emergencyAlerts: boolean;
  };
  donorProfile?: any;
  hospitalProfile?: any;
  bloodBankProfile?: any;
}

interface AuthContextValue {
  user: UserBundle | null;
  token: string | null;
  loading: boolean;
  setSession: (token: string, user: UserBundle) => void;
  refreshProfile: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  apiFetch: <T = any>(url: string, options?: RequestInit) => Promise<T>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserBundle | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const apiFetch = useCallback(
    async <T = any>(url: string, options: RequestInit = {}): Promise<T> => {
      const headers = new Headers(options.headers || {});
      if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }

      const res = await fetch(url, { ...options, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data as T;
    },
    [token]
  );

  const refreshProfile = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      }
    } catch {
      // ignore transient refresh failure
    }
  }, [token]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && !token) {
        try {
          const idToken = await fbUser.getIdToken();
          const res = await fetch('/api/auth/me', {
            headers: { Authorization: `Bearer ${idToken}` },
          });
          if (res.ok) {
            const data = await res.json();
            setToken(idToken);
            setUser(data.user);
          }
        } catch {
          // ignore
        }
      }
      setLoading(false);
    });
    return () => unsub();
  }, [token]);

  const setSession = useCallback((newToken: string, newUser: UserBundle) => {
    setToken(newToken);
    setUser(newUser);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleAuthProvider);
    const idToken = await cred.user.getIdToken();
    const res = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Google authentication failed.');
    }
    setToken(idToken);
    setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    setToken(null);
    setUser(null);
    try {
      await signOut(auth);
    } catch {
      // ignore if signed in via local JWT
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, token, loading, setSession, refreshProfile, signInWithGoogle, logout, apiFetch }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
