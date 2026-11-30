import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, RoleType, TwoFactorChallengeResponse } from '../types';
import { api } from '../services/api';
import {
  AUTH_COOKIE_KEYS,
  clearAuthCookies,
  clearLegacyLocalStorage,
  getCookie,
  getStoredUser,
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
  switchRole: (newRole: RoleType) => void;
  updateUser: (data: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [role, setRole] = useState<RoleType>('student');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    clearLegacyLocalStorage();
    const savedToken = getCookie(AUTH_COOKIE_KEYS.ACCESS_TOKEN);
    const savedUser = getStoredUser<User>();
    const savedRole = getCookie(AUTH_COOKIE_KEYS.ROLE) as RoleType | null;

    if (savedToken && savedUser) {
      setUser(savedUser);
      setToken(savedToken);
      setRole(savedRole || savedUser.role || 'student');
      setIsLoading(false);
      return;
    }

    if (savedToken && !savedUser) {
      api
        .getCurrentUser()
        .then((fetchedUser) => {
          if (fetchedUser) {
            setStoredUser(fetchedUser);
            setCookie(AUTH_COOKIE_KEYS.ROLE, fetchedUser.role);
            setUser(fetchedUser);
            setToken(savedToken);
            setRole(savedRole || fetchedUser.role || 'student');
          } else {
            clearAuthCookies();
            setUser(null);
            setToken(null);
            setRole('student');
          }
        })
        .catch(() => {
          setUser(null);
          setToken(null);
          setRole('student');
        })
        .finally(() => {
          setIsLoading(false);
        });
      return;
    }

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
    setStoredUser(res.user);
    setCookie(AUTH_COOKIE_KEYS.ROLE, res.user.role);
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
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    setRole('student');
    clearAuthCookies();
  };

  const switchRole = (newRole: RoleType) => {
    setRole(newRole);
    setCookie(AUTH_COOKIE_KEYS.ROLE, newRole);
    if (user) {
      const updated = { ...user, role: newRole };
      setUser(updated);
      setStoredUser(updated);
    }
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
        switchRole,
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
