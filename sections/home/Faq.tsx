import { ContactList } from '@/components/marketing/ContactList';
import { JsonLd } from '@/components/seo/JsonLd';
import { SectionHeader } from '@/components/marketing/SectionHeader';
import { Container } from '@/components/ui/Container';
import { PlusIcon } from '@/components/ui/Icon';
import { Section } from '@/components/ui/Section';
import { site } from '@/content/site';
import { faqGraph } from '@/lib/structured-data';

/** Native <details> accordion — works without JS. */
export function Faq() {
  const { faq } = site;

  return (
    <Section id="faq">
      <JsonLd data={faqGraph(faq.items)} />
      <Container className="grid gap-14 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-20">
        <div className="flex flex-col gap-8">
          <SectionHeader eyebrow={faq.eyebrow} heading={faq.heading} lead={faq.lead} />
          <ContactList />
        </div>
        <div className="reveal divide-y divide-border border-y border-border">
          {faq.items.map((item) => (
            <details key={item.q} className="group details-animate">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-medium text-foreground [&::-webkit-details-marker]:hidden">
                {item.q}
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border text-foreground transition-transform duration-200 ease-out-soft group-open:rotate-45 motion-reduce:transition-none">
                  <PlusIcon />
                </span>
              </summary>
              <p className="max-w-2xl pb-6 text-base/7 text-foreground-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </Container>
    </Section>
  );
}
