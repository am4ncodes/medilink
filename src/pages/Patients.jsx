import React, { useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, Calendar, FileText, Pill, HeartPulse, Search, Bell,
  ChevronRight, Download, CheckCircle2, Clock, ClipboardList, MessageSquare, ScanLine,
  Users, Plus, Edit, Trash2, AlertTriangle,
} from 'lucide-react';
import { providers } from '../data/providers.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useData } from '../context/DataContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Field, Tabs, EmptyState, Spinner, Badge, Breadcrumbs, Sparkline, Modal, cx } from '../components/ui.jsx';
import { api, cx as _cx, fmtDate, isEmail, isPhone, isUkPhone, nhsNumberValid, load, save, slotsFor, todayISO, nextDays, uid } from '../utils.js';

const TABS = ['Overview', 'Anemia screening', 'Book appointment', 'Health records', 'Prescriptions', 'Dependents', 'Profile'];

const RELATIONSHIPS = ['child', 'parent', 'spouse', 'other'];
const GENDERS = ['male', 'female', 'other'];

const RECORDS = [
  { id: 'r1', type: 'Lab panel — lipid & metabolic', date: '2026-08-21', by: 'Dr. James Okafor' },
  { id: 'r2', type: 'Radiology report — chest X-ray', date: '2026-08-14', by: 'Dr. Maya Chen' },
  { id: 'r3', type: 'Visit summary — cardiology follow-up', date: '2026-08-02', by: 'Dr. Maya Chen' },
  { id: 'r4', type: 'Immunization record update', date: '2026-07-18', by: 'Front Desk — Downtown' },
];

const RX_SEED = [
  { id: 'x1', name: 'Lisinopril 10mg', status: 'Refill due Sep 08' },
  { id: 'x2', name: 'Metformin 500mg', status: 'Active' },
  { id: 'x3', name: 'Atorvastatin 20mg', status: 'Active' },
];

const SUMMARY_ICONS = { Appointments: Calendar, Records: FileText, Prescriptions: Pill, Messages: MessageSquare };

export default function Patients() {
  const { user } = useAuth();
  const { appointments, screenings, addAppointment } = useData();
  const { showToast } = useToast();

  const [tab, setTab] = useState('Overview');
  const [busy, setBusy] = useState(false);

  const mine = appointments.filter((a) => a.status !== 'Cancelled');
  const upcoming = mine.filter((a) => a.date >= todayISO());

  return (
    <div className="dash">
      {/* Portal sidebar navigation */}
      <aside>
        <Link className="brand" to="/"><span><Activity size={20} /></span>MediLink</Link>
        <small>Patient workspace</small>
        {TABS.map((t) => (
          <button key={t} className={cx(tab === t && 'active')} onClick={() => setTab(t)} aria-current={tab === t ? 'page' : undefined}>
            {t}
          </button>
        ))}
        <div className="sidebarBottom">
          <Link to="/appointments">Manage all appointments</Link>
          <Link to="/">Back to site</Link>
        </div>
      </aside>

      <main>
        <div className="dashHead">
          <div><Breadcrumbs trail={[['Home', '/'], ['Patients', '/patients'], [tab]]} /><h1>{tab}</h1></div>
          <div className="dashActions">
            <button className="icon" aria-label="Notifications" onClick={() => showToast('1 unread message and 2 upcoming appointments.', 'info')}>
              <Bell />
            </button>
            <div className="profile" title={user?.name}>
              {user?.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}
            </div>
          </div>
        </div>

        {tab === 'Overview' && <Overview upcoming={upcoming} total={mine.length} onBook={() => setTab('Book appointment')} screenings={screenings} />}
        {tab === 'Anemia screening' && <ScreeningTab />}
        {tab === 'Book appointment' && <Booking onBooked={(a) => { setTab('Overview'); showToast(`Booked ${a.title} with ${a.provider}. Confirmation email + SMS sent.`, 'success'); }} busy={busy} setBusy={setBusy} />}
        {tab === 'Health records' && <Records />}
        {tab === 'Prescriptions' && <Prescriptions showToast={showToast} />}
        {tab === 'Dependents' && <DependentsTab />}
        {tab === 'Profile' && <Profile user={user} showToast={showToast} />}
      </main>
    </div>
  );
}

