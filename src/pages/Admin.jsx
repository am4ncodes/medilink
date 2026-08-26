import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, Search, Download, Users as UsersIcon, CalendarClock,
  DollarSign, Megaphone, ToggleLeft, TrendingUp, Ban, CheckCircle2,
  ScanLine, AlertTriangle,
} from 'lucide-react';
import { ADMIN_SEED } from '../data/content.js';
import { providers } from '../data/providers.js';
import { useData } from '../context/DataContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { Field, Tabs, Badge, EmptyState, Breadcrumbs, cx } from '../components/ui.jsx';
import { downloadCsv, dateOffsetISO, fmtDate, uid } from '../utils.js';

const TABS = ['Overview', 'Screenings', 'Users', 'Appointments', 'Revenue', 'Content'];
const STAT_ICONS = [UsersIcon, CalendarClock, DollarSign, TrendingUp];

export default function Admin() {
  const [tab, setTab] = useState('Overview');
  const { user } = useAuth();

  return (
    <div className="dash">
      <aside>
        <Link className="brand" to="/"><span><Activity size={20} /></span>MediLink</Link>
        <small>Admin console</small>
        {TABS.map((t) => (
          <button key={t} className={cx(tab === t && 'active')} onClick={() => setTab(t)} aria-current={tab === t ? 'page' : undefined}>
            {t}
          </button>
        ))}
        <div className="sidebarBottom">
          <Link to="/">Back to site</Link>
          <span>Signed in: {user?.name}</span>
        </div>
      </aside>

      <main>
        <div className="dashHead">
          <div><Breadcrumbs trail={[['Home', '/'], ['Admin', '/admin'], [tab]]} /><h1>{tab}</h1></div>
        </div>
        {tab === 'Overview' && <OverviewTab onGo={setTab} />}
        {tab === 'Screenings' && <ScreeningsTab />}
        {tab === 'Users' && <UsersTab />}
        {tab === 'Appointments' && <ApptsTab />}
        {tab === 'Revenue' && <RevenueTab />}
        {tab === 'Content' && <ContentTab />}
      </main>
    </div>
  );
}

// ── Overview: KPIs + weekly volume chart ───────────────────────────
function OverviewTab({ onGo }) {
  return (
    <>
      <div className="statGrid">
        {ADMIN_SEED.stats.map(([label, value, delta], i) => {
          const Icon = STAT_ICONS[i % STAT_ICONS.length];
          const down = delta.startsWith('−');
          return (
            <div className="dashCard" key={label}>
              <Icon aria-hidden="true" />
              <span>{label}</span><b>{value}</b>
              <small className={cx('delta', down ? 'down' : 'up')}>{delta} vs last month</small>
            </div>
          );
        })}
      </div>

      <section className="dashPanel">
        <div className="panelTitle"><h3>Appointments this week</h3><Badge tone="info">Live demo data</Badge></div>
        <BarChart rows={ADMIN_SEED.weekly} />
      </section>

      <div className="actions">
        <button className="button small" onClick={() => onGo('Users')}>Manage users</button>
        <button className="button small secondary" onClick={() => onGo('Revenue')}>View revenue</button>
      </div>
    </>
  );
}

