'use client';

import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { fetchMe, clearTokens, getAccessToken, type UserInfo, type TelegramLoginData, loginWithTelegram } from '@/lib/auth';

interface AuthContextType {
  user: UserInfo | null;
  isLoading: boolean;
  login: (data: TelegramLoginData) => Promise<void>;
  /** After the email or Google sign-in stored the tokens. */
  finishLogin: () => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  login: async () => {},
  finishLogin: async () => {},
  logout: () => {},
  refreshUser: async () => {},
});

// Pre-launch allow-list (Telegram ids or emails); empty lists let everyone in.
// Opened for everyone on 2026-12-10 at the owner's request.
const ALLOWED_CHAT_IDS: string[] = [];
const ALLOWED_EMAILS: string[] = [];
const CLOSED = 'Платформа тимчасово закрита для нових користувачів. Слідкуйте за оновленнями!';

function allowed(u: UserInfo): boolean {
  if (!ALLOWED_CHAT_IDS.length && !ALLOWED_EMAILS.length) return true;
  return ALLOWED_CHAT_IDS.includes(String(u.chat_id)) || (!!u.email && ALLOWED_EMAILS.includes(u.email));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      setIsLoading(false);
      return;
    }
    fetchMe()
      .then(u => {
        if (!allowed(u)) {
          clearTokens();
          setUser(null);
        } else {
          setUser(u);
        }
      })
      .catch(() => clearTokens())
      .finally(() => setIsLoading(false));
  }, []);

  const login = useCallback(async (data: TelegramLoginData) => {
    await loginWithTelegram(data);
    const full = await fetchMe();
    if (!allowed(full)) {
      clearTokens();
      throw new Error(CLOSED);
    }
    setUser(full);
  }, []);

  const finishLogin = useCallback(async () => {
    const full = await fetchMe();
    if (!allowed(full)) {
      clearTokens();
      throw new Error(CLOSED);
    }
    setUser(full);
  }, []);

  // Re-read the profile after the user edits it, so the header shows the new name.
  const refreshUser = useCallback(async () => {
    try { setUser(await fetchMe()); } catch { /* keep the current user */ }
  }, []);

  const logout = useCallback(() => {
    clearTokens();
    setUser(null);
    window.location.href = `${process.env.NEXT_PUBLIC_BASE_PATH || ''}/login`;
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, finishLogin, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
