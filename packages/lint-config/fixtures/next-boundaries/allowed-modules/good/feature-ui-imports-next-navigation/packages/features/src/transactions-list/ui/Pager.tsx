import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

export const Pager = () => (
  <Link href={`?${useSearchParams().toString()}`}>{useTranslations('pager')('next')}</Link>
);
