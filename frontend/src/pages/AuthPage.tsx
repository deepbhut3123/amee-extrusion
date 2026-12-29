import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { api, json } from '../api';
import { message } from '../access';
import type { CurrentUser } from '../types';
import BrandLogo from '../components/BrandLogo';
import ToastMessage from '../components/ToastMessage';

export default function AuthPage({ mode, onSuccess }: { mode: 'login' | 'register'; onSuccess: (user: CurrentUser) => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const result = await api<{ user: CurrentUser }>(`/auth/${mode}`, json({ name: name.trim(), email: email.trim(), password }));
      onSuccess(result.user);
    } catch (reason) { setError(message(reason)); }
    finally { setBusy(false); }
  }

  return <main className="auth-layout">
    <ToastMessage message={error} tone="error" onDismiss={() => setError('')} />
    <section className="auth-intro">
      <div className="auth-brand"><BrandLogo /></div>
      <div className="intro-copy"><span className="eyebrow">AMEE EXTRUSION LLP · VADODARA</span><h1>Precision aluminium for every industry.</h1><p>We manufacture collapsible tubes and custom extrusion profiles for pharmaceutical, cosmetic, food, and industrial applications across India.</p><div className="intro-capabilities"><span>Collapsible tubes</span><span>Custom profiles</span><span>Printed packaging tubes</span></div></div>
      <div className="intro-footer"><span>Made in Gujarat. Delivered nationwide.</span><a href="https://www.ameeextrusion.in/" target="_blank" rel="noreferrer">Visit our website ↗</a></div>
    </section>
    <section className="auth-main"><div className="auth-card"><span className="eyebrow">WELCOME</span><h2>{mode === 'login' ? 'Sign in' : 'Create an account'}</h2><p className="subtle">{mode === 'login' ? 'Enter your account details to continue.' : 'The first account becomes the administrator. Later registrations use the basic User role.'}</p>
      <form onSubmit={submit}>
        {mode === 'register' && <label>Full name<input autoComplete="name" required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" /></label>}
        <label>Email address<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" /></label>
        <label>Password<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></label>
        <button className="button primary full" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Register'}</button>
      </form>
      <p className="switch-mode">{mode === 'login' ? 'New here?' : 'Already have an account?'} <Link to={mode === 'login' ? '/register' : '/login'}>{mode === 'login' ? 'Create an account' : 'Sign in'}</Link></p>
    </div></section>
  </main>;
}
