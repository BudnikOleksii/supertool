import type { Metadata } from 'next';
import type { FC } from 'react';

import { getTranslations, setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { fetchProfile } from '@supertool/entities/src/session/api/fetch-profile';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';
import { LandingScreen } from '@supertool/surfaces/src/landing/ui/LandingScreen';

interface Props {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = async (props: Props): Promise<Metadata> => {
  const { locale } = await props.params;

  const translate = await getTranslations({ locale, namespace: I18N_NAMESPACE.landingSurface });

  return {
    title: translate('metadata.title'),
    description: translate('metadata.description'),
  };
};

const HomePage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  const { backendApi } = await getServerPorts();
  const profile = await fetchProfile(backendApi.users);

  if (profile !== null) {
    redirect({ href: ROUTES.dashboard, locale });
  }

  return <LandingScreen />;
};

export default HomePage;
