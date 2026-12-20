import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/server/supabase';

// Arrivo da: conferma email, link "password dimenticata", login Google.
const allowedNext = new Set(['/', '/profilo', '/la-mia-fiera', '/admin', '/registrazione-completata', '/reset-password']);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const requested = url.searchParams.get('next') ?? '/';
  const next = allowedNext.has(requested) ? requested : '/';

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  return NextResponse.redirect(new URL('/auth/error', url.origin));
}
