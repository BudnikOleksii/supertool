import type { FC, PropsWithChildren } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { AppDocument } from '@supertool/app-shell/src/document/AppDocument';
import { prepareToolMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { AppFrame } from '@supertool/app-shell/src/frame/AppFrame';
import { loadRootLayout } from '@supertool/app-shell/src/page-loaders/load-root-layout';
import { LOCALE_CODE_LIST } from '@supertool/config/src/i18n/locales';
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

  const { profile, toolUrlMap } = await loadRootLayout();

  return (
    <AppDocument locale={locale}>
      <AppFrame
        tool={TOOL_CONFIG}
        profile={profile}
        toolUrlMap={toolUrlMap}
        landingFooter={LANDING_FOOTER}
      >
        {children}
      </AppFrame>
    </AppDocument>
  );
};

export default LocaleLayout;
