import type { RenderResult } from '@testing-library/react';
import type { ReactNode } from 'react';

import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

const MESSAGES = {
  onboarding: {
    currencyLabel: 'Currency',
    currencyPlaceholder: 'Select a currency',
    currencySearchLabel: 'Search currencies',
    currencyEmptyMessage: 'No currencies found',
    continueButton: 'Continue',
    useDefaultsButton: 'Use default categories',
    defaultsResultTitle: 'Default categories added',
    defaultsResultTopLevel: '{count, plural, one {# category} other {# categories}}',
    defaultsResultChildren: '{count, plural, one {# subcategory} other {# subcategories}}',
    orDivider: 'or',
    importSectionLabel: 'Import transactions from a file',
    importResultTitle: 'Import complete',
    importResultInserted: 'Transactions imported: {count}',
    importResultSkipped: 'Duplicates skipped: {count}',
    importResultCategoriesCreated: 'Categories created: {count}',
    importResultSubcategoriesCreated: 'Subcategories created: {count}',
    skipButton: 'Skip for now',
    errors: {
      currencyRequired: 'Choose a currency to continue.',
      CONFLICT: 'Some of these categories already exist.',
      UNKNOWN: 'Something went wrong. Please try again.',
    },
  },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};

export const renderWithMessages = (ui: ReactNode): RenderResult =>
  render(ui, {
    wrapper: ({ children }) => (
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        {children}
      </NextIntlClientProvider>
    ),
  });
