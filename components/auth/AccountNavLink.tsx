import Link from 'next/link';
import { UserIcon } from '@/components/ui/Icon';
import { site } from '@/content/site';
import { getViewer } from '@/lib/auth';

/** The header's account link for signed-out visitors (and while the session streams in). */
export function SignedOutAccountLink() {
  return (
    <Link
      href="/logowanie"
      className="inline-flex items-center gap-2 text-sm text-foreground-muted transition-colors duration-200 hover:text-foreground"
    >
      <UserIcon />
      <span className="sr-only lg:not-sr-only">{site.account.label}</span>
    </Link>
  );
}

/**
 * Header account link. Signed in: brass initial + "Strefa ucznia" (Nicole: "Panel admina"), to
 * /panel (/admin), so the visitor sees they're signed in and where it leads, on every page.
 * Reads the session, so it sits in <Suspense>.
 * `mobile`: the copy beside the menu button on phones (nothing when signed out — the menu has it).
 */
export async function AccountNavLink({ mobile = false }: { mobile?: boolean }) {
  const viewer = await getViewer();
  if (!viewer) return mobile ? null : <SignedOutAccountLink />;

  const name = viewer.name?.trim().split(/\s+/)[0] || viewer.email.split('@')[0];
  const admin = viewer.role === 'admin';

  const label = admin ? 'Panel admina' : site.account.label;

  return (
    <Link
      href={admin ? '/admin' : '/panel'}
      aria-label={`${label} — zalogowano jako ${name}`}
      title={`Zalogowano jako ${name} (${viewer.email})`}
      className={`inline-flex h-10 animate-fade items-center gap-2 rounded-full border border-border bg-surface p-1 text-sm whitespace-nowrap text-foreground transition-[border-color,scale] duration-200 hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent active:scale-97 ${
        mobile ? 'pr-3.5 md:hidden' : 'lg:pr-3.5'
      }`}
    >
      <span
        aria-hidden
        className="grid size-8 shrink-0 place-items-center rounded-full bg-accent font-serif text-lg leading-none text-background italic"
      >
        {name.charAt(0).toUpperCase()}
      </span>
      {/* Tablets: the initial only — the header has no room for the words there. */}
      <span aria-hidden className={mobile ? undefined : 'hidden lg:inline'}>
        {label}
      </span>
    </Link>
  );
}
