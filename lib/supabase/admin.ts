import 'server-only';
import { createClient } from '@supabase/supabase-js';

/**
 * Supabase with the secret key — bypasses RLS and can manage auth users. Server only, and only
 * after the caller is checked (requireAdmin) or the action is scoped by an invite token.
 * `null` when SUPABASE_SECRET_KEY isn't set (then creating students is unavailable).
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