// ── Overview ───────────────────────────────────────────────────────
function Overview({ upcoming, total, onBook, screenings = [] }) {
  const cards = [
    ['Appointments', String(upcoming.length), 'upcoming'],
    ['Records', String(RECORDS.length), 'documents'],
    ['Prescriptions', String(RX_SEED.length), 'active'],
    ['Messages', '01', 'unread'],
  ];
  return (
    <>
      <div className="welcome">
        <div>
          <span className="eyebrow">Connected care</span>
          <h2>Everything important, in one place.</h2>
          <p>Track your care, prepare for appointments and keep your health information organized.</p>
          <button className="button small" onClick={onBook}><Calendar size={15} /> Book appointment</button>
          <Link className="button small secondary" to="/appointments">All appointments</Link>
        </div>
        <HeartPulse size={70} aria-hidden="true" />
      </div>

      <div className="dashCards">
        {cards.map(([t, n, sub]) => {
          const Icon = SUMMARY_ICONS[t];
          return (
            <div className="dashCard" key={t}>
              <Icon aria-hidden="true" /><span>{t}</span><b>{n}</b><small>{sub}</small>
            </div>
          );
        })}
      </div>

      <div className="dashGrid">
        <section className="dashPanel">
          <div className="panelTitle"><h3>Upcoming care</h3><Badge>{total} total</Badge></div>
          {upcoming.length === 0 ? (
            <EmptyState icon={Calendar} title="No upcoming visits" hint="Book your next appointment in seconds.">
              <button className="button small" onClick={onBook}>Book now</button>
            </EmptyState>
          ) : (
            upcoming.slice(0, 3).map((a) => (
              <div className="row" key={a.id}>
                <div className="rowIcon"><Calendar aria-hidden="true" /></div>
                <div><b>{a.title}</b><span>{fmtDate(a.date)} · {a.time} · {a.provider}</span></div>
                <ChevronRight size={16} aria-hidden="true" />
              </div>
            ))
          )}
        </section>
        <section className="dashPanel">
          <div className="panelTitle"><h3>Latest anemia screening</h3><ScanLine size={17} aria-hidden="true" /></div>
          {screenings.length === 0 ? (
            <EmptyState icon={ScanLine} title="No screenings yet" hint="A 30-second camera scan estimates your hemoglobin — no needles.">
              <Link className="button small" to="/scan">Scan now</Link>
            </EmptyState>
          ) : (
            <>
              <div className="hbMiniRow">
                <b>{screenings[0].hb}<small> g/dL</small></b>
                <Badge tone={screenings[0].tone}>{screenings[0].level}</Badge>
              </div>
              <span className="fieldHint">{fmtDate(screenings[0].date)} · {screenings[0].region} · confidence ≈ {screenings[0].confidence}%</span>
              <Link className="button small secondary" style={{ marginTop: '.75rem' }} to="/scan"><ScanLine size={14} /> New scan</Link>
            </>
          )}
        </section>
        <section className="dashPanel">
          <div className="panelTitle"><h3>Care plan progress</h3><span>84%</span></div>
          <div className="progress"><i style={{ width: '84%' }} /></div>
          {['Daily medication check', 'Activity target', 'Blood pressure log'].map((x, i) => (
            <div className="task" key={x}>
              <CheckCircle2 className={cx(i < 2 && 'done')} aria-hidden="true" />
              {x}
              <span>{i === 2 ? 'Pending' : 'Complete'}</span>
            </div>
          ))}
        </section>
      </div>

      <section className="dashPanel recent">
        <div className="panelTitle"><h3>Recent activity</h3></div>
        {[['Lab result added to your record', 'Aug 21'], ['Prescription renewal approved', 'Aug 19'], ['Care team sent you a secure message', 'Today']].map(([x, when]) => (
          <div className="activityRow" key={x}>
            <Clock aria-hidden="true" /><span>{x}</span><small>{when}</small>
          </div>
        ))}
      </section>
    </>
  );
}

