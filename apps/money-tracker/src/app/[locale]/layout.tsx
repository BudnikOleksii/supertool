// oxlint-disable new-cap
import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { ThemeProvider } from 'next-themes';
import { Poppins } from 'next/font/google';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { PortsProvider } from '@supertool/app-shell/src/providers/PortsProvider';
import { fetchProfile } from '@supertool/entities/src/session/api/fetch-profile';
import { routing } from '@supertool/lib/src/i18n-navigation/routing';
import { LandingFooter } from '@supertool/surfaces/src/landing/ui/LandingFooter';
import '@supertool/ui/src/styles/index.scss';

import { AppShellSection } from './AppShellSection';
import styles from './layout.module.scss';

const poppins = Poppins({
  subsets: ['latin'],
  variable: '--default-font-family',
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
});

const LANDING_FOOTER = <LandingFooter />;

interface Props extends PropsWithChildren {
  params: Promise<{ locale: string }>;
}

export const generateStaticParams = () => routing.locales.map((locale) => ({ locale }));

const LocaleLayout: FC<Props> = async (props) => {
  const params = await props.params;
  const { children } = props;

  setRequestLocale(params.locale);

  const { backendApi } = await getServerPorts();
  const profile = await fetchProfile(backendApi.users);
  const userName = profile !== null && profile.onboardingCompleted ? profile.name : undefined;

  return (
    <html lang={params.locale} suppressHydrationWarning>
      <body className={poppins.variable}>
        <div className={styles.root}>
          <NextIntlClientProvider>
            <ThemeProvider attribute="data-theme" defaultTheme="system" enableSystem>
              <PortsProvider>
                <AppShellSection
                  isSignedIn={profile !== null}
                  userName={userName}
                  landingFooter={profile === null ? LANDING_FOOTER : undefined}
                >
                  {children}
                </AppShellSection>
              </PortsProvider>
            </ThemeProvider>
          </NextIntlClientProvider>
        </div>
      </body>
    </html>
  );
};

export default LocaleLayout;
