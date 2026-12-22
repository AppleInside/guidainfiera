'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import type { AuthError } from '@supabase/supabase-js';
import { getSupabase } from '@/lib/supabase/client';
import { Link, useLocation } from '@/lib/router';
import './auth-forms.css';

// Tolerant on purpose: "true", "TRUE", " true", "\"true\"" or "1" typed in the Vercel dashboard all count.
const googleEnabled = ['true', '1', 'yes', 'si', 'sì'].includes(
  (process.env.NEXT_PUBLIC_AUTH_GOOGLE ?? '').trim().replace(/^["']|["']$/g, '').trim().toLowerCase(),
);

function messageFor(error: AuthError | Error | null): string {
  if (!error) return '';
  const code = 'code' in error ? error.code : undefined;
  switch (code) {
    case 'invalid_credentials': return 'Email o password non corretti.';
    case 'email_not_confirmed': return 'Conferma prima l’email: apri il link che ti abbiamo inviato.';
    case 'user_already_exists':
    case 'email_exists': return 'Esiste già un profilo con questa email. Accedi.';
    case 'weak_password': return 'Password troppo debole: usa almeno 8 caratteri.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit': return 'Troppi tentativi ravvicinati. Riprova tra qualche minuto.';
    case 'same_password': return 'La nuova password deve essere diversa da quella attuale.';
    case 'validation_failed': return 'Controlla i dati inseriti.';
    case 'provider_disabled': return 'Questo metodo di accesso non è attivo.';
    default: return 'Operazione non riuscita. Riprova tra poco.';
  }
}

const callbackUrl = (next: string) =>
  `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="auth-card">
      <img className="auth-logo" src="/guidainfiera-mark.svg" alt="" width={40} height={40} />
      <h1 className="auth-title">{title}</h1>
      {subtitle && <p className="auth-subtitle">{subtitle}</p>}
      {children}
    </div>
  );
}

function GoogleButton({ next }: { next: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!googleEnabled) return null;
  const onClick = async () => {
    setBusy(true); setError('');
    const { error: err } = await getSupabase().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callbackUrl(next) },
    });
    if (err) { setError(messageFor(err)); setBusy(false); }
  };
  return (
    <>
      <button type="button" className="auth-btn auth-btn-google" onClick={() => void onClick()} disabled={busy}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
        Continua con Google
      </button>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <div className="auth-divider"><span>oppure</span></div>
    </>
  );
}

export function SignInForm({ destination, allowSignUp, returnToList }: { destination: string; allowSignUp: boolean; returnToList: boolean }) {
  const [, navigate] = useLocation();
  const [mode, setMode] = useState<'signin' | 'forgot'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    const supabase = getSupabase();
    if (mode === 'forgot') {
      const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: callbackUrl('/reset-password') });
      setBusy(false);
      if (err) setError(messageFor(err));
      else setNotice('Se l’email è registrata, riceverai a breve un link per scegliere una nuova password.');
      return;
    }
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (err) { setError(messageFor(err)); setBusy(false); return; }
    navigate(destination, { replace: true });
  };

  if (mode === 'forgot') {
    return (
      <AuthCard title="Recupera la password" subtitle="Ti invieremo un link per sceglierne una nuova.">
        <form className="auth-form" onSubmit={(e) => void onSubmit(e)}>
          <label className="auth-field">Email
            <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          {notice && <p className="auth-notice" role="status">{notice}</p>}
          <button className="auth-btn auth-btn-primary" type="submit" disabled={busy}>{busy ? 'Invio…' : 'Invia il link'}</button>
        </form>
        <button type="button" className="auth-link-button" onClick={() => { setMode('signin'); setError(''); setNotice(''); }}>Torna all’accesso</button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Accedi a Guida in Fiera" subtitle="Ritrova le tue liste su ogni dispositivo.">
      <GoogleButton next={destination} />
      <form className="auth-form" onSubmit={(e) => void onSubmit(e)}>
        <label className="auth-field">Email
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-sign-in-email" />
        </label>
        <label className="auth-field">Password
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} data-testid="input-sign-in-password" />
        </label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-btn auth-btn-primary" type="submit" disabled={busy} data-testid="button-sign-in">{busy ? 'Accesso…' : 'Accedi'}</button>
      </form>
      <button type="button" className="auth-link-button" onClick={() => { setMode('forgot'); setError(''); }}>Password dimenticata?</button>
      {allowSignUp && (
        <p className="auth-footer">Non hai un profilo? <Link href={`/sign-up${returnToList ? '?return=la-mia-fiera' : ''}`}>Registrati</Link></p>
      )}
    </AuthCard>
  );
}

export function SignUpForm({ returnToList }: { returnToList: boolean }) {
  const [, navigate] = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < 8) { setError('La password deve avere almeno 8 caratteri.'); return; }
    setBusy(true); setError('');
    const { data, error: err } = await getSupabase().auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: callbackUrl('/registrazione-completata') },
    });
    setBusy(false);
    if (err) { setError(messageFor(err)); return; }
    if (data.session) navigate('/registrazione-completata', { replace: true });
    else setSentTo(email.trim());
  };

  if (sentTo) {
    return (
      <AuthCard title="Controlla la tua email" subtitle={`Abbiamo inviato un link di conferma a ${sentTo}. Aprilo per attivare il profilo.`}>
        <p className="auth-footer">Non trovi l’email? Guarda anche nello spam.</p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Crea un profilo" subtitle="Per sincronizzare visitati, preferiti e assaggi.">
      <GoogleButton next="/registrazione-completata" />
      <form className="auth-form" onSubmit={(e) => void onSubmit(e)}>
        <label className="auth-field">Email
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-sign-up-email" />
        </label>
        <label className="auth-field">Password
          <input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} data-testid="input-sign-up-password" />
          <span className="auth-hint">Almeno 8 caratteri</span>
        </label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-btn auth-btn-primary" type="submit" disabled={busy} data-testid="button-sign-up">{busy ? 'Registrazione…' : 'Crea il profilo'}</button>
      </form>
      <p className="auth-footer">Hai già un profilo? <Link href={`/sign-in${returnToList ? '?return=la-mia-fiera' : ''}`}>Accedi</Link></p>
    </AuthCard>
  );
}

export function ResetPasswordForm() {
  const [, navigate] = useLocation();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < 8) { setError('La password deve avere almeno 8 caratteri.'); return; }
    setBusy(true); setError('');
    const { error: err } = await getSupabase().auth.updateUser({ password });
    setBusy(false);
    if (err) {
      setError(err.code === 'session_not_found' || err.name === 'AuthSessionMissingError'
        ? 'Il link è scaduto o non è valido. Richiedine uno nuovo da “Password dimenticata?”.'
        : messageFor(err));
      return;
    }
    navigate('/profilo', { replace: true });
  };

  return (
    <AuthCard title="Scegli una nuova password">
      <form className="auth-form" onSubmit={(e) => void onSubmit(e)}>
        <label className="auth-field">Nuova password
          <input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
          <span className="auth-hint">Almeno 8 caratteri</span>
        </label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-btn auth-btn-primary" type="submit" disabled={busy}>{busy ? 'Salvataggio…' : 'Salva la password'}</button>
      </form>
    </AuthCard>
  );
}

export function AuthErrorCard() {
  return (
    <AuthCard title="Link non valido" subtitle="Il link è scaduto o è già stato usato.">
      <Link className="auth-btn auth-btn-primary" href="/sign-in">Vai all’accesso</Link>
    </AuthCard>
  );
}
