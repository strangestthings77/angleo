'use client';

import { useState, useTransition } from 'react';
import { CheckIcon, CopyIcon, MailIcon, RepeatIcon } from '@/components/ui/Icon';
import type { StudentInvite } from '@/lib/invites';
import { renewInvite } from '@/lib/invite-actions';

const dateFormat = new Intl.DateTimeFormat('pl-PL', {
  day: 'numeric',
  month: 'long',
  timeZone: 'Europe/Warsaw',
});

const button =
  'inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition-[background-color,border-color,scale] duration-200 ease-out active:scale-97 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent disabled:opacity-60';
const primary = `${button} bg-foreground text-background hover:bg-foreground/85`;
const secondary = `${button} border border-foreground/20 bg-surface text-foreground hover:border-foreground/50`;

/** The e-mail Nicole sends from her own mail app ("Wyślij e-mailem"). */
function mailto(name: string | null, url: string) {
  const first = name?.trim().split(/\s+/)[0];
  const subject = 'Twoje konto w strefie ucznia Angleo';
  const body = [
    `Cześć${first ? ` ${first}` : ''}!`,
    '',
    'Założyłam Ci konto w strefie ucznia Angleo — czekają tam już materiały z naszych lekcji.',
    '',
    'Kliknij link i załóż konto — wystarczy e-mail i hasło:',
    url,
    '',
    'Później logujesz się na www.angleo.pl/logowanie tym e-mailem i hasłem.',
    '',
    'Do zobaczenia na lekcji!',
    'Nicole',
  ].join('\n');
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * Student page, for accounts Nicole created: the one-time link where the student sets a
 * password — copy it, send it by e-mail, or make a new one (the old one stops working).
 */
export function InviteLink({
  studentId,
  name,
  invite,
}: {
  studentId: string;
  name: string | null;
  invite: StudentInvite;
}) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string>();
  const [renewing, startRenew] = useTransition();
  const expired = invite.state === 'expired';

  async function copy() {
    try {
      await navigator.clipboard.writeText(invite.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Nie udało się skopiować — zaznacz link i skopiuj ręcznie.');
    }
  }

  function renew() {
    startRenew(async () => {
      const result = await renewInvite(studentId);
      setError(result.error);
    });
  }

  return (
    <section
      aria-labelledby="invite-heading"
      className={`flex w-full max-w-2xl flex-col gap-4 rounded-3xl border p-5 sm:p-6 ${
        expired ? 'border-danger/30 bg-danger/5' : 'border-warning/60 bg-warning/10'
      }`}
    >
      <div className="flex flex-col gap-1">
        <h2 id="invite-heading" className="text-sm font-semibold text-foreground">
          {expired ? 'Link dla ucznia wygasł' : 'Konto czeka na ucznia'}
        </h2>
        <p className="text-sm text-foreground-muted">
          {expired
            ? 'Utwórz nowy link i wyślij go uczniowi.'
            : `Wyślij mu ten link — założy z niego konto (e-mail i hasło) i od razu zobaczy wszystko, co dla niego przygotujesz. Link działa raz, do ${dateFormat.format(new Date(invite.expiresAt))}.`}
        </p>
      </div>

      {!expired && (
        <input
          readOnly
          value={invite.url}
          aria-label="Link dla ucznia"
          onFocus={(e) => e.currentTarget.select()}
          className="h-11 w-full truncate rounded-xl border border-border bg-surface px-4 text-sm text-foreground focus:border-foreground focus:outline-none"
        />
      )}

      <div className="flex flex-wrap gap-2">
        {!expired && (
          <>
            <button type="button" onClick={copy} className={primary}>
              {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
              {copied ? 'Skopiowano' : 'Kopiuj link'}
            </button>
            <a href={mailto(name, invite.url)} className={secondary}>
              <MailIcon size={16} />
              Wyślij e-mailem
            </a>
          </>
        )}
        <button
          type="button"
          onClick={renew}
          disabled={renewing}
          className={expired ? primary : secondary}
        >
          <RepeatIcon size={16} />
          {renewing ? 'Tworzę…' : 'Nowy link'}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
