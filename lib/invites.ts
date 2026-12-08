import 'server-only';
import { requireAdmin } from '@/lib/auth';
import { SITE_URL } from '@/lib/site-url';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

/** How long a "set your password" link works. */
export const INVITE_DAYS = 30;

export const inviteUrl = (token: string) => `${SITE_URL}/zaproszenie/${token}`;

/**
 * An account Nicole creates has no e-mail yet — Supabase needs one, so it gets a stand-in on a
 * domain that receives no mail (no e-mail is ever sent to it: the account is created confirmed).
 * The student replaces it with their own address on the invite page. Never shown in the UI.
 */
const PLACEHOLDER_DOMAIN = 'konta.angleo.pl';

export const placeholderEmail = (id: string) => `uczen-${id}@${PLACEHOLDER_DOMAIN}`;

export const isPlaceholderEmail = (email: string) =>
  email.toLowerCase().endsWith(`@${PLACEHOLDER_DOMAIN}`);

export type InviteState = 'pending' | 'expired' | 'used';

export type StudentInvite = {
  url: string;
  expiresAt: string;
  usedAt: string | null;
  state: InviteState;
};

function stateOf(row: { expires_at: string; used_at: string | null }): InviteState {
  if (row.used_at) return 'used';
  return new Date(row.expires_at).getTime() < Date.now() ? 'expired' : 'pending';
}

/** The invite link for one student (admin view), or null for students who signed up themselves. */
export async function getStudentInvite(studentId: string): Promise<StudentInvite | null> {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from('student_invites')
    .select('token, expires_at, used_at')
    .eq('student_id', studentId)
    .maybeSingle();
  if (!data) return null;
  return {
    url: inviteUrl(data.token),
    expiresAt: data.expires_at,
    usedAt: data.used_at,
    state: stateOf(data),
  };
}

/** Students still waiting to set a password (admin list badge). */
export async function getInvitedStudentIds(): Promise<Set<string>> {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from('student_invites').select('student_id').is('used_at', null);
  return new Set((data ?? []).map((row) => row.student_id));
}

export type InviteForStudent =
  | { ok: true; studentId: string; name: string | null }
  | { ok: false; reason: 'invalid' | 'expired' | 'used' | 'unavailable' };

/** The invite page: who the link is for — looked up on the server, by the token only. */
export async function findInvite(token: string): Promise<InviteForStudent> {
  const admin = createAdminClient();
  if (!admin) return { ok: false, reason: 'unavailable' };
  if (!/^[\w-]{20,64}$/.test(token)) return { ok: false, reason: 'invalid' };
  const { data } = await admin
    .from('student_invites')
    .select('student_id, expires_at, used_at, profiles (full_name)')
    .eq('token', token)
    .maybeSingle();
  if (!data) return { ok: false, reason: 'invalid' };
  const state = stateOf(data);
  if (state !== 'pending') return { ok: false, reason: state };
  const profile = Array.isArray(data.profiles) ? data.profiles[0] : data.profiles;
  if (!profile) return { ok: false, reason: 'invalid' };
  return { ok: true, studentId: data.student_id, name: profile.full_name };
}
