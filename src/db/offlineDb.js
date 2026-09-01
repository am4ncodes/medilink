// Offline-first IndexedDB handler for UK low-connectivity deployments.
// Design: all writes go to IndexedDB first, then sync queue; UI reads from IndexedDB (instant even offline).
// Background sync pushes to /sync/push when online, with exponential backoff and idempotency via clientId.

const DB_NAME = 'medilink-offline';
const DB_VERSION = 2;

const STORES = {
  screenings: 'screenings',
  appointments: 'appointments',
  syncQueue: 'syncQueue', // pending ops
  meta: 'meta',
};

// Lightweight band helper (mirrors server) — defined early for hoisting safety in modules
function bandFor(hb) {
  if (hb >= 12) return { level: 'No anemia', tone: 'good' };
  if (hb >= 10) return { level: 'Mild anemia', tone: 'warn' };
  if (hb >= 8) return { level: 'Moderate anemia', tone: 'bad' };
  return { level: 'Severe anemia', tone: 'bad' };
}

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.screenings)) {
        const s = db.createObjectStore(STORES.screenings, { keyPath: 'id' });
        s.createIndex('by-date', 'date');
        s.createIndex('by-createdAt', 'createdAt');
      }
      if (!db.objectStoreNames.contains(STORES.appointments)) {
        const a = db.createObjectStore(STORES.appointments, { keyPath: 'id' });
        a.createIndex('by-date', 'date');
        a.createIndex('by-status', 'status');
      }
      if (!db.objectStoreNames.contains(STORES.syncQueue)) {
        const q = db.createObjectStore(STORES.syncQueue, { keyPath: 'clientId' });
        q.createIndex('by-kind', 'kind');
        q.createIndex('by-createdAt', 'createdAt');
      }
      if (!db.objectStoreNames.contains(STORES.meta)) {
        db.createObjectStore(STORES.meta, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function tx(storeNames, mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeNames, mode);
    const stores = storeNames.map(n => transaction.objectStore(n));
    let result;
    Promise.resolve(fn(...stores)).then(r => { result = r; }).catch(reject);
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

// Public API
export async function putScreeningLocal(rec) {
  await tx([STORES.screenings], 'readwrite', (s) => s.put({ ...rec, _local: true, createdAt: rec.createdAt || new Date().toISOString() }));
}

export async function putAppointmentLocal(appt) {
  await tx([STORES.appointments], 'readwrite', (s) => s.put({ ...appt, _local: true, createdAt: appt.createdAt || new Date().toISOString() }));
}

export async function getAllScreenings() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORES.screenings, 'readonly').objectStore(STORES.screenings).getAll();
    req.onsuccess = () => resolve(req.result.sort((a,b)=> b.date.localeCompare(a.date)));
    req.onerror = () => reject(req.error);
  });
}

export async function getAllAppointments() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORES.appointments, 'readonly').objectStore(STORES.appointments).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueue(op) {
  const entry = { clientId: op.clientId || crypto.randomUUID(), ...op, createdAt: new Date().toISOString(), attempts: 0, lastError: null };
  await tx([STORES.syncQueue], 'readwrite', (s) => s.put(entry));
  // Persist also the local record for instant UI
  if (op.kind === 'screening') await putScreeningLocal({ id: entry.clientId, date: new Date().toISOString().slice(0,10), hb: op.payload.hb, level: bandFor(op.payload.hb).level, tone: bandFor(op.payload.hb).tone, confidence: op.payload.confidence, region: op.payload.region, pendingSync: true, createdAt: entry.createdAt });
  if (op.kind === 'appointment_create') await putAppointmentLocal({ id: entry.clientId, title: op.payload.reason || 'Consultation', providerId: op.payload.providerId, provider: op.payload.provider || 'Provider', date: op.payload.date, time: op.payload.time, mode: op.payload.mode, status: 'Pending', pendingSync: true, createdAt: entry.createdAt });
  trySyncSoon();
  return entry;
}

export async function getQueue() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORES.syncQueue, 'readonly').objectStore(STORES.syncQueue).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getMeta(key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORES.meta, 'readonly').objectStore(STORES.meta).get(key);
    req.onsuccess = () => resolve(req.result?.value ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function setMeta(key, value) {
  await tx([STORES.meta], 'readwrite', (s) => s.put({ key, value }));
}

// Sync engine — called on online event, on interval, and after enqueue
let syncing = false;
let syncTimer = null;
let currentBatch = null;

export function trySyncSoon(delay = 800) {
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => doSync().catch(()=>{}), delay);
}

