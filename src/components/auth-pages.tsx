'use client';

import { ChevronLeft } from 'lucide-react';
import { SignInForm, SignUpForm } from '@/components/auth-forms';
import { TopStrip } from '@/components/top-strip';
import { Link } from '@/lib/router';

/** Way out of the login/sign-up pages: back to La mia fiera if that is where you came from, otherwise to the guide. */
function AuthBackLink() {
  return (
    <Link className="back-link" href="/la-mia-fiera" data-testid="link-auth-back">
      <ChevronLeft size={22} strokeWidth={2.2} aria-hidden="true" />
      <span>Torna alla guida</span>
    </Link>
  );
}

export function SignInPage() {
  const params = new URLSearchParams(window.location.search);
  const admin = params.get('admin') === '1';
  const returnToList = !admin && params.get('return') === 'la-mia-fiera';
  const destination = admin ? '/admin' : returnToList ? '/la-mia-fiera' : '/profilo';
  return (
    <div className="auth-page">
      <TopStrip />
      <AuthBackLink />
      <SignInForm destination={destination} allowSignUp={!admin} returnToList={returnToList} />
      <p className="auth-privacy-note">L’account è facoltativo e serve a sincronizzare le tue liste. <Link href="/privacy">Informativa privacy</Link></p>
    </div>
  );
}

export function SignUpPage() {
  const returnToList = new URLSearchParams(window.location.search).get('return') === 'la-mia-fiera';
  return (
    <div className="auth-page">
      <TopStrip />
      <AuthBackLink />
      <SignUpForm returnToList={returnToList} />
      <p className="auth-privacy-note">Registrandoti richiedi il profilo per sincronizzare le tue liste, non acconsenti alle statistiche. <Link href="/privacy">Informativa privacy</Link></p>
    </div>
  );
}
