'use client';

import type { FC } from 'react';

import { useLocale, useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { LocaleCode } from '@supertool/config/src/i18n/locales';
import { checkIsLocaleCode, LOCALE_CODE_LIST } from '@supertool/config/src/i18n/locales';
import { Button } from '@supertool/ui/src/button/Button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@supertool/ui/src/dropdown-menu/DropdownMenu';

import { THEME_OPTION_LIST } from '../../../model/theme-option';
import { useThemeRadio } from './use-theme-radio';

interface Props {
  userName: string;
  onLocaleChange: (locale: LocaleCode) => void;
  onOpenSettings: (() => void) | undefined;
  onSignOut: () => void;
}

export const UserMenu: FC<Props> = ({ userName, onLocaleChange, onOpenSettings, onSignOut }) => {
  const translate = useTranslations(I18N_NAMESPACE.appFrame);
  const { selectedTheme, onThemeChange } = useThemeRadio();
  const locale = useLocale();

  const handleLocaleSelect = (value: string) => {
    if (!checkIsLocaleCode(value)) {
      return;
    }

    onLocaleChange(value);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost">{userName}</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{translate('themeSwitcher.label')}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={selectedTheme} onValueChange={onThemeChange}>
          {THEME_OPTION_LIST.map((themeOption) => (
            <DropdownMenuRadioItem key={themeOption} value={themeOption}>
              {translate(`themeSwitcher.${themeOption}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>

        <DropdownMenuSeparator />

        <DropdownMenuLabel>{translate('localeSwitcher.label')}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={locale} onValueChange={handleLocaleSelect}>
          {LOCALE_CODE_LIST.map((localeCode) => (
            <DropdownMenuRadioItem key={localeCode} value={localeCode}>
              {translate(`localeSwitcher.${localeCode}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>

        <DropdownMenuSeparator />

        {onOpenSettings !== undefined && (
          <DropdownMenuItem
            onSelect={() => {
              onOpenSettings();
            }}
          >
            {translate('userMenu.settings')}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={() => {
            onSignOut();
          }}
        >
          {translate('userMenu.signOut')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