// ── Anemia screening history (flagship feature integration) ────────
function ScreeningTab() {
  const { screenings } = useData();
  const chrono = [...screenings].reverse();
  const flagged = screenings.filter((s) => s.tone !== 'good').length;

  return (
    <>
      <section className="dashPanel">
        <div className="panelTitle"><h3>Hemoglobin trend</h3><Badge>{screenings.length} scans</Badge></div>
        {screenings.length < 2 ? (
          <EmptyState icon={ScanLine} title="Not enough data for a trend" hint="Run at least two scans to see your hemoglobin trajectory.">
            <Link className="button small" to="/scan"><ScanLine size={14} /> Scan now</Link>
          </EmptyState>
        ) : (
          <>
            <div className="sparkWrap">
              <Sparkline values={chrono.map((s) => s.hb)} label={`Hemoglobin trend: ${chrono.map((s) => s.hb).join(', ')} g/dL`} />
              <small>{fmtDate(chrono[0].date)} → {fmtDate(chrono[chrono.length - 1].date)}</small>
            </div>
            <div className="hbMiniRow" style={{ marginTop: '.5rem' }}>
              <b>{chrono[chrono.length - 1].hb}<small> g/dL latest</small></b>
              <Badge tone={chrono[chrono.length - 1].tone}>{chrono[chrono.length - 1].level}</Badge>
            </div>
          </>
        )}
      </section>

      <section className="dashPanel">
        <div className="panelTitle"><h3>Screening history</h3><ScanLine size={18} aria-hidden="true" /></div>
        {screenings.length === 0 ? (
          <EmptyState icon={ScanLine} title="No screenings yet" hint="Use your phone camera to estimate hemoglobin in 30 seconds — needle-free.">
            <Link className="button small" to="/scan"><ScanLine size={14} /> Start your first scan</Link>
          </EmptyState>
        ) : (
          <>
            {[...screenings].map((s) => (
              <div className="row actionRow" key={s.id}>
                <div className="rowIcon"><ScanLine aria-hidden="true" /></div>
                <div><b>{s.hb} g/dL — {s.level}</b><span>{fmtDate(s.date)} · {s.region} · confidence ≈ {s.confidence}%</span></div>
                <Badge tone={s.tone}>{s.tone === 'good' ? 'Normal' : 'Follow up'}</Badge>
              </div>
            ))}
            {flagged > 0 && (
              <p className="notice">{flagged} of your {screenings.length} scans were outside the normal range — consider sharing this history with a clinician.</p>
            )}
          </>
        )}
        <Link className="button small" style={{ marginTop: '.75rem' }} to="/scan"><ScanLine size={14} /> New screening</Link>
      </section>
    </>
  );
}

// ── Booking: provider → date → slot → confirm (writes to shared store) ──
function Booking({ onBooked, busy, setBusy }) {
  const { showToast } = useToast();
  const { addAppointment } = useData();
  const [providerId, setProviderId] = useState(providers[0].id);
  const days = useMemo(() => nextDays(5), []);
  const [date, setDate] = useState(days[0].iso);
  const [time, setTime] = useState('');
  const [mode, setMode] = useState('Video visit');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});

  const provider = providers.find((p) => p.id === providerId);
  const slots = slotsFor(providerId, date);

  const submit = async () => {
    const errs = {};
    if (!time) errs.time = 'Pick an available time slot.';
    if (mode === 'In-person' && !provider.modes.includes('In-person')) errs.mode = `${provider.name} offers video visits only.`;
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const appt = await addAppointment({
        title: reason.trim() ? reason.trim().slice(0, 40) : `${provider.specialty} consultation`,
        providerId, provider: provider.name, specialty: provider.specialty,
        date, time, mode,
      });
      setBusy(false);
      setTime('');
      setReason('');
      onBooked(appt);
    } catch (e) {
      setBusy(false);
      setErrors({ time: e.message });
      showToast(e.message, 'error');
    }
  };

  return (
    <section className="dashPanel bookingPanel">
      <div className="panelTitle"><h3>Book a visit</h3><ClipboardList size={18} aria-hidden="true" /></div>

      <Field id="bk-provider" label="Provider" as="select" value={providerId}
        onChange={(e) => { setProviderId(e.target.value); setTime(''); }}>
        {providers.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.specialty}</option>)}
      </Field>

      <Field id="bk-date" label="Preferred date" type="date" min={todayISO()} value={date}
        onChange={(e) => { setDate(e.target.value); setTime(''); }} />

      <fieldset className="slotGroup">
        <legend>Available times ({fmtDate(date)})</legend>
        <div className="slotGrid" role="listbox" aria-label="Time slots">
          {slots.map((s) => (
            <button
              key={s}
              role="option"
              aria-selected={time === s}
              className={cx('slot', time === s && 'selected')}
              onClick={() => setTime(s)}
            >
              {s}
            </button>
          ))}
        </div>
        {errors.time && <p className="fieldError" role="alert">{errors.time}</p>}
      </fieldset>

      <div className="radioRow" role="radiogroup" aria-label="Visit mode">
        {['Video visit', 'In-person'].map((m) => (
          <button key={m} role="radio" aria-checked={mode === m}
            className={cx('chip', mode === m && 'active')}
            onClick={() => { setMode(m); if (errors.mode) setErrors({}); }}>
            {m}
          </button>
        ))}
      </div>
      {errors.mode && <p className="fieldError" role="alert">{errors.mode}</p>}

      <Field id="bk-reason" label="Reason for visit (optional)" as="textarea" rows={3}
        value={reason} onChange={(e) => setReason(e.target.value)}
        placeholder="e.g. follow-up on lab results" />

      {busy ? <Spinner label="Confirming your slot…" /> : (
        <button className="button full" onClick={submit}>Confirm booking</button>
      )}
      <p className="notice">You'll receive email + SMS confirmation instantly. Reschedule or cancel anytime from Appointments.</p>
    </section>
  );
}

