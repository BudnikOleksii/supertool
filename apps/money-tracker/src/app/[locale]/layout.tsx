import type { FC, PropsWithChildren } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { AppDocument } from '@supertool/app-shell/src/document/AppDocument';
import { AppFrame } from '@supertool/app-shell/src/frame/AppFrame';
import { fetchProfile } from '@supertool/entities/src/session/api/fetch-profile';
import { routing } from '@supertool/lib/src/i18n-navigation/routing';
import { LandingFooter } from '@supertool/surfaces/src/landing/ui/LandingFooter';

import { NAV_ITEM_LIST } from '../../constants/nav-item-list';

const LANDING_FOOTER = <LandingFooter />;

interface Props extends PropsWithChildren {
  params: Promise<{ locale: string }>;
}

export const generateStaticParams = () => routing.locales.map((locale) => ({ locale }));

const LocaleLayout: FC<Props> = async (props) => {
  const { locale } = await props.params;
  const { children } = props;

  setRequestLocale(locale);

  const { backendApi } = await getServerPorts();
  const profile = await fetchProfile(backendApi.users);

  return (
    <AppDocument locale={locale}>
      <AppFrame profile={profile} navItems={NAV_ITEM_LIST} landingFooter={LANDING_FOOTER}>
        {children}
      </AppFrame>
    </AppDocument>
  );
};

export default LocaleLayout;
