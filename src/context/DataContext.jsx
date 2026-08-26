import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, dateOffsetISO, load, save, uid } from '../utils';
import { isApiOnline, apiPost } from '../api';
import { enqueue, getAllScreenings, getAllAppointments, putScreeningLocal, putAppointmentLocal, doSync } from '../db/offlineDb.js';

const Ctx = createContext(null);

const seedAppointments = () => [
  { id: uid(), title: 'Cardiology follow-up', providerId: 'dr-maya-chen', provider: 'Dr. Maya Chen', specialty: 'Cardiology', date: dateOffsetISO(1), time: '16:30', mode: 'Video visit', status: 'Confirmed' },
  { id: uid(), title: 'Annual lab review', providerId: 'dr-james-okafor', provider: 'Dr. James Okafor', specialty: 'Internal Medicine', date: dateOffsetISO(9), time: '14:00', mode: 'In-person', status: 'Pending', clinic: 'MediLink Downtown' },
  { id: uid(), title: 'Skin check', providerId: 'dr-sara-haddad', provider: 'Dr. Sara Haddad', specialty: 'Dermatology', date: dateOffsetISO(-14), time: '10:30', mode: 'In-person', status: 'Completed' },
  { id: uid(), title: 'Migraine consult', providerId: 'dr-robert-iyengar', provider: 'Dr. Robert Iyengar', specialty: 'Neurology', date: dateOffsetISO(-30), time: '09:00', mode: 'Video visit', status: 'Cancelled' },
];

const seedScreenings = () => [
  { id: uid(), date: dateOffsetISO(-28), hb: 11.2, level: 'Mild anemia', tone: 'warn', confidence: 84, region: 'Fingernail beds' },
  { id: uid(), date: dateOffsetISO(-19), hb: 11.6, level: 'Mild anemia', tone: 'warn', confidence: 81, region: 'Lower eyelid' },
  { id: uid(), date: dateOffsetISO(-9), hb: 12.1, level: 'No anemia', tone: 'good', confidence: 88, region: 'Skin crease' },
  { id: uid(), date: dateOffsetISO(-2), hb: 12.6, level: 'No anemia', tone: 'good', confidence: 90, region: 'Lower eyelid' },
];

const seedUsers = () => [
  { id: 'u1', name: 'Alex Morgan', email: 'alex@example.com', role: 'Patient', status: 'Active', joined: '2025-11-02' },
  { id: 'u2', name: 'Dr. Maya Chen', email: 'm.chen@clinic.com', role: 'Doctor', status: 'Active', joined: '2025-08-19' },
  { id: 'u3', name: 'Priya Sharma', email: 'priya.s@example.com', role: 'Patient', status: 'Active', joined: '2026-01-14' },
  { id: 'u4', name: 'Tom Riley', email: 'tom.riley@example.com', role: 'Patient', status: 'Suspended', joined: '2025-06-30' },
  { id: 'u5', name: 'Dr. Noah Feldman', email: 'n.feldman@clinic.com', role: 'Doctor', status: 'Active', joined: '2025-09-08' },
  { id: 'u6', name: 'Ana Garcia', email: 'ana.g@example.com', role: 'Patient', status: 'Active', joined: '2026-03-21' },
  { id: 'u7', name: 'Front Desk — Downtown', email: 'frontdesk@clinic.com', role: 'Staff', status: 'Active', joined: '2025-05-12' },
  { id: 'u8', name: 'Marcus Tate', email: 'm.tate@example.com', role: 'Patient', status: 'Invited', joined: '2026-08-01' },
];

