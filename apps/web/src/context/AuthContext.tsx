import React, { createContext, useContext, useState, useEffect } from 'react';
import { App } from 'antd';
import {
  API_BASE,
  apiFetch,
  clearTokens,
  getAccessToken,
  logoutSession,
  saveTokens,
  setSessionExpiredHandler,
  TOKEN_KEY,
  type SessionTokens,
} from '../lib/auth';

interface User {
  id: number;
  email: string;
  fullName: string;
  role: 'admin' | 'seller';
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { message } = App.useApp();
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(getAccessToken());
  const [isLoading, setIsLoading] = useState(true);

  const clearSession = () => {
    setUser(null);
    setToken(null);
  };

  useEffect(() => {
    setSessionExpiredHandler(clearSession);
    const verifySession = async () => {
      if (getAccessToken()) {
        try {
          const response = await apiFetch(`${API_BASE}/auth/verify-token`, { method: 'POST' });
          if (response.ok) {
            const data = await response.json();
            setUser(data.user);
            setToken(data.token);
            localStorage.setItem(TOKEN_KEY, data.token);
          } else {
            clearTokens();
            clearSession();
          }
        } catch (error) {
          console.error('Error verifying token:', error);
        }
      }
      setIsLoading(false);
    };

    verifySession();
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      if (response.ok) {
        const data: SessionTokens & { user: User } = await response.json();
        saveTokens(data);
        setUser(data.user);
        setToken(data.token);
        message.success('Bienvenido a CurvyStyle');
        return true;
      } else {
        const errorData = await response.json();
        message.error(errorData.message || 'Error al iniciar sesión');
        return false;
      }
    } catch (error) {
      message.error('Error de conexión con el servidor');
      return false;
    }
  };

  const logout = () => {
    clearSession();
    void logoutSession();
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      isAuthenticated: !!user,
      isLoading,
      login,
      logout
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
