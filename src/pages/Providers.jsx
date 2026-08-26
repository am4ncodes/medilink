import React, { useMemo, useState } from 'react';
import { MapPin, Search, CalendarPlus, Video } from 'lucide-react';
import { providers as ALL_PROVIDERS, SPECIALTIES, initialsOf } from '../data/providers.js';
import { useData } from '../context/DataContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PageHero, Modal, Field, Stars, Badge, EmptyState, Spinner, cx } from '../components/ui.jsx';
import { api, cx as _cx, fmtDate, nextDays, slotsFor } from '../utils.js';

const SORTS = {
  Rating: (a, b) => b.rating - a.rating,
  'Price: low to high': (a, b) => a.price - b.price,
  Name: (a, b) => a.name.localeCompare(b.name),
  Experience: (a, b) => parseInt(b.exp) - parseInt(a.exp),
};

export default function Providers() {
  const [q, setQ] = useState('');
  const [spec, setSpec] = useState('All');
  const [sort, setSort] = useState('Rating');
  const [selected, setSelected] = useState(null);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return ALL_PROVIDERS
      .filter((p) =>
        (spec === 'All' || p.specialty === spec) &&
        (!needle || p.name.toLowerCase().includes(needle) || p.specialty.toLowerCase().includes(needle) || p.city.toLowerCase().includes(needle))
      )
      .sort(SORTS[sort]);
  }, [q, spec, sort]);

  return (
    <>
      <PageHero
        eyebrow="Provider directory"
        title="Find the right care, book in under a minute."
        lead="Search verified providers, compare ratings and availability, and reserve a slot instantly."
        crumbs={[['Home', '/'], ['Providers', '/providers']]}
      >
        <label className="searchInline wide" htmlFor="prov-q">
          <Search size={16} aria-hidden="true" />
          <input id="prov-q" value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name, specialty or city…" aria-label="Search providers" />
        </label>
      </PageHero>

      <section className="section">
        {/* Filters + sort */}
        <div className="filterBar">
          <div className="chipsRow" role="group" aria-label="Specialty filter">
            {SPECIALTIES.map((s) => (
              <button key={s} className={cx('chip', spec === s && 'active')} onClick={() => setSpec(s)}
                aria-pressed={spec === s}>
                {s}
              </button>
            ))}
          </div>
          <Field id="prov-sort" label="" as="select" value={sort} onChange={(e) => setSort(e.target.value)}
            options={Object.keys(SORTS)} aria-label="Sort providers" />
        </div>
        <p className="tabSummary" role="status">{list.length} provider{list.length !== 1 && 's'} found</p>

        {list.length === 0 ? (
          <EmptyState title={`No providers match "${q || spec}"`} hint="Try a broader specialty or clear the search.">
            <button className="button small secondary" onClick={() => { setQ(''); setSpec('All'); }}>Clear filters</button>
          </EmptyState>
        ) : (
          <div className="providerGrid">
            {list.map((p) => (
              <article className="providerCard" key={p.id}>
                <div className="avatar lg">{initialsOf(p.name)}</div>
                <h2>{p.name}</h2>
                <small>{p.specialty} · {p.exp}</small>
                <div className="ratingLine"><Stars value={p.rating} /><span>{p.rating} ({p.reviewsCount})</span></div>
                <span className="city"><MapPin size={13} /> {p.city}</span>
                <div className="modeTags">
                  {p.modes.map((m) => <Badge key={m} tone={m === 'Video' ? 'info' : ''}>{m === 'Video' ? <><Video size={11} /> Telehealth</> : m}</Badge>)}
                </div>
                <div className="cardFoot">
                  <b>${p.price}<span>/visit</span></b>
                  <button className="button small" onClick={() => setSelected(p)}>View & book</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {selected && (
        <ProviderModal provider={selected} onClose={() => setSelected(null)} />
      )}
    </>
  );
}

// ── Detail modal: profile, live availability, booking, reviews ─────
function ProviderModal({ provider: p, onClose }) {
  const { addAppointment } = useData();
  const { showToast } = useToast();
  const days = useMemo(() => nextDays(5), []);
  const [dateIdx, setDateIdx] = useState(0);
  const [time, setTime] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [booking, setBooking] = useState(false);
  const [reviews, setReviews] = useState(p.reviews);
  const [revStars, setRevStars] = useState(5);
  const [revText, setRevText] = useState('');

  const date = days[dateIdx].iso;
  const slots = slotsFor(p.id, date);

  const book = async () => {
    if (!time) return setError('Select a time slot to continue.');
    setError('');
    setBooking(true);
    try {
      const appt = await addAppointment({
        title: reason.trim() ? reason.trim().slice(0, 40) : `${p.specialty} consultation`,
        providerId: p.id, provider: p.name, specialty: p.specialty, date, time,
        mode: p.modes.includes('Video') ? 'Video visit' : 'In-person',
      });
      setBooking(false);
      showToast(`Booked with ${p.name}, ${fmtDate(date)} at ${time}. Confirmation email + SMS sent.`, 'success');
      onClose(appt);
    } catch (e) {
      setBooking(false);
      setError(e.message || 'Booking failed. Try another slot.');
      showToast(e.message || 'Booking failed', 'error');
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (revText.trim().length < 5) { showToast('Please write at least a few words.', 'error'); return; }
    await api(null, 400); // POST /api/providers/:id/reviews (moderated)
    setReviews((r) => [{ by: 'You', stars: revStars, text: revText.trim() }, ...r]);
    setRevText('');
    showToast('Thanks! Your review was published.', 'success');
  };

  return (
    <Modal open onClose={onClose} wide title={`${p.name} — ${p.specialty}`}>
      <div className="providerDetail">
        <div className="pdInfo">
          <div className="avatar lg big">{initialsOf(p.name)}</div>
          <div className="ratingLine"><Stars value={p.rating} /><span>{p.rating} · {reviews.length} reviews shown</span></div>
          <p>{p.bio}</p>
          <ul className="factList">
            <li><b>Experience:</b> {p.exp}</li>
            <li><b>Education:</b> {p.education.join(' · ')}</li>
            <li><b>Languages:</b> {p.languages.join(', ')}</li>
            <li><b>Visit types:</b> {p.modes.join(', ')}</li>
            <li><b>Consultation fee:</b> ${p.price}</li>
          </ul>

          <h3>Reviews</h3>
          {reviews.map((r, i) => (
            <div className="reviewItem" key={r.by + i}>
              <div className="ratingLine small"><Stars value={r.stars} /><b>{r.by}</b></div>
              <p>{r.text}</p>
            </div>
          ))}

          <form className="reviewForm" onSubmit={submitReview}>
            <Field id="rv-stars" label="Your rating" as="select" value={String(revStars)}
              onChange={(e) => setRevStars(Number(e.target.value))} options={['5', '4', '3', '2', '1']} />
            <Field id="rv-text" label="Write a review" value={revText}
              onChange={(e) => setRevText(e.target.value)} placeholder="Share your experience…" />
            <button className="button small" type="submit">Post review</button>
          </form>
        </div>

        <div className="pdBooking">
          <h3>Book a visit</h3>
          <div className="dateChips" role="group" aria-label="Choose a day">
            {days.map((d, i) => (
              <button key={d.iso} className={cx('chip dateChip', i === dateIdx && 'active')} onClick={() => { setDateIdx(i); setTime(''); }}>
                <span>{d.label}</span><b>{d.num}</b>
              </button>
            ))}
          </div>
          <div className="slotGrid" role="listbox" aria-label="Available times">
            {slots.map((s) => (
              <button key={s} role="option" aria-selected={time === s}
                className={cx('slot', time === s && 'selected')} onClick={() => { setTime(s); setError(''); }}>
                {s}
              </button>
            ))}
          </div>
          {error && <p className="fieldError" role="alert">{error}</p>}
          <Field id="bk-reason-2" label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)}
            placeholder="Briefly describe your concern" />
          {booking ? <Spinner label="Reserving your slot…" /> : (
            <button className="button full" onClick={book}><CalendarPlus size={16} /> Confirm booking</button>
          )}
          <p className="notice">Free cancellation up to 24 hours before the visit.</p>
        </div>
      </div>
    </Modal>
  );
}
