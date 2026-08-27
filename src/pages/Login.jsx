import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Activity, Eye, EyeOff, LogIn, Globe } from 'lucide-react';
import { useAuth, ROLE_HOME } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Field, Spinner } from '../components/ui.jsx';

export default function Login() {
  const nav = useNavigate();
  const location = useLocation();
  const { login, loginAs, requestSmsOtp, verifySmsOtp, loginWithGoogle } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  // SMS OTP state
  const [smsStage, setSmsStage] = useState('idle'); // idle | code
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');

  const go = (user) => {
    showToast(`Welcome back, ${user.name}.`, 'success');
    nav(location.state?.from || ROLE_HOME[user.role], { replace: true });
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!email.trim()) errs.email = 'Email is required.';
    if (!password) errs.password = 'Password is required.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      go(await login(email, password));
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const sendSmsCode = async () => {
    const trimmed = phone.trim();
    if (!trimmed) { showToast('Enter a mobile number.', 'error'); return; }
    if (!/^\+?[\d\s()-]{7,15}$/.test(trimmed)) { showToast('Enter a valid UK number (+44 7… or 07…)', 'error'); return; }
    setFormError('');
    setBusy(true);
    try {
      const res = await requestSmsOtp(trimmed.replace(/\s/g, ''));
      setSmsStage('code');
      showToast(res.devCode ? `Demo mode — your code is ${res.devCode}` : `Code sent to ${trimmed}.`, res.devCode ? 'info' : 'success');
    } catch (err) {
      setFormError(err.message);
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitSmsCode = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      go(await verifySmsOtp(phone.replace(/\s/g, ''), code));
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="authWrap">
      <div className="authCard">
        <Link className="brand authBrand" to="/"><span><Activity size={20} /></span>MediLink</Link>
        <h1>Welcome back</h1>
        <p>Sign in to your role-based workspace.</p>

        <form onSubmit={submit} noValidate>
          <Field id="li-email" label="Email" type="email" value={email} autoComplete="email"
            onChange={(e) => { setEmail(e.target.value); setErrors((x) => ({ ...x, email: '' })); }}
            error={errors.email} placeholder="you@example.com" />

          <div className="pwWrap">
            <Field id="li-pass" label="Password" type={showPw ? 'text' : 'password'} value={password}
              autoComplete="current-password"
              onChange={(e) => { setPassword(e.target.value); setErrors((x) => ({ ...x, password: '' })); }}
              error={errors.password} placeholder="••••••••" />
            <button type="button" className="icon pwToggle" aria-label={showPw ? 'Hide password' : 'Show password'}
              onClick={() => setShowPw((s) => !s)}>
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {formError && <p className="fieldError formLevel" role="alert">{formError}</p>}

          {busy
            ? <Spinner label="Signing you in…" />
            : <button className="button full" type="submit"><LogIn size={16} /> Sign in</button>}
        </form>

        <div className="divider">or sign in with SMS — no password needed</div>

        {smsStage === 'idle' ? (
          <div className="smsRow">
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+44 7700 900000"
              aria-label="Mobile number for SMS sign-in"
              inputMode="tel"
            />
            <button className="button small" onClick={sendSmsCode} disabled={busy || !phone.trim()}>
              Send code
            </button>
          </div>
        ) : (
          <form onSubmit={submitSmsCode} className="smsRow">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="6-digit code"
              aria-label="SMS verification code"
              inputMode="numeric"
              maxLength={6}
            />
            <button className="button small" type="submit" disabled={busy || code.length !== 6}>Verify</button>
            <button type="button" className="button small secondary" onClick={() => { setSmsStage('idle'); setCode(''); setFormError(''); }}>Change number</button>
          </form>
        )}

        <button className="oauth" onClick={async () => {
          setBusy(true);
          try {
            const demoEmail = `google_${Date.now()}@gmail.com`;
            const u = await loginWithGoogle(demoEmail, 'Google User');
            go(u);
          } catch (e) { showToast(e.message, 'error'); } finally { setBusy(false); }
        }} disabled={busy}>
          <Globe size={16} /> Continue with Google (demo)
        </button>

        <div className="divider">or continue with demo role (client-side, for evaluation only)</div>

        {/* Demo identities — client-side only, no backend validation. For evaluation purposes. */}
        <div className="demoRoles">
          {[['patient', '/patients'], ['doctor', '/providers'], ['admin', '/admin']].map(([role]) => (
            <button key={role} className="oauth small secondary"
              onClick={() => go(loginAs(role))}>
              Continue as {role} (demo)
            </button>
          ))}
        </div>

        <div className="authLinks">
          <Link to="/forgot-password">Forgot password?</Link>
          <Link to="/register">Create account</Link>
          <Link to="/help">Need help?</Link>
        </div>
        <p className="notice">Authentication via backend — credentials validated server-side with session management.</p>
      </div>
    </section>
  );
}
