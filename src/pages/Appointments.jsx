import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Video, MapPin, CalendarClock, Ban, CalendarPlus, Download,
  MailCheck, RefreshCcw, CheckCircle2, XCircle,
} from 'lucide-react';
import { useData } from '../context/DataContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PageHero, Tabs, Badge, Modal, Field, EmptyState, Spinner, cx } from '../components/ui.jsx';
import { api, cx as _cx, downloadIcs, downloadCsv, fmtDate, nextDays, slotsFor, todayISO } from '../utils.js';

const TABS = ['Upcoming', 'Past', 'Cancelled'];

export default function Appointments() {
  const { appointments, cancelAppointment, rescheduleAppointment } = useData();
  const { showToast } = useToast();
  const [tab, setTab] = useState('Upcoming');
  const [resched, setResched] = useState(null);   // appointment being rescheduled
  const [cancelId, setCancelId] = useState(null); // appointment pending cancel confirm
  const [log, setLog] = useState([]);             // confirmation audit trail

  const today = todayISO();

  const buckets = useMemo(() => ({
    Upcoming: appointments.filter((a) => a.status !== 'Cancelled' && a.status !== 'Completed' && a.date >= today)
      .sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time)),
    Past: appointments.filter((a) => a.status === 'Completed' || (a.date < today && a.status !== 'Cancelled'))
      .sort((x, y) => y.date.localeCompare(x.date)),
    Cancelled: appointments.filter((a) => a.status === 'Cancelled'),
  }), [appointments, today]);

  const notify = (msg) => {
    setLog((l) => [`Email + SMS sent — ${msg}`, ...l].slice(0, 6));
  };

  const doCancel = async () => {
    try {
      await cancelAppointment(cancelId);
      const appt = appointments.find((a) => a.id === cancelId);
      showToast(`"${appt?.title}" was cancelled. Refund issued if applicable.`, 'success');
      notify(`cancellation confirmed for "${appt?.title}"`);
      setCancelId(null);
    } catch (e) {
      showToast(e.message || 'Failed to cancel', 'error');
    }
  };

  return (
    <>
      <PageHero
        eyebrow="Appointments"
        title="Your visits, fully under your control."
        lead="Schedule, reschedule or cancel with instant email and SMS confirmation — plus one-click calendar sync."
        crumbs={[['Home', '/'], ['Patients', '/patients'], ['Appointments', '/appointments']]}
      />

      <section className="section">
        <Tabs tabs={TABS} active={tab} onChange={setTab} />
        <p className="tabSummary" role="status">{buckets[tab].length} appointment{buckets[tab].length !== 1 && 's'}</p>

        {buckets[tab].length === 0 ? (
          <EmptyState icon={CalendarClock} title={`No ${tab.toLowerCase()} appointments`} hint="Booked visits appear here instantly.">
            <Link className="button small" to="/providers">Find a provider</Link>
          </EmptyState>
        ) : (
          <div className="apptList">
            {buckets[tab].map((a) => (
              <article className={cx('apptCard', a.status === 'Cancelled' && 'muted')} key={a.id}>
                <div className="apptWhen">
                  <b>{fmtDate(a.date)}</b><span>{a.time}</span>
                </div>
                <div className="apptInfo">
                  <h3>{a.title}</h3>
                  <span>{a.provider} · {a.specialty}</span>
                  <span className="modeLine">
                    {a.mode === 'Video visit' ? <Video size={13} /> : <MapPin size={13} />}
                    {a.mode}{a.clinic ? ` · ${a.clinic}` : ''}
                  </span>
                </div>
                <div className="apptActions">
                  <Badge tone={
                    a.status === 'Confirmed' ? 'good'
                      : a.status === 'Pending' ? 'warn'
                        : a.status === 'Completed' ? 'info' : 'bad'}>{a.status}</Badge>
                  {tab === 'Upcoming' && (
                    <>
                      {a.mode === 'Video visit' && (
                        <button className="button small" onClick={() => showToast(`Joining "${a.title}" — the telehealth room opens 15 minutes prior.`, 'info')}>
                          <Video size={14} /> Join
                        </button>
                      )}
                      <button className="button small secondary" onClick={() => setResched(a)}>
                        <RefreshCcw size={14} /> Reschedule
                      </button>
                      <button className="button small danger" onClick={() => setCancelId(a.id)}>
                        <Ban size={14} /> Cancel
                      </button>
                    </>
                  )}
                  <button className="icon" aria-label={`Add ${a.title} to calendar`}
                    onClick={() => { downloadIcs(a); showToast('Calendar file downloaded — open it to sync.', 'success'); }}>
                    <Download size={15} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Confirmation / notification log */}
        <section className="dashPanel recent">
          <div className="panelTitle"><h3>Notification history</h3><MailCheck size={18} aria-hidden="true" /></div>
          {log.length === 0 ? (
            <EmptyState icon={MailCheck} title="No notifications yet" hint="Booking, reschedule and cancellation confirmations will be logged here." />
          ) : (
            log.map((entry, i) => (
              <div className="activityRow" key={i}><CheckCircle2 size={16} aria-hidden="true" /><span>{entry}</span><small>just now</small></div>
            ))
          )}
          <button
            className="button small secondary"
            style={{ marginTop: '.75rem' }}
            onClick={() => {
              downloadCsv('medilink-appointments.csv', [
                ['Title', 'Provider', 'Specialty', 'Date', 'Time', 'Mode', 'Status'],
                ...appointments.map((a) => [a.title, a.provider, a.specialty, a.date, a.time, a.mode, a.status]),
              ]);
              showToast('Exported all appointments as CSV.', 'success');
            }}
          >
            <Download size={14} /> Export all (.csv)
          </button>
        </section>
      </section>

      {/* Reschedule modal */}
      {resched && (
        <RescheduleModal
          appt={resched}
          onClose={() => setResched(null)}
          onDone={async (date, time) => {
            try {
              await rescheduleAppointment(resched.id, date, time);
              showToast(`Rescheduled "${resched.title}" to ${fmtDate(date)} at ${time}.`, 'success');
              notify(`reschedule confirmed for "${resched.title}"`);
              setResched(null);
            } catch (e) {
              showToast(e.message || 'Reschedule failed', 'error');
            }
          }}
        />
      )}

      {/* Cancel confirmation */}
      <Modal open={!!cancelId} onClose={() => setCancelId(null)} title="Cancel this appointment?">
        <p>You're about to cancel <b>"{appointments.find((a) => a.id === cancelId)?.title}"</b> with {appointments.find((a) => a.id === cancelId)?.provider}.</p>
        <div className="actions">
          <button className="button danger" onClick={doCancel}><XCircle size={15} /> Yes, cancel it</button>
          <button className="button secondary" onClick={() => setCancelId(null)}>Keep appointment</button>
        </div>
      </Modal>
    </>
  );
}

function RescheduleModal({ appt, onClose, onDone }) {
  const days = useMemo(() => nextDays(7), []);
  const [idx, setIdx] = useState(0);
  const [time, setTime] = useState('');
  const [error, setError] = useState('');
  const slots = slotsFor(appt.providerId || appt.provider, days[idx].iso);

  return (
    <Modal open onClose={onClose} title={`Reschedule "${appt.title}"`}>
      <div className="dateChips" role="group" aria-label="Choose a new day">
        {days.map((d, i) => (
          <button key={d.iso} className={cx('chip dateChip', i === idx && 'active')}
            onClick={() => { setIdx(i); setTime(''); }}>
            <span>{d.label}</span><b>{d.num}</b>
          </button>
        ))}
      </div>
      <div className="slotGrid" role="listbox" aria-label="New time slots">
        {slots.map((s) => (
          <button key={s} role="option" aria-selected={time === s}
            className={cx('slot', time === s && 'selected')} onClick={() => { setTime(s); setError(''); }}>
            {s}
          </button>
        ))}
      </div>
      {error && <p className="fieldError" role="alert">{error}</p>}
      {!time ? (
        <button className="button full" disabled>Pick a new time</button>
      ) : (
        <button className="button full" onClick={() => time && onDone(days[idx].iso, time)}>
          Confirm {fmtDate(days[idx].iso)} at {time}
        </button>
      )}
    </Modal>
  );
}
