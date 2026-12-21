import { createNavigation } from 'next-intl/navigation';
import { defineRouting } from 'next-intl/routing';

export const { Link, redirect } = createNavigation(
  defineRouting({ locales: ['en'], defaultLocale: 'en' }),
);
