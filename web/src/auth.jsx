import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, session } from './api.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!session.get());

  const loadMe = useCallback(async () => {
    try { setUser(await api.me()); } catch { setUser(null); } finally { setLoading(false); }
  }, []);

  useEffect(() => { if (session.get()) loadMe(); }, [loadMe]);

  const acceptLogin = async (data) => {
    session.set({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    await loadMe();
  };
  const logout = async () => {
    const s = session.get();
    session.clear(); setUser(null);
    if (s?.refreshToken) api.logout(s.refreshToken).catch(() => {});
  };

  return <Ctx.Provider value={{ user, loading, acceptLogin, logout, reload: loadMe }}>{children}</Ctx.Provider>;
}