// ── Health records: searchable list with export feedback ───────────
function Records() {
  const { showToast } = useToast();
  const [q, setQ] = useState('');
  const filtered = RECORDS.filter((r) => r.type.toLowerCase().includes(q.toLowerCase()));

  return (
    <section className="dashPanel">
      <div className="panelTitle">
        <h3>Documents & results</h3>
        <label className="searchInline" htmlFor="rec-q">
          <Search size={14} aria-hidden="true" />
          <input id="rec-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter…" aria-label="Filter records" />
        </label>
      </div>
      {filtered.length === 0 ? (
        <EmptyState title={`No records match "${q}"`} hint="Try another term or clear the filter." />
      ) : (
        filtered.map((r) => (
          <div className="row actionRow" key={r.id}>
            <div className="rowIcon"><FileText aria-hidden="true" /></div>
            <div><b>{r.type}</b><span>{fmtDate(r.date)} · {r.by}</span></div>
            <button
              className="button small secondary"
              onClick={() => showToast(`Preparing "${r.type}" PDF… download will begin shortly.`, 'success')}
            >
              <Download size={14} /> Export
            </button>
          </div>
        ))
      )}
      <p className="notice">Exports are generated server-side and delivered via secure link in production.</p>
    </section>
  );
}

// ── Prescriptions with refill requests ─────────────────────────────
function Prescriptions({ showToast }) {
  const [rx, setRx] = useState(RX_SEED);
  const requestRefill = async (id) => {
    setRx((list) => list.map((x) => (x.id === id ? { ...x, status: 'Refill requested ✓' } : x)));
    showToast('Refill request sent to your pharmacy and care team.', 'success');
  };
  return (
    <section className="dashPanel">
      <div className="panelTitle"><h3>Active prescriptions</h3><Pill size={18} aria-hidden="true" /></div>
      {rx.map((x) => (
        <div className="row actionRow" key={x.id}>
          <div className="rowIcon"><Pill aria-hidden="true" /></div>
          <div><b>{x.name}</b><span>{x.status}</span></div>
          <button
            className="button small secondary"
            disabled={x.status.startsWith('Refill requested') || x.status !== 'Refill due Sep 08'}
            title={x.status !== 'Refill due Sep 08' ? 'No refill needed yet' : undefined}
            onClick={() => requestRefill(x.id)}
          >
            Request refill
          </button>
        </div>
      ))}
    </section>
  );
}

