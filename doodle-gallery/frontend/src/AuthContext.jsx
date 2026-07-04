import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { fetchMe, getToken, login as loginApi, register as registerApi, setToken } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    (async () => {
      if (!getToken()) {
        setChecking(false);
        return;
      }
      try {
        const { user } = await fetchMe();
        setUser(user);
      } catch (err) {
        setToken(null); // stale/expired token
      } finally {
        setChecking(false);
      }
    })();
  }, []);

  const login = useCallback(async (username, password) => {
    const { token, user } = await loginApi(username, password);
    setToken(token);
    setUser(user);
  }, []);

  const register = useCallback(async (username, password) => {
    const { token, user } = await registerApi(username, password);
    setToken(token);
    setUser(user);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, checking, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside an AuthProvider');
  return ctx;
}
