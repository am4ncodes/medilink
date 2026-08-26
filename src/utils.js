// Shared helpers: formatting, validation, persistence, fake network latency, downloads.
export const cx = (...xs) => xs.filter(Boolean).join(' ');

// Swap this for fetch() calls when wiring a real backend. See README "Backend hooks".
export const api = (result = null, ms = 650) =>
  new Promise((resolve) => setTimeout(() => resolve(typeof result === 'function' ? result() : result), ms));

export const uid = () => Math.random().toString(36).slice(2, 10);

export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v).trim());
export const isPhone = (v) => /^\+?[\d\s()-]{7,15}$/.test(String(v).trim());
export const isUkPhone = (v) => {
  const s = String(v).trim().replace(/\s/g,'');
  return /^(\+44)?0?7\d{9}$/.test(s) || /^\+44\d{10,12}$/.test(s) || /^0\d{10}$/.test(s);
};
export const nhsNumberValid = (n) => {
  const digits = String(n).replace(/\D/g,'');
  if (digits.length !== 10) return false;
  let sum = 0; for(let i=0;i<9;i++) sum += Number(digits[i])*(10-i);
  const check = 11 - (sum % 11);
  const expected = check===11?0: check===10?-1: check;
  return expected === Number(digits[9]) && expected !== -1;
};
export const formatUkPhone = (v) => {
  const s = String(v).replace(/\D/g,'');
  if (s.startsWith('44')) return '+44 ' + s.slice(2,6) + ' ' + s.slice(6);
  if (s.startsWith('0')) return s.replace(/(\d{5})(\d{6})/,'$1 $2');
  return String(v).trim();
};

export const load = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
export const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));

// Local-timezone safe (toISOString would shift the day near midnight in western timezones)
const pad = (n) => String(n).padStart(2, '0');
export const toLocalISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => toLocalISO(new Date());
export const dateOffsetISO = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return toLocalISO(d); };

export const fmtDate = (iso) =>
  new Date(iso + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

// Deterministic availability slots so a provider's calendar looks stable across renders/reloads.
export function slotsFor(seed, dateIso) {
  let h = 0;
  for (const c of seed + dateIso) h = (h * 31 + c.charCodeAt(0)) % 9973;
  const pool = ['08:30', '09:00', '09:30', '10:30', '11:00', '13:00', '14:00', '15:30', '16:30', '17:00'];
  const out = pool.filter((_, i) => (h >> i % 9) % 3 !== 0);
  return out.length >= 3 ? out : pool.slice(h % 4, (h % 4) + 4);
}

export const nextDays = (n) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() + i + 1);
    return {
      iso: toLocalISO(d),
      label: d.toLocaleDateString(undefined, { weekday: 'short' }),
      num: d.getDate(),
    };
  });

// Calendar sync: generate a standards-compliant .ics invite the OS calendar app can import.
export function downloadIcs(a) {
  const stamp = (d, t) => d.replace(/-/g, '') + 'T' + t.replace(':', '') + '00';
  const end = (() => { const [h, m] = a.time.split(':').map(Number); return `${String(h + (m >= 30 ? 1 : 0)).padStart(2, '0')}:${m === 30 ? '00' : '30'}`; })();
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MediLink//Appointments//EN', 'BEGIN:VEVENT',
    `UID:${a.id}@medilink.app`, `DTSTART:${stamp(a.date, a.time)}`, `DTEND:${stamp(a.date, end)}`,
    `SUMMARY:${a.title} — ${a.provider}`,
    `LOCATION:${a.mode === 'Video visit' ? 'Telehealth (link arrives 15 min prior)' : a.clinic || 'MediLink Clinic'}`,
    'DESCRIPTION:Booked via MediLink. Manage at /appointments.',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  triggerDownload(new Blob([ics], { type: 'text/calendar' }), `medilink-${a.title.toLowerCase().replace(/\W+/g, '-')}.ics`);
}

export function downloadCsv(filename, rows) {
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  triggerDownload(new Blob([csv], { type: 'text/csv' }), filename);
}

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
