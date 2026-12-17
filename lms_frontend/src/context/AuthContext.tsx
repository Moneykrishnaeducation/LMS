import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, RoleType, TwoFactorChallengeResponse } from '../types';
import { api } from '../services/api';
import {
  AUTH_COOKIE_KEYS,
  AUTH_SESSION_EXPIRED_EVENT,
  clearAuthCookies,
  clearLegacyLocalStorage,
  getCookie,
  removeCookie,
  setCookie,
  setStoredUser,
} from '../utils/cookies';

interface AuthContextType {
  user: User | null;
  role: RoleType;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password?: string) => Promise<User | TwoFactorChallengeResponse>;
  completeTwoFactorLogin: (challengeToken: string, code: string) => Promise<User>;
  register: (data: { email: string; username: string; first_name: string; last_name: string; password?: string; role?: string }) => Promise<void>;
  logout: () => void;
  updateUser: (data: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [role, setRole] = useState<RoleType>('student');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const handleExpiredSession = () => {
      clearAuthCookies();
      setUser(null);
      setToken(null);
      setRole('student');
      setIsLoading(false);
    };

    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, handleExpiredSession);
    return () => window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, handleExpiredSession);
  }, []);

  useEffect(() => {
    clearLegacyLocalStorage();
    removeCookie(AUTH_COOKIE_KEYS.ROLE);
    const savedToken = getCookie(AUTH_COOKIE_KEYS.ACCESS_TOKEN);

    if (savedToken) {
      api
        .getCurrentUser()
        .then((fetchedUser) => {
          if (fetchedUser) {
            setStoredUser(fetchedUser);
            setCookie(AUTH_COOKIE_KEYS.ROLE, fetchedUser.role || 'student');
            setUser(fetchedUser);
            setToken(savedToken);
            setRole(fetchedUser.role || 'student');
          } else {
            clearAuthCookies();
            setUser(null);
            setToken(null);
            setRole('student');
          }
        })
        .catch(() => {
          clearAuthCookies();
          setUser(null);
          setToken(null);
          setRole('student');
        })
        .finally(() => {
          setIsLoading(false);
        });
      return;
    }

    clearAuthCookies();
    setUser(null);
    setToken(null);
    setRole('student');
    setIsLoading(false);
  }, []);

  const applyAuthenticatedSession = (res: { access: string; user: User }): User => {
    setUser(res.user);
    setToken(res.access);
    setRole(res.user.role);
    setCookie(AUTH_COOKIE_KEYS.ACCESS_TOKEN, res.access);
    setCookie(AUTH_COOKIE_KEYS.ROLE, res.user.role);
    setStoredUser(res.user);
    return res.user;
  };

  const isTwoFactorChallenge = (
    res: { access: string; refresh?: string; user: User } | TwoFactorChallengeResponse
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
      const newUser = await api.register(data);
      const savedToken = getCookie(AUTH_COOKIE_KEYS.ACCESS_TOKEN);
      setUser(newUser);
      setToken(savedToken);
      setRole(newUser.role);
      setCookie(AUTH_COOKIE_KEYS.ROLE, newUser.role);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    const accessToken = getCookie(AUTH_COOKIE_KEYS.ACCESS_TOKEN);
    const refreshToken = getCookie(AUTH_COOKIE_KEYS.REFRESH_TOKEN);
    if (accessToken && refreshToken) {
      void api.logout(accessToken, refreshToken).catch(() => {
        // Local sign-out still completes if the server cannot be reached.
      }).finally(clearAuthCookies);
    } else {
      clearAuthCookies();
    }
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
        token,
        isAuthenticated: !!token && !!user,
        isLoading,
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
