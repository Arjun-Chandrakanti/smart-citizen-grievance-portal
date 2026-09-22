import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiClient } from '../api/client.ts';
import type { UserProfile, UserRole, NotificationItem } from '../types.ts';

export interface LoginResult {
  requiresOtp?: boolean;
  message?: string;
  notice?: string;
  email?: string;
  deliveredTo?: string;
  isTestingRedirect?: boolean;
  cooldownSeconds?: number;
  user?: UserProfile;
}

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string, requestedRole: UserRole, remember?: boolean) => Promise<LoginResult>;
  requestOtp: (email: string, requestedRole: UserRole) => Promise<LoginResult>;
  verifyOtp: (email: string, otp: string, requestedRole?: UserRole, remember?: boolean) => Promise<UserProfile>;
  resendOtp: (email: string) => Promise<{
    message: string;
    notice?: string;
    deliveredTo?: string;
    isTestingRedirect?: boolean;
    cooldownSeconds: number;
  }>;
  registerCitizen: (data: {
    fullName: string;
    email: string;
    mobile?: string;
    password: string;
    confirmPassword: string;
    address?: string;
  }) => Promise<UserProfile>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  notifications: NotificationItem[];
  unreadCount: number;
  fetchNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(() => apiClient.getStoredUser());
  const [token, setToken] = useState<string | null>(() => apiClient.getToken());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const fetchNotifications = useCallback(async () => {
    if (!apiClient.getToken()) return;
    try {
      const items = await apiClient.getNotifications();
      setNotifications(items);
    } catch {
      // ignore unauthenticated or background failures
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const activeToken = apiClient.getToken();
    if (!activeToken) {
      setUser(null);
      setToken(null);
      setIsLoading(false);
      return;
    }

    try {
      const { user: refreshed } = await apiClient.getMe();
      setUser(refreshed);
      setToken(activeToken);
      apiClient.setAuth(activeToken, refreshed, true);
      await fetchNotifications();
    } catch {
      // Invalid token
      apiClient.clearAuth();
      setUser(null);
      setToken(null);
    } finally {
      setIsLoading(false);
    }
  }, [fetchNotifications]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Periodic polling for notifications & multi-laptop updates when authenticated
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => {
      fetchNotifications();
    }, 10000);
    return () => clearInterval(interval);
  }, [user, fetchNotifications]);

  const login = async (email: string, password: string, requestedRole: UserRole, remember = true): Promise<LoginResult> => {
    const res = await apiClient.login(email, password, requestedRole);
    if (res.requiresOtp) {
      return {
        requiresOtp: true,
        email: res.email || email,
        deliveredTo: res.deliveredTo,
        isTestingRedirect: res.isTestingRedirect,
        message: res.message,
        notice: res.notice,
        cooldownSeconds: res.cooldownSeconds || 45
      };
    }
    if (res.token && res.user) {
      apiClient.setAuth(res.token, res.user, remember);
      setUser(res.user);
      setToken(res.token);
      await fetchNotifications();
      return { user: res.user };
    }
    return {
      requiresOtp: true,
      email,
      deliveredTo: res.deliveredTo,
      isTestingRedirect: res.isTestingRedirect,
      message: res.message,
      notice: res.notice
    };
  };

  const requestOtp = async (email: string, requestedRole: UserRole): Promise<LoginResult> => {
    const res = await apiClient.requestOtp(email, requestedRole);
    return {
      requiresOtp: true,
      email: res.email || email,
      message: res.message,
      notice: res.notice,
      cooldownSeconds: res.cooldownSeconds || 45
    };
  };

  const verifyOtp = async (email: string, otp: string, requestedRole?: UserRole, remember = true): Promise<UserProfile> => {
    const res = await apiClient.verifyOtp(email, otp, requestedRole);
    apiClient.setAuth(res.token, res.user, remember);
    setUser(res.user);
    setToken(res.token);
    await fetchNotifications();
    return res.user;
  };

  const resendOtp = async (email: string): Promise<{ message: string; cooldownSeconds: number }> => {
    return apiClient.resendOtp(email);
  };

  const registerCitizen = async (data: {
    fullName: string;
    email: string;
    mobile?: string;
    password: string;
    confirmPassword: string;
    address?: string;
  }): Promise<UserProfile> => {
    const res = await apiClient.registerCitizen(data);
    apiClient.setAuth(res.token, res.user, true);
    setUser(res.user);
    setToken(res.token);
    await fetchNotifications();
    return res.user;
  };

  const logout = () => {
    apiClient.clearAuth();
    setUser(null);
    setToken(null);
    setNotifications([]);
  };

  const markNotificationRead = async (id: string) => {
    try {
      await apiClient.markNotificationRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
    } catch (e) {
      console.error(e);
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await apiClient.markAllNotificationsRead();
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    } catch (e) {
      console.error(e);
    }
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && token),
        isLoading,
        login,
        requestOtp,
        verifyOtp,
        resendOtp,
        registerCitizen,
        logout,
        refreshUser,
        notifications,
        unreadCount,
        fetchNotifications,
        markNotificationRead,
        markAllNotificationsRead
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
