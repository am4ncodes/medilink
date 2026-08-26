import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, MailCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { Field, Spinner } from '../components/ui.jsx';

export default function ForgotPassword() {
  const { requestReset } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [stage, setStage] = useState('form'); // form | sending | sent

  const submit = async (e) => {
    e.preventDefault();
    try {
      setStage('sending');
      await requestReset(email);
      setStage('sent');
    } catch (err) {
      setError(err.message);
      setStage('form');
    }
  };

  return (
    <section className="authWrap">
      <div className="authCard">
        <Link className="brand authBrand" to="/"><span><Activity size={20} /></span>MediLink</Link>

        {stage === 'sent' ? (
          <>
            <MailCheck size={40} aria-hidden="true" style={{ color: 'var(--teal)' }} />
            <h1>Check your inbox</h1>
            <p>If an account exists for <b>{email}</b>, a secure reset link valid for 30 minutes is on its way.</p>
            <div className="actions">
              <Link className="button full" to="/login">Back to sign in</Link>
            </div>
            <p className="notice">Didn't get it? Check spam or <button className="textBtn" onClick={() => setStage('form')}>use another email</button>.</p>
          </>
        ) : (
          <>
            <h1>Reset your password</h1>
            <p>Enter the email linked to your account and we'll send a secure reset link.</p>
            <form onSubmit={submit} noValidate>
              <Field id="fp-email" label="Email" type="email" value={email} autoComplete="email"
                onChange={(e) => { setEmail(e.target.value); if (error) setError(''); }}
                error={error} placeholder="you@example.com" />
              {stage === 'sending'
                ? <Spinner label="Sending reset link…" />
                : <button className="button full" type="submit">Send reset link</button>}
            </form>
            <div className="authLinks"><Link to="/login">Back to sign in</Link><Link to="/register">Create account</Link></div>
          </>
        )}
      </div>
    </section>
  );
}
