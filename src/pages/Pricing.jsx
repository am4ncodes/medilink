import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Minus, ShieldCheck, RefreshCcw, Sparkles, CheckCircle2 } from 'lucide-react';
import { plans, compareRows, ANNUAL_DISCOUNT } from '../data/pricing.js';
import { PageHero, Modal, Field, Badge, Spinner, cx } from '../components/ui.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { isEmail, api } from '../utils.js';
import { apiPost, isApiOnline } from '../api.js';

export default function Pricing() {
  const nav = useNavigate();
  const { showToast } = useToast();
  const { user } = useAuth();
  const [annual, setAnnual] = useState(true);
  const [checkout, setCheckout] = useState(null); // plan being purchased
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [stage, setStage] = useState('form'); // form | paying | done
  const [serverUrl, setServerUrl] = useState('');

  const priceOf = (p) => (annual ? Math.round(p.monthly * (1 - ANNUAL_DISCOUNT)) : p.monthly);

  const openCheckout = (plan) => {
    setCheckout(plan);
    setStage('form');
    setEmail('');
    setError('');
    if (plan.id === 'enterprise') {
      showToast('Enterprise plans are custom-quoted — our team will reach out after you submit.', 'info');
    }
  };

  const pay = async () => {
    if (!isEmail(email)) return setError('Enter a valid email for the receipt and account invite.');
    setError('');
    setStage('paying');
    try {
      // Prefer real backend checkout when online + authenticated
      if (isApiOnline() !== false && user) {
        const res = await apiPost('/billing/checkout', { plan: checkout.id });
        if (res && !res.error && res.url) {
          if (res.mode === 'mock') {
            await api(null, 800);
            setStage('done');
            showToast(`${checkout.name} plan activated (mock — no charge).`, 'success');
            return;
          }
          setServerUrl(res.url);
          window.location.href = res.url;
          return;
        }
        if (res && res.error) throw new Error(res.error);
      }
      await api(null, 1100);
      setStage('done');
      showToast(`${checkout.name} plan activated for ${email.trim()}`, 'success');
    } catch (e) {
      setError(e.message || 'Checkout failed. Please try again.');
      setStage('form');
      showToast(e.message || 'Checkout failed', 'error');
    }
  };

  return (
    <>
      <PageHero
        eyebrow="Pricing"
        title="Plans designed around the way care organizations grow."
        lead="Start with core access and scheduling, then add clinical, interoperability and enterprise capabilities. Cancel anytime."
        crumbs={[['Home', '/'], ['Pricing', '/pricing']]}
      />

      <section className="section pricingSection">
        {/* Monthly / annual toggle */}
        <div className="priceToggle" role="group" aria-label="Billing period">
          <span className={cx(!annual && 'on')}>Monthly</span>
          <button
            className={cx('switch', annual && 'on')}
            onClick={() => setAnnual((a) => !a)}
            aria-pressed={annual}
            aria-label="Toggle annual billing"
          >
            <i />
          </button>
          <span className={cx(annual && 'on')}>
            Annual <Badge tone="good">Save {Math.round(ANNUAL_DISCOUNT * 100)}%</Badge>
          </span>
        </div>

        <div className="priceGrid">
          {plans.map((p) => (
            <article key={p.id} className={cx('priceCard', p.popular && 'popular')}>
              {p.popular && <span className="popBadge"><Sparkles size={13} /> Most popular</span>}
              <h2>{p.name}</h2>
              <p className="tagline">{p.tagline}</p>
              <div className="priceLine">
                <b>${priceOf(p)}</b>
                <span>/ provider / mo{annual && p.monthly > 0 ? ', billed annually' : ''}</span>
              </div>
              {annual && p.monthly > 0 && (
                <small className="saveNote">Billed ${priceOf(p) * 12} yearly — save ${p.monthly - priceOf(p)}/mo</small>
              )}
              <ul>
                {p.features.map((f) => <li key={f}><Check size={15} aria-hidden="true" />{f}</li>)}
              </ul>
              <button
                className={cx('button full', !p.popular && 'secondary')}
                onClick={() => (p.id === 'enterprise' ? openCheckout(p) : openCheckout(p))}
              >
                {p.cta}
              </button>
            </article>
          ))}
        </div>

        <div className="trustRow">
          <span><ShieldCheck size={16} /> HIPAA-ready with signed BAA</span>
          <span><RefreshCcw size={16} /> Cancel or switch anytime</span>
          <span><CheckCircle2 size={16} /> 99.9% uptime SLA on paid tiers</span>
        </div>

        {/* Feature comparison */}
        <h2 className="compareTitle">Full feature comparison</h2>
        <div className="tableWrap" role="region" aria-label="Plan comparison table" tabIndex={0}>
          <table className="table">
            <thead>
              <tr><th>Capability</th>{plans.map((p) => <th key={p.id}>{p.name}</th>)}</tr>
            </thead>
            <tbody>
              {compareRows.map((row) => (
                <tr key={row[0]}>
                  <td>{row[0]}</td>
                  {row.slice(1).map((cell, i) => (
                    <td key={i}>{cell === '✓' ? <Check size={15} className="yes" aria-label="Included" /> : cell === '—' ? <Minus size={14} className="no" aria-label="Not included" /> : cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="actions" style={{ justifyContent: 'center', marginTop: '2.5rem' }}>
          <Link className="button secondary" to="/contact">Questions? Talk to sales</Link>
        </div>
      </section>

      {/* Checkout modal: swap `pay()` body for a real payment intent + webhook confirmation */}
      <Modal open={!!checkout} onClose={() => setCheckout(null)} title={stage === 'done' ? "You're all set" : `${checkout?.name} plan`}>
        {stage !== 'done' ? (
          <>
            <div className="orderSummary">
              <div><span>{checkout?.name}</span><b>${checkout && priceOf(checkout)}/mo</b></div>
              <div><span>Billing period</span><b>{annual ? 'Annual (17% off)' : 'Monthly'}</b></div>
              <div><span>Due today</span><b>{checkout?.monthly === 0 ? '$0' : `$${checkout && priceOf(checkout) * (annual ? 12 : 1)}`}</b></div>
            </div>
            <Field
              id="checkout-email" label="Work email"
              type="email" value={email}
              onChange={(e) => { setEmail(e.target.value); if (error) setError(''); }}
              placeholder="you@clinic.com" error={error}
            />
            {stage === 'paying' ? (
              <Spinner label="Contacting payment processor…" />
            ) : (
              <button className="button full" onClick={pay}>
                {checkout?.monthly === 0 ? 'Create free account' : `Pay $${checkout && priceOf(checkout) * (annual ? 12 : 1)}`}
              </button>
            )}
            <p className="notice">Demo checkout — no card is charged. Production integrates Stripe/Billing API server-side.</p>
          </>
        ) : (
          <div className="successBox">
            <CheckCircle2 size={44} aria-hidden="true" />
            <h3>Welcome to MediLink!</h3>
            <p>A receipt and account invite were sent to <b>{email}</b>.</p>
            <div className="actions">
              <button className="button" onClick={() => { setCheckout(null); nav('/register', { state: { email } }); }}>
                Create your password
              </button>
              <Link className="button secondary" to="/">Back to home</Link>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