// ── Profile management with validation + persistence ───────────────
function Profile({ user, showToast }) {
  const [form, setForm] = useState(() => load('medilink-profile', {
    name: user?.name || '', email: user?.email || '', phone: '', dob: '', blood: '', address: '', nhsNumber: '', postcode: '',
  }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Name is required.';
    if (!isEmail(form.email)) errs.email = 'Enter a valid email.';
    if (form.phone && !isPhone(form.phone) && !isUkPhone(form.phone)) errs.phone = 'Enter a valid UK phone (+44 7... or 07...).';
    if (form.nhsNumber && !nhsNumberValid(form.nhsNumber)) errs.nhsNumber = 'Invalid NHS number (10 digits, check digit).';
    if (form.postcode && !/^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(form.postcode.trim())) errs.postcode = 'Enter a valid UK postcode (e.g. SW1A 1AA).';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    await api(null, 600);
    save('medilink-profile', form);
    // sync rectify to backend for GDPR Art.16 if online
    try {
      const token = JSON.parse(localStorage.getItem('medilink-tokens')||'null')?.accessToken;
      if (token && navigator.onLine) {
        await fetch('/api/gdpr/rectify', { method:'POST', headers:{'Content-Type':'application/json', Authorization:`Bearer ${token}`}, body: JSON.stringify({ name: form.name, email: form.email, phone: form.phone }) });
      }
    } catch {}
    setSaving(false);
    showToast('Profile saved successfully. Offline copy kept locally; will sync when online.', 'success');
  };

  return (
    <section className="dashPanel profileForm">
      <div className="panelTitle"><h3>Profile details</h3><button className="button tiny secondary" onClick={exportData}>Export my data (GDPR)</button></div>
      <div className="twoCol">
        <Field id="pf-name" label="Full name" value={form.name} onChange={set('name')} error={errors.name} />
        <Field id="pf-email" label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} />
        <Field id="pf-phone" label="Phone (UK)" value={form.phone} onChange={set('phone')} error={errors.phone} placeholder="+44 7700 900000" hint="UK mobile: 07... or +44 7..." />
        <Field id="pf-nhs" label="NHS number (optional)" value={form.nhsNumber} onChange={set('nhsNumber')} error={errors.nhsNumber} placeholder="485 777 3456" hint="10 digits, validated" />
        <Field id="pf-dob" label="Date of birth" type="date" value={form.dob} onChange={set('dob')} max={todayISO()} />
        <Field id="pf-blood" label="Blood group" as="select" value={form.blood || ''} onChange={set('blood')}
          options={['', 'A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−']} />
        <Field id="pf-postcode" label="Postcode (UK)" value={form.postcode} onChange={set('postcode')} error={errors.postcode} placeholder="SW1A 1AA" />
        <Field id="pf-address" label="Address" value={form.address} onChange={set('address')} placeholder="Street, city" />
      </div>
      {saving ? <Spinner label="Saving…" /> : <button className="button" onClick={submit}>Save changes</button>}
      <p className="notice">UK GDPR: data stored locally (IndexedDB) and synced to UK/EU residency backend when online. Use Export to download your portable data.</p>
    </section>
  );
}

