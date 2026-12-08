import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { BloodGroup, NotificationItem, UserProfile, UserRole } from '../types';

export interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
  role: 'donor' | 'patient' | 'hospital';
  phone: string;
  city: string;
  bloodGroup?: BloodGroup;
  area?: string;
  streetAddress?: string;
  age?: number;
  weightKg?: number;
  hospitalName?: string;
  address?: string;
}

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  loading: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  dataVersion: number;
  bumpDataVersion: () => void;
  apiFetch: <T = any>(path: string, init?: RequestInit) => Promise<T>;
  demoLogin: (role: UserRole) => Promise<UserProfile>;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (payload: RegisterPayload) => Promise<UserProfile>;
  refreshUser: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  markNotificationRead: (id: number) => Promise<void>;
  resetDemoData: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [dataVersion, setDataVersion] = useState(0);

  const bumpDataVersion = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  const apiFetch = useCallback(
    async <T = any,>(path: string, init: RequestInit = {}, overrideToken?: string | null): Promise<T> => {
      const activeToken = overrideToken !== undefined ? overrideToken : token;
      const headers = new Headers(init.headers || {});
      if (!headers.has('Content-Type') && init.body) {
        headers.set('Content-Type', 'application/json');
      }
      if (activeToken) {
        headers.set('Authorization', `Bearer ${activeToken}`);
      }
      const res = await fetch(path, { ...init, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Request failed (${res.status})`);
      }
      return data as T;
    },
    [token],
  );

  const refreshNotifications = useCallback(
    async (overrideToken?: string | null) => {
      const activeToken = overrideToken !== undefined ? overrideToken : token;
      if (!activeToken) {
        setNotifications([]);
        setUnreadCount(0);
        return;
      }
      try {
        const res = await apiFetch<{ items: NotificationItem[]; unreadCount: number }>(
          '/api/notifications',
          {},
          activeToken,
        );
        setNotifications(res.items);
        setUnreadCount(res.unreadCount);
      } catch {
        // Ignore transient notification fetch error
      }
    },
    [apiFetch, token],
  );

  useEffect(() => {
    if (token) {
      refreshNotifications();
    } else {
      setNotifications([]);
      setUnreadCount(0);
    }
  }, [token, dataVersion, refreshNotifications]);

  const demoLogin = useCallback(
    async (role: UserRole): Promise<UserProfile> => {
      setLoading(true);
      try {
        const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/demo-login', {
          method: 'POST',
          body: JSON.stringify({ role }),
        });
        setToken(res.token);
        setUser(res.user);
        await refreshNotifications(res.token);
        return res.user;
      } finally {
        setLoading(false);
      }
    },
    [apiFetch, refreshNotifications],
  );

  const login = useCallback(
    async (email: string, password: string): Promise<UserProfile> => {
      setLoading(true);
      try {
        const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setToken(res.token);
        setUser(res.user);
        await refreshNotifications(res.token);
        return res.user;
      } finally {
        setLoading(false);
      }
    },
    [apiFetch, refreshNotifications],
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<UserProfile> => {
      setLoading(true);
      try {
        const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setToken(res.token);
        setUser(res.user);
        await refreshNotifications(res.token);
        return res.user;
      } finally {
        setLoading(false);
      }
    },
    [apiFetch, refreshNotifications],
  );

  const refreshUser = useCallback(async () => {
    if (!token) return;
    const res = await apiFetch<{ user: UserProfile }>('/api/auth/me');
    setUser(res.user);
    await refreshNotifications();
  }, [apiFetch, token, refreshNotifications]);

  const markAllNotificationsRead = useCallback(async () => {
    if (!token) return;
    await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
    await refreshNotifications();
  }, [apiFetch, token, refreshNotifications]);

  const markNotificationRead = useCallback(
    async (id: number) => {
      if (!token) return;
      await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
      await refreshNotifications();
    },
    [apiFetch, token, refreshNotifications],
  );

  const resetDemoData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ ok: boolean; user: UserProfile | null; token: string | null }>(
        '/api/reset-demo',
        { method: 'POST' },
      );
      if (res.user && res.token) {
        setToken(res.token);
        setUser(res.user);
        await refreshNotifications(res.token);
      } else if (token) {
        // Custom user was wiped during demo reset — sign out cleanly
        setToken(null);
        setUser(null);
        setNotifications([]);
        setUnreadCount(0);
      }
      bumpDataVersion();
    } finally {
      setLoading(false);
    }
  }, [apiFetch, bumpDataVersion, refreshNotifications, token]);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        notifications,
        unreadCount,
        dataVersion,
        bumpDataVersion,
        apiFetch,
        demoLogin,
        login,
        register,
        refreshUser,
        refreshNotifications,
        markAllNotificationsRead,
        markNotificationRead,
        resetDemoData,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
