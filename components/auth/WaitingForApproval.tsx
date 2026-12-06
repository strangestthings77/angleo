import { Accent } from '@/components/text/Accent';
import { Text } from '@/components/text/Text';
import { Container } from '@/components/ui/Container';
import { CheckIcon } from '@/components/ui/Icon';
import { site } from '@/content/site';

/** /panel for an account that signed up itself and waits for Nicole's approval. */
export function WaitingForApproval() {
  return (
    <Container className="flex justify-center py-section">
      <div className="flex w-full max-w-xl animate-fade flex-col items-center gap-6 rounded-3xl border border-border bg-surface p-8 text-center sm:p-10">
        <span className="grid size-14 place-items-center rounded-full bg-accent/10 text-accent">
          <CheckIcon size={24} />
        </span>
        <h2 className="font-serif text-display-sm tracking-display text-foreground">
          <Accent text="Konto *założone.*" />
        </h2>
        <Text>
          Teraz tylko je zatwierdzę — zwykle trwa to krótko. Potem zobaczysz tu swoje słówka, Naukę
          i Sprawdzian. Wystarczy wrócić na tę stronę.
        </Text>
        <p className="text-sm text-foreground-muted">
          Masz pytanie?{' '}
          <a
            href={`mailto:${site.contact.email}`}
            className="font-medium text-foreground underline underline-offset-4"
          >
            Napisz do mnie
          </a>
        </p>
      </div>
    </Container>
  );
}
