import { profile } from '@portfolio/content';
import { HomeLink, NavLinks } from './nav-links';
import { Container } from './ui';

export function SiteHeader() {
  const github = profile.links.find((l) => l.label === 'GitHub')?.href ?? null;
  return (
    <header>
      <Container className="flex items-baseline justify-between gap-6 pt-8 pb-4 sm:pt-10">
        <HomeLink />
        <nav aria-label="Main">
          <NavLinks github={github} />
        </nav>
      </Container>
    </header>
  );
}
