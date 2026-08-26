import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Activity, UserPlus } from 'lucide-react';
import { useAuth, ROLE_HOME } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Field, Spinner } from '../components/ui.jsx';

const ROLES = ['patient', 'doctor', 'admin'];

export default function Register() {
  const nav = useNavigate();
  const location = useLocation();
  const { register } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState({ name: '', email: location.state?.email || '', password: '', confirm: '', role: 'patient', terms: false });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((x) => ({ ...x, [k]: '' }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = 'Full name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = 'Enter a valid email.';
    if (form.password.length < 8) errs.password = 'Use at least 8 characters.';
    if (form.confirm !== form.password) errs.confirm = "Passwords don't match.";
    if (!form.terms) errs.terms = 'Please accept the Terms to continue.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      const user = await register(form.name, form.email, form.password, form.role);
      showToast(`Account created — welcome, ${user.name.split(' ')[0]}!`, 'success');
      nav(ROLE_HOME[user.role], { replace: true });
    } catch (err) {
      setErrors((prev) => ({ ...prev, email: err.message }));
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="authWrap">
      <div className="authCard wide">
        <Link className="brand authBrand" to="/"><span><Activity size={20} /></span>MediLink</Link>
        <h1>Create your account</h1>
        <p>Pick your role — your workspace adapts automatically.</p>

        <form onSubmit={submit} noValidate>
          <Field id="rg-name" label="Full name" value={form.name} onChange={set('name')} error={errors.name} placeholder="Jordan Smith" />
          <Field id="rg-email" label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} placeholder="you@clinic.com" />
          <div className="twoCol">
            <Field id="rg-pass" label="Password" type="password" value={form.password} onChange={set('password')}
              error={errors.password} hint="Min 8 characters" autoComplete="new-password" />
            <Field id="rg-confirm" label="Confirm password" type="password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
          </div>

          <fieldset className="slotGroup">
            <legend>I am a…</legend>
            <div className="radioRow" role="radiogroup" aria-label="Account role">
              {ROLES.map((r) => (
                <button type="button" key={r} className={`chip ${form.role === r ? 'active' : ''}`}
                  onClick={() => setForm((f) => ({ ...f, role: r }))} aria-pressed={form.role === r}>
                  {r[0].toUpperCase() + r.slice(1)}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="checkLine">
            <input type="checkbox" checked={form.terms} onChange={set('terms')} aria-invalid={!!errors.terms} />
            <span>I agree to the <Link to="/terms">Terms of Service</Link> and <Link to="/privacy">Privacy Policy</Link></span>
          </label>
          {errors.terms && <p className="fieldError" role="alert">{errors.terms}</p>}

          {busy
            ? <Spinner label="Creating your account…" />
            : <button className="button full" type="submit"><UserPlus size={16} /> Create account</button>}
        </form>

        <div className="authLinks"><span>Already registered?</span><Link to="/login">Sign in</Link></div>
      </div>
    </section>
  );
}
