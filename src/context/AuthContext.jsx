import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, isEmail, load, save } from '../utils';
import { pingApi, isApiOnline, apiGet, apiPost, setTokens, getTokens, clearTokens } from '../api';

// Core auth: uses the real backend when reachable, falls back to client-side demo
// mode only when the backend is truly unavailable. Identical external interface.
const Ctx = createContext(null);
export const ROLE_HOME = { patient: '/patients', doctor: '/providers', admin: '/admin' };
const DEMO_NAMES = { patient: 'Alex Morgan', doctor: 'Dr. Maya Chen', admin: 'Sam Rivera' };

const persist = (u) => { save('medilink-user', u); return u; };
const validate = (email, password, min = 6) => {
  if (!isEmail(email)) throw new Error('Enter a valid email address.');
  if (password.length < min) throw new Error(`Password must be at least ${min} characters.`);
};
const inferRole = (email) => {
  if (/admin|staff/.test(email)) return 'admin';
  if (/(dr\.|md|do|np)\b|@clinic|@med/.test(email)) return 'doctor';
  return 'patient';
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => load('medilink-user', null));

  // Boot: probe backend; if we hold tokens, restore the server-side session.
  useEffect(() => {
    (async () => {
      await pingApi();
      if (isApiOnline() && getTokens()) {
        const me = await apiGet('/auth/me');
        if (me?.user) setUser(persist(me.user));
      }
    })();
  }, []);

  // Real backend path: returns parsed response or null (caller falls back to demo).
  const tryServer = async (path, body) => {
    if (isApiOnline() === false) return null;
    const res = await apiPost(path, body);
    if (!res) return null; // network failure → fallback
    if (res.error) throw new Error(res.error); // real validation/auth error → surface it
    setTokens(res);
    return persist(res.user);
  };

const login = useCallback(async (email, password, role) => {
    validate(email, password);
    try {
      const u = await tryServer('/auth/login', { email, password });
      if (u) { setUser(u); return u; }
    } catch (e) {
      if (isApiOnline() !== false) throw e;
    }
    // Fallback to demo when backend is unreachable — no enumeration.
    const fallbackUser = persist({ name: email.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()), email: email.trim(), role: role || inferRole(email) });
    setUser(fallbackUser);
    return fallbackUser;
  }, []);

  const loginAs = useCallback((role) => {
    const u = persist({ name: DEMO_NAMES[role], email: `${role}@medilink.demo`, role });
    setUser(u);
    return u;
  }, []);

  const register = useCallback(async (name, email, password, role) => {
    if (!name.trim()) throw new Error('Enter your full name.');
    validate(email, password, 8);
    try {
      const u = await tryServer('/auth/register', { name, email, password, role });
      if (u) { setUser(u); return u; }
    } catch (e) {
      if (isApiOnline() !== false) throw e;
    }
    await api(null, 800);
    const fallbackUser = persist({ name: name.trim(), email: email.trim(), role });
    setUser(fallbackUser);
    return fallbackUser;
  }, []);

  // SMS OTP pass — full backend round-trip (no demo fallback: needs the SMS service).
  const requestSmsOtp = useCallback(async (phone) => {
    const res = await apiPost('/auth/otp/request', { phone });
    if (!res) throw new Error('SMS sign-in needs the backend running (npm run server).');
    if (res.error) throw new Error(res.error);
    return res; // { sent, devCode? } — devCode present in mock mode
  }, []);

  const verifySmsOtp = useCallback(async (phone, code) => {
    const res = await apiPost('/auth/otp/verify', { phone, code });
    if (!res) throw new Error('Backend unreachable.');
    if (res.error) throw new Error(res.error);
    setTokens(res);
    const u = persist(res.user);
    setUser(u);
    return u;
  }, []);

  const requestReset = useCallback(async (email) => {
    if (!isEmail(email)) throw new Error('Enter a valid email address.');
    // Try backend if online, otherwise mock success (no enumeration)
    if (isApiOnline() !== false) {
      try {
        const res = await apiPost('/auth/request-reset', { email });
        if (res && res.error) throw new Error(res.error);
      } catch { /* swallow — still show success to avoid enumeration */ }
    }
    await api(null, 900);
    return true;
  }, []);

  const loginWithGoogle = useCallback(async (email, name) => {
    try {
      const u = await tryServer('/auth/google', { email, name });
      if (u) { setUser(u); return u; }
    } catch (e) {
      if (isApiOnline() !== false) throw e;
    }
    // Fallback demo google identity
    await api(null, 600);
    const fallbackUser = persist({ name: name || email.split('@')[0], email: email.trim(), role: 'patient' });
    setUser(fallbackUser);
    return fallbackUser;
  }, []);

  const logout = useCallback(() => {
    if (isApiOnline() && getTokens()) apiPost('/auth/logout', { refreshToken: getTokens()?.refreshToken });
    clearTokens();
    setUser(null);
    localStorage.removeItem('medilink-user');
  }, []);

  return (
    <Ctx.Provider value={{ user, login, loginAs, register, requestReset, logout, requestSmsOtp, verifySmsOtp, loginWithGoogle }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
