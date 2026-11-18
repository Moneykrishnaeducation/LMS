import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, RoleType } from '../types';
import { api } from '../services/api';

interface AuthContextType {
  user: User | null;
  role: RoleType;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password?: string) => Promise<User>;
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
    const savedToken = localStorage.getItem('zenler_access_token');
    const savedUser = localStorage.getItem('zenler_user');
    const savedRole = localStorage.getItem('zenler_role') as RoleType;

    if (savedToken && savedUser) {
      try {
        const parsed = JSON.parse(savedUser);
        setUser(parsed);
        setToken(savedToken);
        setRole(savedRole || parsed.role || 'student');
      } catch {
        setUser(null);
        setToken(null);
        setRole('student');
      }
    } else {
      setUser(null);
      setToken(null);
      setRole('student');
    }
    setIsLoading(false);
  }, []);

  const login = async (email: string, password?: string): Promise<User> => {
    setIsLoading(true);
    try {
      const res = await api.login(email, password);
      setUser(res.user);
      setToken(res.access);
      setRole(res.user.role);
      localStorage.setItem('zenler_access_token', res.access);
      localStorage.setItem('zenler_user', JSON.stringify(res.user));
      localStorage.setItem('zenler_role', res.user.role);
      return res.user;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (data: { email: string; username: string; first_name: string; last_name: string; password?: string; role?: string }) => {
    setIsLoading(true);
    try {
      const newUser = await api.register(data);
      const savedToken = localStorage.getItem('zenler_access_token');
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
    localStorage.removeItem('zenler_access_token');
    localStorage.removeItem('zenler_refresh_token');
    localStorage.removeItem('zenler_user');
    localStorage.removeItem('zenler_role');
  };

  const switchRole = (newRole: RoleType) => {
    setRole(newRole);
    localStorage.setItem('zenler_role', newRole);
    if (user) {
      const updated = { ...user, role: newRole };
      setUser(updated);
      localStorage.setItem('zenler_user', JSON.stringify(updated));
    }
  };

  const updateUser = (data: Partial<User>) => {
    setUser((prev) => {
      const updated = prev ? { ...prev, ...data } : ({ ...data } as User);
      localStorage.setItem('zenler_user', JSON.stringify(updated));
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
