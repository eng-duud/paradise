import React, { createContext, useContext } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDTO, TelegramPairingCipherDTO } from '@paradise/shared';
import { apiFetch } from '../lib/api';

interface AuthMePayload {
  user: AuthUserDTO | null;
  telegramEnabled: boolean;
  telegramBotUsername: string;
}

interface RegisterResult {
  user: AuthUserDTO;
  telegramPairing?: TelegramPairingCipherDTO;
  telegramEnabled?: boolean;
  telegramBotUsername?: string;
}

export type LoginResult =
  | { status: 'authenticated'; user: AuthUserDTO; twoFactorWarning?: string }
  | {
      status: 'requires_2fa';
      challengeId: string;
      expiresInSeconds: number;
      resendAfterSeconds: number;
    };

interface LoginApiResponse {
  requires2fa?: boolean;
  challengeId?: string;
  expiresInSeconds?: number;
  resendAfterSeconds?: number;
  user?: AuthUserDTO;
  twoFactorWarning?: string;
  telegramEnabled?: boolean;
  telegramBotUsername?: string;
}

interface AuthContextValue {
  user: AuthUserDTO | null;
  telegramEnabled: boolean;
  telegramBotUsername: string;
  isLoading: boolean;
  isAdmin: boolean;
  isActiveUser: boolean;
  isPendingApproval: boolean;
  login: (phone: string, password: string) => Promise<LoginResult>;
  verifyLogin2fa: (challengeId: string, code: string) => Promise<AuthUserDTO>;
  resendLogin2fa: (
    challengeId: string
  ) => Promise<{ expiresInSeconds: number; resendAfterSeconds: number }>;
  register: (name: string, phone: string, password: string) => Promise<RegisterResult>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUserDTO | null>;
  setUser: (user: AuthUserDTO | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<AuthMePayload>({
    queryKey: ['auth-me'],
    queryFn: async () => {
      try {
        return await apiFetch<AuthMePayload>('/api/auth/me');
      } catch {
        return { user: null, telegramEnabled: false, telegramBotUsername: '' };
      }
    },
    staleTime: 30_000,
    retry: false,
  });

  const user = data?.user ?? null;
  const telegramEnabled = data?.telegramEnabled ?? false;
  const telegramBotUsername = data?.telegramBotUsername ?? '';

  const setUser = (nextUser: AuthUserDTO | null) => {
    queryClient.setQueryData<AuthMePayload>(['auth-me'], (prev) => ({
      user: nextUser,
      telegramEnabled: prev?.telegramEnabled ?? false,
      telegramBotUsername: prev?.telegramBotUsername ?? '',
    }));
  };

  const refreshUser = async (): Promise<AuthUserDTO | null> => {
    const res = await apiFetch<AuthMePayload>('/api/auth/me');
    queryClient.setQueryData<AuthMePayload>(['auth-me'], res);
    return res.user;
  };

  const clearPrivateQueries = () => {
    queryClient.removeQueries({
      predicate: (query) => {
        const key = String(query.queryKey[0] ?? '');
        return (
          key.startsWith('admin-') ||
          key === 'account-orders' ||
          key === 'order-invoice' ||
          key.startsWith('activation-')
        );
      },
    });
  };

  const login = async (phone: string, password: string): Promise<LoginResult> => {
    const res = await apiFetch<LoginApiResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone, password }),
    });
    if (res.requires2fa && res.challengeId) {
      return {
        status: 'requires_2fa',
        challengeId: res.challengeId,
        expiresInSeconds: res.expiresInSeconds ?? 300,
        resendAfterSeconds: res.resendAfterSeconds ?? 60,
      };
    }
    if (!res.user) {
      throw new Error('استجابة تسجيل الدخول غير صالحة');
    }
    clearPrivateQueries();
    queryClient.setQueryData<AuthMePayload>(['auth-me'], {
      user: res.user,
      telegramEnabled: res.telegramEnabled ?? telegramEnabled,
      telegramBotUsername: res.telegramBotUsername ?? telegramBotUsername,
    });
    return {
      status: 'authenticated',
      user: res.user,
      twoFactorWarning: res.twoFactorWarning,
    };
  };

  const verifyLogin2fa = async (challengeId: string, code: string): Promise<AuthUserDTO> => {
    const res = await apiFetch<AuthMePayload & { user: AuthUserDTO }>('/api/auth/login/verify-2fa', {
      method: 'POST',
      body: JSON.stringify({ challengeId, code }),
    });
    clearPrivateQueries();
    queryClient.setQueryData<AuthMePayload>(['auth-me'], {
      user: res.user,
      telegramEnabled: res.telegramEnabled ?? telegramEnabled,
      telegramBotUsername: res.telegramBotUsername ?? telegramBotUsername,
    });
    return res.user;
  };

  const resendLogin2fa = async (challengeId: string) => {
    return apiFetch<{ ok: true; expiresInSeconds: number; resendAfterSeconds: number }>(
      '/api/auth/login/resend-2fa',
      {
        method: 'POST',
        body: JSON.stringify({ challengeId }),
      }
    );
  };

  const register = async (name: string, phone: string, password: string): Promise<RegisterResult> => {
    const res = await apiFetch<RegisterResult>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, phone, password }),
    });
    clearPrivateQueries();
    queryClient.setQueryData<AuthMePayload>(['auth-me'], {
      user: res.user,
      telegramEnabled: res.telegramEnabled ?? telegramEnabled,
      telegramBotUsername: res.telegramBotUsername ?? telegramBotUsername,
    });
    return res;
  };

  const logout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    queryClient.setQueryData<AuthMePayload>(['auth-me'], {
      user: null,
      telegramEnabled,
      telegramBotUsername,
    });
    clearPrivateQueries();
  };

  const isAdmin = user?.role === 'ADMIN';
  const isActiveUser = Boolean(user && (user.role === 'ADMIN' || user.status === 'ACTIVE'));
  const isPendingApproval = Boolean(
    user && user.role === 'CUSTOMER' && user.status === 'PENDING_APPROVAL'
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        telegramEnabled,
        telegramBotUsername,
        isLoading,
        isAdmin,
        isActiveUser,
        isPendingApproval,
        login,
        verifyLogin2fa,
        resendLogin2fa,
        register,
        logout,
        refreshUser,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
