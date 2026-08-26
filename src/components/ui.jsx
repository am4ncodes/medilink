import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ChevronDown, Star, X, Search, Loader2 } from 'lucide-react';
import { cx } from '../utils';

export { cx };

// ── Feedback states ────────────────────────────────────────────────
export const Spinner = ({ label = 'Loading…' }) => (
  <div className="loading" role="status" aria-live="polite">
    <Loader2 className="spin" size={18} aria-hidden="true" /><span>{label}</span>
  </div>
);

export function EmptyState({ icon: Icon = Search, title = 'Nothing here yet', hint, children }) {
  return (
    <div className="emptyState big">
      <Icon aria-hidden="true" />
      <b>{title}</b>
      {hint && <span>{hint}</span>}
      {children}
    </div>
  );
}

export const Badge = ({ tone = '', children }) => <span className={`badge ${tone}`}>{children}</span>;

export const Stars = ({ value = 0 }) => (
  <span className="stars" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((i) => (
      <Star key={i} size={14} className={i <= Math.round(value) ? 'on' : ''} aria-hidden="true" />
    ))}
  </span>
);

// Lightweight SVG trend line (chronological values, oldest → newest).
export function Sparkline({ values = [], width = 280, height = 64, label }) {
  if (values.length < 2) return null;
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pt = (v, i) => [
    (i / (values.length - 1)) * (width - 12) + 6,
    height - 8 - ((v - min) / span) * (height - 20),
  ];
  const pts = values.map((v, i) => pt(v, i).join(',')).join(' ');
  const [lx, ly] = pt(values[values.length - 1], values.length - 1);
  return (
    <svg width={width} height={height} className="sparkline" role="img"
      aria-label={label || `Trend: ${values.join(' to ')}`}>
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lx} cy={ly} r="4.5" fill="currentColor" />
    </svg>
  );
}

// ── Form primitives (label + control + inline validation) ─────────
export function Field({ id, label, error, as = 'input', options = [], hint, ...rest }) {
  const Control = as;
  return (
    <div className="field">
      {label && <label htmlFor={id}>{label}</label>}
      {as === 'select' ? (
        <select id={id} aria-invalid={!!error} {...rest}>
          {options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : (
        <Control id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} {...rest} />
      )}
      {hint && !error && <p className="fieldHint">{hint}</p>}
      {error && <p id={`${id}-err`} className="fieldError" role="alert">{error}</p>}
    </div>
  );
}

// ── Navigation helpers ─────────────────────────────────────────────
export function Breadcrumbs({ trail }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      {trail.map(([label, to], i) => {
        const last = i === trail.length - 1;
        return (
          <span key={label + i}>
            {last ? (
              <span aria-current="page" className="crumbCurrent">{label}</span>
            ) : (
              <>
                <Link to={to}>{label}</Link>
                <ChevronRight size={13} aria-hidden="true" />
              </>
            )}
          </span>
        );
      })}
    </nav>
  );
}

export function PageHero({ eyebrow, title, lead, crumbs, children }) {
  return (
    <section className="pageHero">
      {crumbs && <Breadcrumbs trail={crumbs} />}
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      <p>{lead}</p>
      {children}
    </section>
  );
}

export function Tabs({ tabs, active, onChange, className }) {
  return (
    <div className={cx('tabBtns', className)} role="tablist">
      {tabs.map((t) => (
        <button
          key={t}
          role="tab"
          aria-selected={active === t}
          className={cx(active === t && 'active')}
          onClick={() => onChange(t)}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

// ── Modal (Escape-to-close, backdrop click, focus-safe) ────────────
export function Modal({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modalBackdrop" onClick={onClose} role="presentation">
      <div className={cx('modalPanel', wide)} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modalHead">
          <h2>{title}</h2>
          <button className="icon" onClick={onClose} aria-label="Close dialog"><X /></button>
        </div>
        <div className="modalBody">{children}</div>
      </div>
    </div>
  );
}