export function DataProvider({ children }) {
  const [appointments, setAppointments] = useState(() => load('medilink-appts', null) || seedAppointments());
  const [users, setUsers] = useState(() => load('medilink-users', null) || seedUsers());
  const [announcement, setAnnouncementState] = useState(() => load('medilink-announcement', ''));
  const [flags, setFlags] = useState(() => load('medilink-flags', { telehealthBeta: true, chatAssistant: true }));
  const [screenings, setScreenings] = useState(() => load('medilink-screenings', null) || seedScreenings());
  const [offlineReady, setOfflineReady] = useState(false);
  const [pendingSync, setPendingSync] = useState(0);

  // Hydrate from IndexedDB (offline-first) on boot, then keep localStorage as backup mirror
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [idbScreenings, idbAppts] = await Promise.all([getAllScreenings(), getAllAppointments()]);
        if (!cancelled && idbScreenings.length > 0) setScreenings(idbScreenings);
        if (!cancelled && idbAppts.length > 0) setAppointments(idbAppts);
        setOfflineReady(true);
      } catch { setOfflineReady(true); }
    })();
    return () => { cancelled = true; };
  }, []);

  // Persist to both IDB and localStorage (localStorage = fast fallback for old code)
  useEffect(() => {
    save('medilink-screenings', screenings);
    if (offlineReady) screenings.forEach(s => putScreeningLocal(s).catch(()=>{}));
  }, [screenings, offlineReady]);
  useEffect(() => {
    save('medilink-appts', appointments);
    if (offlineReady) appointments.forEach(a => putAppointmentLocal(a).catch(()=>{}));
  }, [appointments, offlineReady]);
  useEffect(() => save('medilink-users', users), [users]);
  useEffect(() => save('medilink-announcement', announcement), [announcement]);
  useEffect(() => save('medilink-flags', flags), [flags]);

  // Poll pending sync count for UK offline indicator
  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const { getQueue } = await import('../db/offlineDb.js');
        const q = await getQueue();
        setPendingSync(q.length);
      } catch {}
    }, 2000);
    return () => clearInterval(id);
  }, []);

  // CREATE — flagship anemia screening results (offline-first)
  const addScreening = useCallback(async (data) => {
    const rec = { id: uid(), date: new Date().toISOString().slice(0, 10), createdAt: new Date().toISOString(), ...data };
    await api(rec, 300);
    setScreenings((s) => [rec, ...s]);
    // Queue for server sync (works offline — sync engine retries with backoff)
    enqueue({
      kind: 'screening',
      clientId: rec.id,
      payload: { hb: rec.hb, confidence: rec.confidence ?? 80, region: rec.region === 'Lower eyelid' ? 'eyelid' : rec.region === 'Fingernail beds' ? 'nail' : 'skin', deviceMeta: navigator.userAgent.slice(0,120) },
    }).catch(()=>{});
    // Also try immediate POST if online (for backwards compat)
    if (isApiOnline() && navigator.onLine) {
      apiPost('/screenings', { hb: rec.hb, confidence: rec.confidence ?? 80, region: rec.region === 'Lower eyelid' ? 'eyelid' : rec.region === 'Fingernail beds' ? 'nail' : 'skin' }).catch(() => {});
    }
    return rec;
  }, []);

  // CREATE appointment (offline-first + sync queue)
  const addAppointment = useCallback(async (data) => {
    // If online, validate slot with server first to avoid double-book UX
    if (isApiOnline() !== false && navigator.onLine) {
      const res = await apiPost('/appointments', { providerId: data.providerId, date: data.date, time: data.time, mode: data.mode, reason: data.title });
      if (res && res.error) {
        if (res.status === 409) throw new Error('That slot was just taken — please pick another time.');
        throw new Error(res.error);
      }
      if (res && res.appointment) {
        const serverAppt = { ...data, id: res.appointment.id || uid(), status: res.appointment.status || 'Pending', createdAt: res.appointment.createdAt || new Date().toISOString() };
        setAppointments((a) => [serverAppt, ...a]);
        putAppointmentLocal(serverAppt).catch(()=>{});
        return serverAppt;
      }
    }
    const appt = { id: uid(), status: 'Pending', createdAt: new Date().toISOString(), ...data };
    await api(appt, 400);
    setAppointments((a) => [appt, ...a]);
    enqueue({
      kind: 'appointment_create',
      clientId: appt.id,
      payload: { providerId: appt.providerId, provider: appt.provider, date: appt.date, time: appt.time, mode: appt.mode, reason: appt.title },
    }).catch(()=>{});
    return appt;
  }, []);

  // UPDATE reschedule (offline-first)
  const rescheduleAppointment = useCallback(async (id, date, time) => {
    if (isApiOnline() !== false && navigator.onLine) {
      const { apiPatch } = await import('../api.js');
      const res = await apiPatch(`/appointments/${id}`, { date, time });
      if (res && res.error) {
        if (res.status === 409) throw new Error('That new slot is taken.');
        throw new Error(res.error);
      }
      if (res && res.appointment) {
        setAppointments((a) => a.map((x) => (x.id === id ? { ...x, date: res.appointment.date, time: res.appointment.time, status: res.appointment.status } : x)));
        return;
      }
    }
    await api(null, 300);
    setAppointments((a) => a.map((x) => (x.id === id ? { ...x, date, time, status: 'Rescheduled' } : x)));
    enqueue({ kind: 'appointment_reschedule', clientId: uid(), payload: { appointmentId: id, date, time } }).catch(()=>{});
  }, []);

  // Cancel (offline-first)
  const cancelAppointment = useCallback(async (id) => {
    if (isApiOnline() !== false && navigator.onLine) {
      const { apiDelete } = await import('../api.js');
      const res = await apiDelete(`/appointments/${id}`);
      if (res && res.error) throw new Error(res.error);
    }
    await api(null, 300);
    setAppointments((a) => a.map((x) => (x.id === id ? { ...x, status: 'Cancelled' } : x)));
    enqueue({ kind: 'appointment_cancel', clientId: uid(), payload: { appointmentId: id } }).catch(()=>{});
  }, []);

  const toggleUserStatus = useCallback(async (id) => {
    await api(null, 400);
    setUsers((u) => u.map((x) => (x.id === id ? { ...x, status: x.status === 'Active' ? 'Suspended' : 'Active' } : x)));
  }, []);

  const publishAnnouncement = useCallback(async (text) => {
    await api(null, 600);
    setAnnouncementState(text.trim());
  }, []);

  const toggleFlag = useCallback((key) => {
    setFlags((f) => ({ ...f, [key]: !f[key] }));
  }, []);

  const value = useMemo(() => ({
    appointments, addAppointment, rescheduleAppointment, cancelAppointment,
    users, toggleUserStatus, announcement, publishAnnouncement, flags, toggleFlag,
    screenings, addScreening, offlineReady, pendingSync, doSync,
  }), [appointments, addAppointment, rescheduleAppointment, cancelAppointment,
    users, toggleUserStatus, announcement, publishAnnouncement, flags, toggleFlag,
    screenings, addScreening, offlineReady, pendingSync]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}
