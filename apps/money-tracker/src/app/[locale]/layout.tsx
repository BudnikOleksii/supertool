// oxlint-disable new-cap
import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { ThemeProvider } from 'next-themes';
import { Poppins } from 'next/font/google';

import { PortsProvider } from '@supertool/app-shell/src/providers/PortsProvider';
import { routing } from '@supertool/lib/src/i18n-navigation/routing';
import '@supertool/ui/src/styles/index.scss';

import { fetchProfile } from '../../actions/fetch-profile';
import { AppShellSection } from './AppShellSection';
import styles from './layout.module.scss';

const poppins = Poppins({
  subsets: ['latin'],
  variable: '--default-font-family',
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
});

interface Props extends PropsWithChildren {
  params: Promise<{ locale: string }>;
}

export const generateStaticParams = () => routing.locales.map((locale) => ({ locale }));

const LocaleLayout: FC<Props> = async (props) => {
  const params = await props.params;
  const { children } = props;

  setRequestLocale(params.locale);

  const profile = await fetchProfile();
  const userName = profile !== null && profile.onboardingCompleted ? profile.name : undefined;

  return (
    <html lang={params.locale} suppressHydrationWarning>
      <body className={poppins.variable}>
        <div className={styles.root}>
          <NextIntlClientProvider>
            <ThemeProvider attribute="data-theme" defaultTheme="system" enableSystem>
              <PortsProvider>
                <AppShellSection userName={userName}>{children}</AppShellSection>
              </PortsProvider>
            </ThemeProvider>
          </NextIntlClientProvider>
        </div>
      </body>
    </html>
  );
};

export default LocaleLayout;
