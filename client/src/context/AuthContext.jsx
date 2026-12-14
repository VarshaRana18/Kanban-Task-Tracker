import { useCallback, useEffect, useState } from 'react';
import axiosClient, { registerAuthHandlers, setAccessToken } from '../api/axiosClient';
import { AuthContext } from './useAuth';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    registerAuthHandlers({
      onTokenRefreshed: (data) => {
        if (data?.user) {
          setUser(data.user);
        }
      },
      onAuthFailure: clearSession,
    });
  }, [clearSession]);

  useEffect(() => {
    let isMounted = true;

    const restoreSession = async () => {
      try {
        const res = await axiosClient.post('/api/auth/refresh');
        if (isMounted && res.data?.accessToken) {
          setAccessToken(res.data.accessToken);
          setUser(res.data.user || null);
        }
      } catch {
        if (isMounted) {
          clearSession();
        }
      } finally {
        if (isMounted) {
          setIsInitializing(false);
        }
      }
    };

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, [clearSession]);

  const login = async (credentials) => {
    const res = await axiosClient.post('/api/auth/login', credentials);
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await axiosClient.post('/api/auth/register', payload);
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async () => {
    try {
      await axiosClient.post('/api/auth/logout');
    } finally {
      clearSession();
    }
  };

  return (
    <AuthContext.Provider value={{ user, isInitializing, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
