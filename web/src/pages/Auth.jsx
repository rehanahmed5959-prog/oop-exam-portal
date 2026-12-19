import { useState } from 'react';
import { api } from '../api.js';
import { Mark } from '../components/common.jsx';

export default function AuthPage({ onAuthed }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ username: '', password: '', confirm: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const registering = mode === 'register';

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (registering && form.password !== form.confirm) { setError('The two passwords do not match.'); return; }
    setBusy(true);
    try {
      const r = await api(registering ? '/auth/register' : '/auth/login', { method: 'POST', body: { username: form.username.trim(), password: form.password } });
      onAuthed(r.user);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const field = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <div className="auth">
      <section className="intro">
        <h1>Prepare for the C++ OOP final under exam conditions.</h1>
        <p>Write and run real C++ against marked test cases, practise UML and FURPS+ theory, and sit timed mock papers built from the lab syllabus.</p>
        <div className="sample" aria-label="Example of marked feedback">
          <div className="row between" style={{ alignItems: 'center' }}>
            <div>
              <div style={{ fontFamily: 'var(--serif)', fontWeight: 600 }}>Wallet with custom exceptions</div>
              <div className="xs muted">Exception handling · Programming</div>
            </div>
            <Mark score={11} max={14} label="Example mark: 11 out of 14" />
          </div>
          <ul className="criteria small">
            <li><span className="tick" aria-hidden="true">✓</span><div>Custom exception derives from std::exception</div><span className="pts">2/2</span></li>
            <li><span className="cross" aria-hidden="true">✗</span><div>Catch blocks ordered from most to least specific<div className="detail">The base-class handler hides the derived one.</div></div><span className="pts">0/2</span></li>
          </ul>
        </div>
      </section>
      <form onSubmit={submit} noValidate>
        <h2>{registering ? 'Create your account' : 'Sign in'}</h2>
        <p className="muted small">{registering ? 'Your progress, attempts and exam results are saved to this account.' : 'Continue where you left off.'}</p>
        <div className="field">
          <label htmlFor="u">Username</label>
          <input id="u" type="text" autoComplete="username" required minLength={3} maxLength={32} {...field('username')} />
          {registering && <div className="hint">3–32 characters: letters, digits, dot, dash or underscore.</div>}
        </div>
        <div className="field">
          <label htmlFor="p">Password</label>
          <input id="p" type="password" autoComplete={registering ? 'new-password' : 'current-password'} required minLength={8} maxLength={128} {...field('password')} />
          {registering && <div className="hint">At least 8 characters.</div>}
        </div>
        {registering && (
          <div className="field">
            <label htmlFor="c">Confirm password</label>
            <input id="c" type="password" autoComplete="new-password" required {...field('confirm')} />
          </div>
        )}
        {error && <div className="notice error" role="alert" style={{ marginBottom: 14 }}>{error}</div>}
        <button className="btn" type="submit" disabled={busy || !form.username || !form.password} style={{ width: '100%', justifyContent: 'center' }}>
          {busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}
        </button>
        <p className="small" style={{ marginTop: 16 }}>
          {registering ? 'Already have an account? ' : 'New here? '}
          <button type="button" className="linklike" onClick={() => { setMode(registering ? 'login' : 'register'); setError(null); }}>
            {registering ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      </form>
    </div>
  );
}
