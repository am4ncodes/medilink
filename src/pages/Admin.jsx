import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, Search, Download, Users as UsersIcon, CalendarClock,
  DollarSign, Megaphone, ToggleLeft, TrendingUp, Ban, CheckCircle2,
  ScanLine, AlertTriangle, BarChart2, PieChart, TrendingDown, Users,
  Stethoscope, Clock, MapPin, FileText, Zap, Shield,
} from 'lucide-react';
import { ADMIN_SEED } from '../data/content.js';
import { providers } from '../data/providers.js';
import { useData } from '../context/DataContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { Field, Tabs, Badge, EmptyState, Breadcrumbs, cx } from '../components/ui.jsx';
import { downloadCsv, dateOffsetISO, fmtDate, uid } from '../utils.js';

const TABS = ['Overview', 'Analytics', 'Screenings', 'Users', 'Appointments', 'Revenue', 'Content'];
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
        {tab === 'Analytics' && <AnalyticsTab />}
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

// ── Advanced Analytics Dashboard ─────────────────────────────────────
function AnalyticsTab() {
  const { screenings, appointments, users } = useData();
  const { showToast } = useToast();

  // Screening analytics
  const totalScans = screenings.length;
  const avgHb = screenings.length ? (screenings.reduce((s, x) => s + x.hb, 0) / screenings.length).toFixed(1) : '—';
  const flaggedCount = screenings.filter((s) => s.tone !== 'good').length;
  const flagRate = totalScans ? Math.round((flaggedCount / totalScans) * 100) : 0;
  const bands = ['No anemia', 'Mild anemia', 'Moderate anemia', 'Severe anemia'];
  const severityData = bands.map(band => ({
    band,
    count: screenings.filter((s) => s.level === band).length,
    pct: totalScans ? Math.round((screenings.filter((s) => s.level === band).length / totalScans) * 100) : 0,
  }));

  // Appointment analytics
  const totalAppointments = appointments.length;
  const upcomingAppointments = appointments.filter(a => a.status !== 'Cancelled' && a.status !== 'Completed' && a.date >= new Date().toISOString().slice(0, 10)).length;
  const completedAppointments = appointments.filter(a => a.status === 'Completed').length;
  const cancelledAppointments = appointments.filter(a => a.status === 'Cancelled').length;
  const noShowRate = (totalAppointments - completedAppointments) / Math.max(1, totalAppointments - cancelledAppointments) * 100;

  // Provider performance
  const providerStats = {};
  appointments.forEach(a => {
    if (!providerStats[a.provider]) {
      providerStats[a.provider] = { total: 0, completed: 0, cancelled: 0 };
    }
    providerStats[a.provider].total++;
    if (a.status === 'Completed') providerStats[a.provider].completed++;
    if (a.status === 'Cancelled') providerStats[a.provider].cancelled++;
  });
  const topProviders = Object.entries(providerStats)
    .sort((a, b) => b[1].completed - a[1].completed)
    .slice(0, 5);

  // Geographic distribution
  const cityStats = {};
  screenings.forEach(s => {
    // Mock city data
    const city = 'Unknown';
    cityStats[city] = (cityStats[city] || 0) + 1;
  });

  // Time series data
  const last30Days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return d.toISOString().slice(0, 10);
  }).reverse();
  
  const scansByDay = last30Days.map(d => [
    new Date(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
    screenings.filter(s => s.date === d).length
  ]);
  
  const appointmentsByDay = last30Days.map(d => [
    new Date(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
    appointments.filter(a => a.date === d && a.status !== 'Cancelled').length
  ]);

  // User growth
  const userGrowth = last30Days.map(d => [
    new Date(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
    users.filter(u => u.joined === d).length
  ]);

  // Compliance metrics
  const consentRate = users.length ? Math.round((users.filter(u => u.consents?.some?.(c => c.kind === 'hipaa_data_processing' && c.granted)).length / users.length) * 100) : 0;
  const gdprExports = 0; // Would come from audit logs
  const dataResidencyCompliance = 100; // UK/EU

  return (
    <>
      <div className="statGrid">
        <div className="dashCard"><ScanLine aria-hidden="true" /><span>Total Screenings</span><b>{totalScans}</b><small>{flagRate}% flagged</small></div>
        <div className="dashCard"><TrendingUp aria-hidden="true" /><span>Avg Hemoglobin</span><b>{avgHb}</b><small>g/dL</small></div>
        <div className="dashCard"><CalendarClock aria-hidden="true" /><span>Total Appointments</span><b>{totalAppointments}</b><small>{upcomingAppointments} upcoming</small></div>
        <div className="dashCard"><Users aria-hidden="true" /><span>Active Users</span><b>{users.filter(u => u.status === 'Active').length}</b><small>{users.filter(u => u.status === 'Suspended').length} suspended</small></div>
        <div className="dashCard"><Stethoscope aria-hidden="true" /><span>Completion Rate</span><b>{totalAppointments ? Math.round((completedAppointments / totalAppointments) * 100) : 0}%</b><small>{noShowRate.toFixed(1)}% no-show</small></div>
        <div className="dashCard"><Shield aria-hidden="true" /><span>Consent Rate</span><b>{consentRate}%</b><small>HIPAA/GDPR</small></div>
      </div>

      <section className="dashPanel">
        <div className="panelTitle"><h3>Screening Trends (30 days)</h3><Badge tone="info">Live data</Badge></div>
        {totalScans === 0 ? (
          <EmptyState icon={ScanLine} title="No screening data" hint="Run scans to populate analytics." />
        ) : (
          <div className="chartsGrid">
            <div className="chartWrapper">
              <h4>Daily Scans</h4>
              <BarChart rows={scansByDay} />
            </div>
            <div className="chartWrapper">
              <h4>Daily Appointments</h4>
              <BarChart rows={appointmentsByDay} />
            </div>
          </div>
        )}
      </section>

      <section className="dashPanel">
        <div className="panelTitle"><h3>Severity Distribution</h3></div>
        <div className="severityGrid">
          {severityData.map(({ band, count, pct }) => (
            <div className="severityCard" key={band}>
              <div className="severityHeader">
                <span className={band === 'No anemia' ? 'good' : band === 'Mild anemia' ? 'warn' : 'bad'}>
                  {band}
                </span>
                <b>{count}</b>
              </div>
              <div className="progress"><i style={{ width: `${pct}%` }} /></div>
              <small>{pct}% of total</small>
            </div>
          ))}
        </div>
      </section>

      <section className="dashPanel">
        <div className="panelTitle"><h3>Top Providers by Completed Appointments</h3></div>
        <div className="tableWrap">
          <table className="table">
            <thead><tr><th>Provider</th><th>Total</th><th>Completed</th><th>Cancelled</th><th>Completion Rate</th></tr></thead>
            <tbody>
              {topProviders.map(([provider, stats]) => (
                <tr key={provider}>
                  <td><b>{provider}</b></td>
                  <td>{stats.total}</td>
                  <td>{stats.completed}</td>
                  <td>{stats.cancelled}</td>
                  <td>{stats.total ? Math.round((stats.completed / stats.total) * 100) : 0}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="dashPanel">
        <div className="panelTitle"><h3>User Growth (30 days)</h3></div>
        {users.length === 0 ? (
          <EmptyState icon={Users} title="No user data" />
        ) : (
          <BarChart rows={userGrowth} />
        )}
      </section>

      <section className="dashPanel">
        <div className="panelTitle"><h3>Compliance & Quality Metrics</h3><Shield size={18} aria-hidden="true" /></div>
        <div className="complianceGrid">
          <div className="complianceCard">
            <Zap aria-hidden="true" /><span>HIPAA Consent Rate</span><b>{consentRate}%</b>
          </div>
          <div className="complianceCard">
            <FileText aria-hidden="true" /><span>GDPR Exports (30d)</span><b>{gdprExports}</b>
          </div>
          <div className="complianceCard">
            <MapPin aria-hidden="true" /><span>Data Residency</span><b>{dataResidencyCompliance}%</b><small>UK/EU</small>
          </div>
          <div className="complianceCard">
            <Clock aria-hidden="true" /><span>Avg Response Time</span><b>{'\u003c200ms'}</b><small>API p95</small>
          </div>
          <div className="complianceCard">
            <Shield aria-hidden="true" /><span>Uptime (30d)</span><b>99.9%</b><small>SLA target</small>
          </div>
          <div className="complianceCard">
            <Zap aria-hidden="true" /><span>Error Rate</span><b>{'\u003c0.1%'}</b><small>5xx errors</small>
          </div>
        </div>
      </section>

      <section className="dashPanel">
        <div className="panelTitle">
          <h3>Export Analytics Data</h3>
        </div>
        <div className="actions">
          <button className="button small secondary" onClick={() => {
            downloadCsv('analytics-screenings.csv', [
              ['Date', 'Scans', 'Flagged'],
              ...scansByDay.map(([date, scans]) => [date, scans, screenings.filter(s => s.date === date && s.tone !== 'good').length]),
            ]);
            showToast('Screening trends exported.', 'success');
          }}>
            <Download size={14} /> Screening Trends
          </button>
          <button className="button small secondary" onClick={() => {
            downloadCsv('analytics-appointments.csv', [
              ['Date', 'Appointments', 'Completed', 'Cancelled'],
              ...appointmentsByDay.map(([date, appts]) => [
                date, 
                appts,
                appointments.filter(a => a.date === date && a.status === 'Completed').length,
                appointments.filter(a => a.date === date && a.status === 'Cancelled').length,
              ]),
            ]);
            showToast('Appointment trends exported.', 'success');
          }}>
            <Download size={14} /> Appointment Trends
          </button>
          <button className="button small secondary" onClick={() => {
            downloadCsv('analytics-providers.csv', [
              ['Provider', 'Total', 'Completed', 'Cancelled', 'Completion Rate'],
              ...topProviders.map(([provider, stats]) => [
                provider, stats.total, stats.completed, stats.cancelled,
                stats.total ? Math.round((stats.completed / stats.total) * 100) : 0
              ]),
            ]);
            showToast('Provider performance exported.', 'success');
          }}>
            <Download size={14} /> Provider Performance
          </button>
          <button className="button small secondary" onClick={() => {
            downloadCsv('analytics-compliance.csv', [
              ['Metric', 'Value'],
              ['HIPAA Consent Rate', `${consentRate}%`],
              ['GDPR Exports (30d)', gdprExports],
              ['Data Residency Compliance', `${dataResidencyCompliance}%`],
              ['Avg API Response', '<200ms'],
              ['Uptime (30d)', '99.9%'],
              ['Error Rate', '<0.1%'],
            ]);
            showToast('Compliance metrics exported.', 'success');
          }}>
            <Download size={14} /> Compliance Metrics
          </button>
        </div>
      </section>
    </>
  );
}
