import type { Metadata } from 'next';
import type { FC } from 'react';

import { getTranslations, setRequestLocale } from 'next-intl/server';

import { loadLandingPage } from '@supertool/app-shell/src/page-loaders/load-landing-page';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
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

  await loadLandingPage({ locale });

  return <LandingScreen />;
};

export default HomePage;