export async function doSync() {
  if (syncing) return;
  if (!navigator.onLine) return;
  const queue = await getQueue();
  if (queue.length === 0) return;
  // Check backend reachable quickly
  try {
    const ping = await fetch('/api/health', { method: 'GET', signal: AbortSignal.timeout(3000) });
    if (!ping.ok) throw new Error('health not ok');
  } catch {
    // schedule retry with backoff
    const attempts = Math.max(...queue.map(q=>q.attempts), 0);
    trySyncSoon(Math.min(30000, 2000 * Math.pow(2, attempts)));
    return;
  }
  syncing = true;
  try {
    // Send in batches of 10
    currentBatch = queue.slice(0, 10);
    const tokenData = (()=>{ try{ return JSON.parse(localStorage.getItem('medilink-tokens')); } catch { return null; } })();
    const accessToken = tokenData?.accessToken;
    const res = await fetch('/api/sync/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
      body: JSON.stringify(currentBatch.map(({ clientId, kind, payload, createdAt }) => ({ clientId, kind, payload, createdAt }))),
    });
    if (!res.ok) {
      const err = await res.json().catch(()=>({ error: res.statusText }));
      // Auth failure: don't retry same batch immediately
      if (res.status === 401 || res.status === 403) {
        await tx([STORES.syncQueue], 'readwrite', (s) => {
          currentBatch.forEach(op => s.put({ ...op, lastError: err.error || 'Auth failed', attempts: op.attempts+1 }));
        });
        return;
      }
      throw new Error(err.error || `Sync failed ${res.status}`);
    }
    const { results } = await res.json();
    // Remove successes, keep failures for retry
    await tx([STORES.syncQueue, STORES.screenings, STORES.appointments], 'readwrite', (q, scr, appt) => {
      results.forEach(r => {
        if (r.ok) {
          q.delete(r.clientId);
          // clear pendingSync flag
          const getReqScr = scr.get(r.clientId);
          getReqScr.onsuccess = () => { const rec = getReqScr.result; if (rec) scr.put({ ...rec, pendingSync: false, _local: false }); };
          const getReqAppt = appt.get(r.clientId);
          getReqAppt.onsuccess = () => { const rec = getReqAppt.result; if (rec) appt.put({ ...rec, pendingSync: false, _local: false }); };
        } else {
          const orig = currentBatch.find(b=>b.clientId===r.clientId);
          if (orig) q.put({ ...orig, lastError: r.error, attempts: orig.attempts+1 });
        }
      });
    });
    // If more in queue, continue
    const remaining = await getQueue();
    if (remaining.length > 0) trySyncSoon(1200);
    // Pull latest from server to hydrate local cache
    await pullSince().catch(()=>{});
  } catch (e) {
    // bump attempts for current batch
    if (currentBatch && currentBatch.length > 0) {
      await tx([STORES.syncQueue], 'readwrite', (s) => {
        currentBatch.forEach(op => s.put({ ...op, lastError: e.message || 'Sync error', attempts: op.attempts+1 }));
      });
    }
    const q2 = await getQueue();
    if (q2.length) trySyncSoon(Math.min(60000, 3000 * Math.pow(1.5, q2[0]?.attempts || 0)));
  } finally {
    currentBatch = null;
    syncing = false;
  }
}

export async function pullSince() {
  const since = await getMeta('lastPull') || new Date(0).toISOString();
  const tokenData = (()=>{ try{ return JSON.parse(localStorage.getItem('medilink-tokens')); } catch { return null; } })();
  if (!tokenData?.accessToken) return;
  const res = await fetch(`/api/sync/pull?since=${encodeURIComponent(since)}`, {
    headers: { Authorization: `Bearer ${tokenData.accessToken}` }
  });
  if (!res.ok) return;
  const { screenings, appointments, serverTime } = await res.json();
  await tx([STORES.screenings, STORES.appointments, STORES.meta], 'readwrite', (scr, appt, meta) => {
    screenings.forEach(s => scr.put({ id: s.id, date: s.createdAt.slice(0,10), hb: s.hb, level: s.level, tone: s.flagged ? (s.level==='Severe anemia'?'bad':'warn') : 'good', confidence: s.confidence, region: s.region, createdAt: s.createdAt, _local: false }));
    appointments.forEach(a => appt.put({ id: a.id, title: a.reason || `${a.provider?.specialty || 'Visit'}`, providerId: a.providerId, provider: a.provider?.name || a.providerId, date: a.date, time: a.time, mode: a.mode, status: a.status, createdAt: a.createdAt, _local: false }));
    meta.put({ key: 'lastPull', value: serverTime });
  });
}

// Auto-init: listen to online/offline and periodic sync
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => trySyncSoon(500));
  window.addEventListener('offline', () => {});
  // periodic background sync every 30s when visible
  setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine) doSync().catch(()=>{}); }, 30000);
  // initial hydrate from localStorage migration (once)
  (async () => {
    try {
      const migrated = await getMeta('migratedFromLS');
      if (!migrated) {
        const lsScreenings = (()=>{ try{ return JSON.parse(localStorage.getItem('medilink-screenings')) || []; } catch{ return []; }})();
        const lsAppts = (()=>{ try{ return JSON.parse(localStorage.getItem('medilink-appts')) || []; } catch{ return []; }})();
        if (lsScreenings.length) await tx([STORES.screenings], 'readwrite', (s)=> lsScreenings.forEach(r=> s.put({ ...r, createdAt: r.date + 'T00:00:00.000Z', _local: true })));
        if (lsAppts.length) await tx([STORES.appointments], 'readwrite', (s)=> lsAppts.forEach(a=> s.put({ ...a, createdAt: a.date + 'T12:00:00.000Z', _local: true })));
        await setMeta('migratedFromLS', true);
      }
    } catch {}
  })();
}

// UK helpers — exported for UI validation
export function isUkPhone(v) {
  const s = String(v).trim().replace(/\s/g,'');
  return /^(\+44)?0?7\d{9}$/.test(s) || /^\+44\d{10,12}$/.test(s) || /^\+?[\d\s()-]{7,15}$/.test(s);
}

export function nhsNumberValid(n) {
  const digits = String(n).replace(/\D/g,'');
  if (digits.length !== 10) return false;
  let sum = 0;
  for (let i=0;i<9;i++) sum += Number(digits[i]) * (10 - i);
  const check = 11 - (sum % 11);
  const expected = check === 11 ? 0 : check === 10 ? -1 : check;
  return expected === Number(digits[9]) && expected !== -1;
}
