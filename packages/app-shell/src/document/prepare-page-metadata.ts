import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';

export interface PageMetadataProps {
  params: Promise<{ locale: string }>;
}

type GenerateMetadata = (props: PageMetadataProps) => Promise<Metadata>;

const TITLE_SEPARATOR = ' — ';

export const preparePageMetadata =
  (titleKey: string): GenerateMetadata =>
  async ({ params }) => {
    const { locale } = await params;
    const translate = await getTranslations({ locale });

    return { title: translate(titleKey) };
  };

export const prepareToolMetadata =
  (nameKey: string): GenerateMetadata =>
  async ({ params }) => {
    const { locale } = await params;
    const translate = await getTranslations({ locale });
    const toolName = translate(nameKey);

    return { title: { default: toolName, template: `%s${TITLE_SEPARATOR}${toolName}` } };
  };
