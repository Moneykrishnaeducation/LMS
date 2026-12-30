import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, RoleType, TwoFactorChallengeResponse } from '../types';
import { api } from '../services/api';
import {
  AUTH_SESSION_EXPIRED_EVENT,
  clearAuthCookies,
  setStoredUser,
} from '../utils/cookies';

interface AuthContextType {
  user: User | null;
  role: RoleType;
  isSuperuser: boolean;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isAuthInitialized: boolean;
  login: (email: string, password?: string) => Promise<User | TwoFactorChallengeResponse>;
  completeTwoFactorLogin: (challengeToken: string, code: string) => Promise<User>;
  register: (data: { email: string; username: string; first_name: string; last_name: string; password?: string; role?: string }) => Promise<void>;
  logout: () => void;
  updateUser: (data: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode; skipInitialAuthCheck?: boolean }> = ({ children, skipInitialAuthCheck = false }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [role, setRole] = useState<RoleType>('student');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isAuthInitialized, setIsAuthInitialized] = useState(false);

  useEffect(() => {
    const handleExpiredSession = () => {
      void api.logout().catch(() => undefined).finally(() => {
        clearAuthCookies();
        setUser(null);
        setToken(null);
        setRole('student');
        setIsLoading(false);
      });
    };
    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, handleExpiredSession);
    return () => window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, handleExpiredSession);
  }, []);

  useEffect(() => {
    // The public landing page is static and must not initialize an API session.
    if (skipInitialAuthCheck) {
      setIsLoading(false);
      return;
    }

    let active = true;
    let checking = false;

    const checkSession = async (showLoading = false) => {
      if (!active || checking) return;
      checking = true;
      if (showLoading) setIsLoading(true);
      try {
        const fetchedUser = await api.getCurrentUser();
        if (!active) return;
        if (fetchedUser) {
          setStoredUser(fetchedUser);
          setUser(fetchedUser);
          setToken('cookie-session');
          setRole(fetchedUser.role || 'student');
        } else {
          setUser(null);
          setToken(null);
          setRole('student');
        }
        setIsAuthInitialized(true);
      } catch {
        // A network interruption or server error is not proof that the user
        // has logged out. Keep the current auth state and retry on tab focus
        // or when the browser comes back online.
        if (active && !isAuthInitialized) setIsAuthInitialized(false);
      } finally {
        checking = false;
        if (active) setIsLoading(false);
      }
    };

    void checkSession(true);
    const retrySessionCheck = () => {
      if (document.visibilityState === 'visible') void checkSession(false);
    };
    window.addEventListener('focus', retrySessionCheck);
    window.addEventListener('online', retrySessionCheck);
    document.addEventListener('visibilitychange', retrySessionCheck);

    return () => {
      active = false;
      window.removeEventListener('focus', retrySessionCheck);
      window.removeEventListener('online', retrySessionCheck);
      document.removeEventListener('visibilitychange', retrySessionCheck);
    };
  }, [skipInitialAuthCheck]);

  const applyAuthenticatedSession = (res: { user: User }): User => {
    setUser(res.user);
    setToken('cookie-session');
    setRole(res.user.role);
    setStoredUser(res.user);
    return res.user;
  };

  const isTwoFactorChallenge = (
    res: { user: User } | TwoFactorChallengeResponse
  ): res is TwoFactorChallengeResponse => {
    return 'requires_2fa' in res && res.requires_2fa === true;
  };

  const login = async (email: string, password?: string): Promise<User | TwoFactorChallengeResponse> => {
    setIsLoading(true);
    try {
      const res = await api.login(email, password);
      if (isTwoFactorChallenge(res)) {
        return res;
      }
      return applyAuthenticatedSession(res);
    } finally {
      setIsLoading(false);
    }
  };

  const completeTwoFactorLogin = async (challengeToken: string, code: string): Promise<User> => {
    setIsLoading(true);
    try {
      const res = await api.verifyTwoFactorLogin(challengeToken, code);
      return applyAuthenticatedSession(res);
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (data: { email: string; username: string; first_name: string; last_name: string; password?: string; role?: string }) => {
    setIsLoading(true);
    try {
      await api.register(data);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    void api.logout().catch(() => undefined).finally(clearAuthCookies);
    setUser(null);
    setToken(null);
    setRole('student');
  };

  const updateUser = (data: Partial<User>) => {
    setUser((prev) => {
      const updated = prev ? { ...prev, ...data } : ({ ...data } as User);
      setStoredUser(updated);
      return updated;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        isSuperuser: Boolean(user?.is_superuser),
        token,
        isAuthenticated: !!user,
        isLoading,
        isAuthInitialized,
        login,
        completeTwoFactorLogin,
        register,
        logout,
        updateUser,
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
