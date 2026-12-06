import React, { createContext, useContext, useState, useEffect } from 'react';
import { App } from 'antd';
import {
  API_BASE,
  apiFetch,
  clearTokens,
  COOKIE_TRANSPORT,
  getAccessToken,
  logoutSession,
  mayHaveSession,
  refreshSession,
  saveAccessToken,
  setSessionExpiredHandler,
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
    // Without an access token the HttpOnly cookie may still hold a valid
    // session, so try a refresh before showing the login.
    const verifySession = async () => {
      try {
        if (!getAccessToken() && mayHaveSession()) await refreshSession();
        if (getAccessToken()) {
          // verify-token only confirms the user; renewing is /auth/refresh.
          const response = await apiFetch(`${API_BASE}/auth/verify-token`, { method: 'POST' });
          if (response.ok) {
            const data = await response.json();
            setUser(data.user);
            setToken(getAccessToken());
          } else {
            clearTokens();
            clearSession();
          }
        }
      } catch (error) {
        console.error('Error verifying token:', error);
      }
      setIsLoading(false);
    };

    verifySession();
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...COOKIE_TRANSPORT },
        body: JSON.stringify({ email, password })
      });

      if (response.ok) {
        const data: { token: string; user: User } = await response.json();
        saveAccessToken(data.token);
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
    // A saved sales cart must not be left for whoever signs in next.
    try {
      Object.keys(sessionStorage)
        .filter((key) => key.startsWith('curvystyle.cart.'))
        .forEach((key) => sessionStorage.removeItem(key));
    } catch {
      // Storage unavailable: nothing was saved.
    }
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