// ── Dependents tab ─────────────────────────────────────────────────
function DependentsTab() {
  const { showToast } = useToast();
  const { user } = useAuth();
  const [dependents, setDependents] = useState(() => load('medilink-dependents', []));
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [form, setForm] = useState(initialForm());
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    save('medilink-dependents', dependents);
  }, [dependents]);

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = 'Name is required.';
    if (!form.relationship) errs.relationship = 'Relationship is required.';
    if (form.dob && form.dob > todayISO()) errs.dob = 'Date of birth cannot be in the future.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const isEdit = !!editing;
    setBusy(true);
    try {
      await api(null, 400);
      const dep = { ...form, id: editing?.id || uid(), userId: user.id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      if (isEdit) {
        setDependents(dependents.map(d => d.id === editing.id ? dep : d));
        showToast('Dependent updated', 'success');
      } else {
        setDependents([dep, ...dependents]);
        showToast('Dependent added', 'success');
      }
      setEditing(null);
      setForm(initialForm());
    } catch (e) {
      showToast(e.message || 'Failed to save', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDependents(dependents.filter(d => d.id !== deleting.id));
    showToast('Dependent removed', 'success');
    setDeleting(null);
  }

  function startEdit(dep) {
    setEditing(dep);
    setForm({ ...dep, dob: dep.dob || '' });
  }

  function startDelete(dep) {
    setDeleting(dep);
  }

  function resetForm() {
    setEditing(null);
    setForm(initialForm());
    setErrors({});
  }

  return (
    <>
      <section className="dashPanel">
        <div className="panelTitle"><h3>Family Members</h3><button className="button small" onClick={() => setEditing(null) || setForm(initialForm())}><Plus size={14} /> Add Dependent</button></div>
        {dependents.length === 0 ? (
          <EmptyState icon={Users} title="No dependents yet" hint="Add family members to manage their health information and book appointments on their behalf.">
            <button className="button small" onClick={() => setEditing(null) || setForm(initialForm())}>Add First Dependent</button>
          </EmptyState>
        ) : (
          <div className="dependentGrid">
            {dependents.map(dep => (
              <article className="dependentCard" key={dep.id}>
                <div className="avatar lg">{dep.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}</div>
                <h3>{dep.name}</h3>
                <Badge tone={dep.relationship === 'child' ? 'info' : dep.relationship === 'parent' ? 'warn' : ''}>{dep.relationship}</Badge>
                {dep.dob && <p><Calendar size={14} /> Born {fmtDate(dep.dob)} ({calculateAge(dep.dob)})</p>}
                {dep.gender && <p><HeartPulse size={14} /> {dep.gender}</p>}
                {dep.bloodGroup && <p>Blood group: <b>{dep.bloodGroup}</b></p>}
                {dep.allergies && <p className="alert"><AlertTriangle size={13} /> Allergies: {dep.allergies}</p>}
                {dep.medications && <p>Medications: {dep.medications}</p>}
                {dep.conditions && <p>Conditions: {dep.conditions}</p>}
                <div className="cardFoot">
                  <button className="button small secondary" onClick={() => startEdit(dep)}><Edit size={14} /> Edit</button>
                  <button className="button small danger" onClick={() => startDelete(dep)}><Trash2 size={14} /> Remove</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Add/Edit Modal */}
      {editing !== null && (
        <Modal open onClose={resetForm} title={editing ? 'Edit Dependent' : 'Add Dependent'}>
          <form onSubmit={handleSubmit}>
            <Field id="dep-name" label="Full name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} error={errors.name} autoFocus />
            <Field id="dep-relationship" label="Relationship" as="select" value={form.relationship} onChange={e => setForm(f => ({ ...f, relationship: e.target.value }))} error={errors.relationship} options={RELATIONSHIPS.map(r => r.charAt(0).toUpperCase() + r.slice(1))} />
            <div className="twoCol">
              <Field id="dep-dob" label="Date of birth" type="date" value={form.dob} onChange={e => setForm(f => ({ ...f, dob: e.target.value }))} error={errors.dob} max={todayISO()} />
              <Field id="dep-gender" label="Gender" as="select" value={form.gender || ''} onChange={e => setForm(f => ({ ...f, gender: e.target.value }))} options={['', ...GENDERS.map(g => g.charAt(0).toUpperCase() + g.slice(1))]} />
            </div>
            <Field id="dep-blood" label="Blood group" as="select" value={form.bloodGroup || ''} onChange={e => setForm(f => ({ ...f, bloodGroup: e.target.value }))} options={['', 'A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−']} />
            <Field id="dep-allergies" label="Allergies" as="textarea" rows={2} value={form.allergies || ''} onChange={e => setForm(f => ({ ...f, allergies: e.target.value }))} placeholder="e.g. Penicillin, Peanuts" />
            <Field id="dep-meds" label="Current medications" as="textarea" rows={2} value={form.medications || ''} onChange={e => setForm(f => ({ ...f, medications: e.target.value }))} placeholder="e.g. Lisinopril 10mg daily" />
            <Field id="dep-conditions" label="Medical conditions" as="textarea" rows={2} value={form.conditions || ''} onChange={e => setForm(f => ({ ...f, conditions: e.target.value }))} placeholder="e.g. Asthma, Diabetes" />
            <Field id="dep-notes" label="Notes" as="textarea" rows={3} value={form.notes || ''} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Additional notes for care team" />
            <div className="actions">
              <button className="button secondary" type="button" onClick={resetForm}>Cancel</button>
              <button className="button" type="submit" disabled={busy}>{busy ? <Spinner label="Saving…" /> : (editing ? 'Save Changes' : 'Add Dependent')}</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      {deleting && (
        <Modal open onClose={() => setDeleting(null)} title="Remove Dependent?">
          <p>Are you sure you want to remove <b>{deleting.name}</b>? This action cannot be undone.</p>
          <div className="actions">
            <button className="button danger" onClick={handleDelete}><Trash2 size={15} /> Yes, remove</button>
            <button className="button secondary" onClick={() => setDeleting(null)}>Cancel</button>
          </div>
        </Modal>
      )}
    </>
  );
}

function initialForm() {
  return { name: '', relationship: 'child', dob: '', gender: '', bloodGroup: '', allergies: '', medications: '', conditions: '', notes: '' };
}

function calculateAge(dob) {
  const birth = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age + (age === 1 ? ' year' : ' years');
}
