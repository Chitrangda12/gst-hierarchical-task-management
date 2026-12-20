import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, company: null, loading: true });
  const set = (d) => setState({ user: d?.user || null, company: d?.company || null, loading: false });

  useEffect(() => { api('/auth/me').then(set).catch(() => set(null)); }, []);
  const login = useCallback(async (email, password) => set(await api('/auth/login', { method: 'POST', body: { email, password } })), []);
  const logout = useCallback(async () => { try { await api('/auth/logout', { method: 'POST' }); } finally { set(null); } }, []);
  const adopt = useCallback((d) => set(d), []); // used after company registration / invite acceptance
  const refreshCompany = useCallback(async () => set(await api('/auth/me')), []);

  return <Ctx.Provider value={{ ...state, login, logout, adopt, refreshCompany }}>{children}</Ctx.Provider>;
}
