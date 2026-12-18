import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, setUnauthorizedHandler } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true); // restoring the session on page load
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    authApi
      .me()
      .then((res) => setUser(res.data))
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  // Any API call that comes back 401 logs the user out of the UI.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser((current) => {
        if (current) setSessionExpired(true);
        return null;
      });
    });
  }, []);

  const login = useCallback(async (credentials) => {
    const res = await authApi.login(credentials);
    setSessionExpired(false);
    setUser(res.data);
  }, []);

  const register = useCallback(async (details) => {
    const res = await authApi.register(details);
    setSessionExpired(false);
    setUser(res.data);
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout().catch(() => {});
    setUser(null);
  }, []);

  const updateUser = useCallback(async (patch) => {
    const res = await authApi.updateMe(patch);
    setUser(res.data);
  }, []);

  const value = useMemo(
    () => ({ user, checking, sessionExpired, login, register, logout, updateUser }),
    [user, checking, sessionExpired, login, register, logout, updateUser]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
