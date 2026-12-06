import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/**
 * Landing for email links (sign-up confirmation, password reset): exchanges the code for a session.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const nextParam = searchParams.get('next') ?? '/panel';
  const next = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/panel';

  const supabase = await createClient();
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;

  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
      : { error: new Error('missing code') };

  // A broken reset link goes back to the reset form (to ask for a new one), others to sign-in.
  const failed = next === '/nowe-haslo' ? '/reset-hasla?blad=link' : '/logowanie?blad=link';
  return NextResponse.redirect(new URL(error ? failed : next, origin));
}
