import type { FC, PropsWithChildren } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { AppDocument } from '@supertool/app-shell/src/document/AppDocument';
import { prepareToolMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { AppFrame } from '@supertool/app-shell/src/frame/AppFrame';
import { LOCALE_CODE_LIST } from '@supertool/config/src/i18n/locales';
import { fetchProfile } from '@supertool/entities/src/session/api/fetch-profile';
import { LandingFooter } from '@supertool/surfaces/src/landing/ui/LandingFooter';

import { TOOL_CONFIG } from '../../tool.config';

const LANDING_FOOTER = <LandingFooter />;

interface Props extends PropsWithChildren {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = prepareToolMetadata(TOOL_CONFIG.nameKey);

export const generateStaticParams = () => LOCALE_CODE_LIST.map((locale) => ({ locale }));

const LocaleLayout: FC<Props> = async (props) => {
  const { locale } = await props.params;
  const { children } = props;

  setRequestLocale(locale);

  const { backendApi } = await getServerPorts();
  const profile = await fetchProfile(backendApi.users);

  return (
    <AppDocument locale={locale}>
      <AppFrame profile={profile} navItems={TOOL_CONFIG.navItems} landingFooter={LANDING_FOOTER}>
        {children}
      </AppFrame>
    </AppDocument>
  );
};

export default LocaleLayout;
