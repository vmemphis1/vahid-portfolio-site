import Link from 'next/link';
import { afterTitle, PageTitle } from '@/components/title';
import { Container, delay } from '@/components/ui';

const TITLE = 'Nothing here.';

export default function NotFound() {
  return (
    <Container className="pt-20 sm:pt-28">
      <PageTitle>{TITLE}</PageTitle>
      <p className="rise mt-8 text-[19px]" style={delay(afterTitle(TITLE))}>
        <Link href="/" className="link-under text-ink-2 hover:text-ink">
          Back to the start
        </Link>
      </p>
    </Container>
  );
}