function BarChart({ rows, money }) {
  const max = Math.max(...rows.map((r) => r[1]));
  return (
    <div className="barChart" role="img" aria-label={`Bar chart: ${rows.map((r) => `${r[0]} ${r[1]}${money ? 'k' : ''}`).join(', ')}`}>
      {rows.map(([label, v]) => (
        <div key={label} className="barCol" title={`${label}: ${money ? '$' : ''}${v}${money ? 'k' : ''}`}>
          <i style={{ height: `${(v / max) * 100}%` }} />
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}

// ── Flagship analytics: anemia screening program oversight ─────────
function ScreeningsTab() {
  const { screenings } = useData();
  const { showToast } = useToast();

  const days = Array.from({ length: 7 }, (_, i) => dateOffsetISO(-6 + i));
  const perDay = days.map((d) => [new Date(d + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short' }), screenings.filter((s) => s.date === d).length]);
  const avgHb = screenings.length ? (screenings.reduce((s, x) => s + x.hb, 0) / screenings.length).toFixed(1) : '—';
  const flagged = screenings.filter((s) => s.tone !== 'good').length;
  const flagPct = screenings.length ? Math.round((flagged / screenings.length) * 100) : 0;
  const bands = ['No anemia', 'Mild anemia', 'Moderate anemia', 'Severe anemia'];
  const weekTotal = perDay.reduce((s, [, v]) => s + v, 0);

  return (
    <>
      <div className="statGrid">
        <div className="dashCard"><ScanLine aria-hidden="true" /><span>Total scans</span><b>{screenings.length}</b><small>all time</small></div>
        <div className="dashCard"><TrendingUp aria-hidden="true" /><span>Avg hemoglobin</span><b>{avgHb}</b><small>g/dL</small></div>
        <div className="dashCard"><AlertTriangle aria-hidden="true" /><span>Flagged for follow-up</span><b>{flagPct}%</b><small>{flagged} of {screenings.length}</small></div>
        <div className="dashCard"><CalendarClock aria-hidden="true" /><span>Scans this week</span><b>{weekTotal}</b><small>last 7 days</small></div>
      </div>

      <section className="dashPanel">
        <div className="panelTitle"><h3>Screenings per day</h3><Badge tone="info">Live demo data</Badge></div>
        {screenings.length === 0 ? (
          <EmptyState icon={ScanLine} title="No screening data yet" hint="Run a scan from the Anemia Scan page to populate program analytics." />
        ) : (
          <BarChart rows={perDay} />
        )}
      </section>

      <section className="dashPanel">
        <div className="panelTitle"><h3>Severity mix</h3></div>
        {bands.map((band) => {
          const count = screenings.filter((s) => s.level === band).length;
          const pct = screenings.length ? Math.round((count / screenings.length) * 100) : 0;
          return (
            <div className="mixRow" key={band}>
              <span>{band}</span>
              <div className="progress"><i style={{ width: `${pct}%` }} /></div>
              <b>{count}</b>
            </div>
          );
        })}
      </section>

      {screenings.length > 0 && (
        <section className="dashPanel">
          <div className="panelTitle">
            <h3>Recent results</h3>
            <button
              className="button small secondary"
              onClick={() => {
                downloadCsv('medilink-screenings.csv', [
                  ['Date', 'Hemoglobin (g/dL)', 'Band', 'Region', 'Confidence %'],
                  ...[...screenings].reverse().map((s) => [s.date, s.hb, s.level, s.region, s.confidence]),
                ]);
                showToast('Screening data exported.', 'success');
              }}
            >
              <Download size={14} /> Export CSV
            </button>
          </div>
          {[...screenings].slice(0, 8).map((s) => (
            <div className="row actionRow" key={s.id}>
              <div className="rowIcon"><ScanLine aria-hidden="true" /></div>
              <div><b>{s.hb} g/dL — {s.level}</b><span>{fmtDate(s.date)} · {s.region} · ≈{s.confidence}% confidence</span></div>
              <Badge tone={s.tone}>{s.tone === 'good' ? 'Normal' : 'Flagged'}</Badge>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

// ── User management: search, filter, suspend/activate ──────────────
function UsersTab() {
  const { users, toggleUserStatus } = useData();
  const { showToast } = useToast();
  const [q, setQ] = useState('');
  const [roleF, setRoleF] = useState('All');
  const roles = ['All', 'Patient', 'Doctor', 'Staff'];

  const list = users.filter((u) =>
    (roleF === 'All' || u.role === roleF) &&
    (!q || u.name.toLowerCase().includes(q.toLowerCase()) || u.email.toLowerCase().includes(q.toLowerCase()))
  );

  return (
    <>
      <div className="filterBar">
        <label className="searchInline" htmlFor="adm-uq">
          <Search size={14} aria-hidden="true" />
          <input id="adm-uq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search users…" aria-label="Search users" />
        </label>
        <Field id="adm-urole" label="" as="select" value={roleF} onChange={(e) => setRoleF(e.target.value)}
          options={roles} aria-label="Filter by role" />
        <button
          className="button small secondary"
          onClick={() => {
            downloadCsv('medilink-users.csv', [['Name', 'Email', 'Role', 'Status', 'Joined'], ...users.map((u) => [u.name, u.email, u.role, u.status, u.joined])]);
            showToast('User list exported.', 'success');
          }}
        >
          <Download size={14} /> Export
        </button>
      </div>

      {list.length === 0 ? (
        <EmptyState title="No users match your filters" hint="Adjust the search or role filter." />
      ) : (
        <div className="tableWrap">
          <table className="table">
            <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.id}>
                  <td><b>{u.name}</b><br /><small>{u.email}</small></td>
                  <td><Badge tone={u.role === 'Doctor' ? 'info' : u.role === 'Staff' ? 'warn' : ''}>{u.role}</Badge></td>
                  <td><Badge tone={u.status === 'Active' ? 'good' : u.status === 'Suspended' ? 'bad' : ''}>{u.status}</Badge></td>
                  <td>{fmtDate(u.joined)}</td>
                  <td>
                    <button
                      className={cx('button tiny', u.status === 'Active' ? 'danger' : '')}
                      onClick={() => { toggleUserStatus(u.id); showToast(`${u.name} ${u.status === 'Active' ? 'suspended' : 're-activated'}.`, u.status === 'Active' ? 'info' : 'success'); }}
                    >
                      {u.status === 'Active' ? <><Ban size={12} /> Suspend</> : <><CheckCircle2 size={12} /> Activate</>}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

// ── Appointment oversight across the whole org ──────────────────────
function ApptsTab() {
  const { appointments, cancelAppointment } = useData();
  const { showToast } = useToast();
  const [statusF, setStatusF] = useState('All');

  const all = useMemo(() => [...appointments].sort((a, b) => b.date.localeCompare(a.date)), [appointments]);
  const list = statusF === 'All' ? all : all.filter((a) => a.status === statusF);

  return (
    <>
      <div className="filterBar">
        <Field id="adm-astat" label="" as="select" value={statusF} onChange={(e) => setStatusF(e.target.value)}
          options={['All', 'Pending', 'Confirmed', 'Rescheduled', 'Completed', 'Cancelled']} aria-label="Filter by status" />
        <button
          className="button small secondary"
          onClick={() => {
            downloadCsv('medilink-all-appointments.csv', [['Title', 'Provider', 'Date', 'Time', 'Mode', 'Status'], ...all.map((a) => [a.title, a.provider, a.date, a.time, a.mode, a.status])]);
            showToast('Appointment report exported.', 'success');
          }}
        >
          <Download size={14} /> Export report
        </button>
      </div>

      {list.length === 0 ? (
        <EmptyState icon={CalendarClock} title="No appointments with this status" />
      ) : (
        <div className="apptList">
          {list.map((a) => (
            <article className={cx('apptCard', a.status === 'Cancelled' && 'muted')} key={a.id}>
              <div className="apptWhen"><b>{fmtDate(a.date)}</b><span>{a.time}</span></div>
              <div className="apptInfo"><h3>{a.title}</h3><span>{a.provider} · {a.mode}</span></div>
              <div className="apptActions">
                <Badge tone={a.status === 'Confirmed' || a.status === 'Completed' ? 'good' : a.status === 'Cancelled' ? 'bad' : 'warn'}>{a.status}</Badge>
                {!['Cancelled', 'Completed'].includes(a.status) && (
                  <button className="button tiny danger"
                    onClick={() => { cancelAppointment(a.id); showToast(`Cancelled "${a.title}" (patient notified).`, 'info'); }}>
                    Cancel visit
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

// ── Revenue analytics ──────────────────────────────────────────────
function RevenueTab() {
  const total = ADMIN_SEED.revenue.reduce((s, [, v]) => s + v, 0);
  return (
    <>
      <section className="dashPanel">
        <div className="panelTitle"><h3>Monthly recurring revenue ($k)</h3><DollarSign size={18} aria-hidden="true" /></div>
        <BarChart rows={ADMIN_SEED.revenue} money />
        <p className="tabSummary">YTD total: <b>${total}k</b> · avg growth <b>+8.6%/mo</b></p>
      </section>
      <section className="dashPanel">
        <div className="panelTitle"><h3>Plan mix</h3></div>
        {ADMIN_SEED.plans.map(([plan, pct]) => (
          <div className="mixRow" key={plan}>
            <span>{plan}</span>
            <div className="progress"><i style={{ width: `${pct}%` }} /></div>
            <b>{pct}%</b>
          </div>
        ))}
      </section>
    </>
  );
}

// ── Content management: site banner + feature flags ────────────────
function ContentTab() {
  const { announcement, publishAnnouncement, flags, toggleFlag } = useData();
  const { showToast } = useToast();
  const [draft, setDraft] = useState(announcement);
  const [busy, setBusy] = useState(false);

  const publish = async () => {
    if (draft.length > 140) { showToast('Keep announcements under 140 characters.', 'error'); return; }
    setBusy(true);
    await publishAnnouncement(draft); // PATCH /api/cms/announcement in production
    setBusy(false);
    showToast(draft.trim() ? 'Announcement is now live site-wide.' : 'Announcement cleared.', 'success');
  };

  return (
    <>
      <section className="dashPanel">
        <div className="panelTitle"><h3>Site-wide announcement</h3><Megaphone size={18} aria-hidden="true" /></div>
        <Field id="cms-banner" label="Banner text (shown above the header for all visitors)"
          value={draft} onChange={(e) => setDraft(e.target.value)}
          placeholder="e.g. Telehealth visits are free through September!" hint={`${draft.length}/140 characters`} />
        <div className="previewBox">{draft ? <strong>{draft}</strong> : <em>(no live announcement)</em>}</div>
        {busy
          ? <p className="fieldHint">Publishing…</p>
          : (
            <div className="actions">
              <button className="button small" onClick={publish}>Publish</button>
              <button className="button small secondary" onClick={() => { setDraft(''); publishAnnouncement(''); showToast('Announcement cleared.', 'info'); }}>Clear</button>
            </div>
          )}
      </section>

      <section className="dashPanel">
        <div className="panelTitle"><h3>Feature flags</h3><ToggleLeft size={18} aria-hidden="true" /></div>
        {Object.entries(flags).map(([key, on]) => (
          <div className="task" key={key}>
            <CheckCircle2 className={cx(on && 'done')} aria-hidden="true" />
            {key === 'telehealthBeta' ? 'Telehealth beta for new patients' : 'AI chat assistant'}
            <button className="button tiny secondary" onClick={() => { toggleFlag(key); showToast(`${key === 'telehealthBeta' ? 'Telehealth beta' : 'Chat assistant'} ${on ? 'disabled' : 'enabled'}.`, 'info'); }}>
              {on ? 'Disable' : 'Enable'}
            </button>
          </div>
        ))}
      </section>
    </>
  );
}
