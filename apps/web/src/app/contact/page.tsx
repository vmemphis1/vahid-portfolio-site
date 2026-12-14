import type { Metadata } from 'next';
import { profile } from '@portfolio/content';
import { ContactForm } from '@/components/contact-form';
import { afterTitle, PageTitle } from '@/components/title';
import { Container, delay } from '@/components/ui';
import { config, passEnabled } from '@/lib/config';

export const metadata: Metadata = {
  title: 'Contact',
  description: `Send ${profile.name} a message.`,
  alternates: { canonical: '/contact' },
};

const TITLE = 'Get in touch';

export default function ContactPage() {
  const github = profile.links.find((l) => l.label === 'GitHub');
  const ready = Boolean(config.contactUrl && passEnabled);
  const after = afterTitle(TITLE);

  return (
    <Container className="pt-20 sm:pt-28">
      <PageTitle>{TITLE}</PageTitle>
      <div className="mt-14">
        {ready ? (
          <ContactForm start={after} />
        ) : (
          <p className="rise text-[19px] leading-relaxed text-ink-2" style={delay(after)}>
            The form is offline right now.
            {github ? (
              <>
                {' '}
                <a href={github.href} target="_blank" rel="noopener noreferrer" className="link-under text-ink">
                  GitHub
                </a>{' '}
                is the best way to reach me.
              </>
            ) : null}
          </p>
        )}
      </div>
    </Container>
  );
}
