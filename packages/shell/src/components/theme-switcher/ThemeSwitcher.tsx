'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

import { I18N_NAMESPACE } from '@supertool/shared/constants/i18n-namespace';
import { Select } from '@supertool/ui/src/components/atoms/select/Select';

import { checkIsThemeOption, THEME_OPTION, THEME_OPTION_LIST } from './constants';
import styles from './ThemeSwitcher.module.scss';

export const ThemeSwitcher: FC = () => {
  const translate = useTranslations(`${I18N_NAMESPACE.navigation}.themeSwitcher`);
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- hydration guard for next-themes; useSyncExternalStore replacement is follow-up DEP-02-F2
    setMounted(true);
  }, []);

  const handleThemeChange = (value: string) => {
    if (!checkIsThemeOption(value)) {
      return;
    }

    setTheme(value);
  };

  const optionList = THEME_OPTION_LIST.map((themeOption) => ({
    value: themeOption,
    label: translate(themeOption),
  }));

  if (!mounted) {
    return (
      <span className={styles.placeholder}>
        <Select
          value={THEME_OPTION.System}
          onValueChange={handleThemeChange}
          optionList={optionList}
          ariaLabel={translate('label')}
        />
      </span>
    );
  }

  const selectedTheme = theme && checkIsThemeOption(theme) ? theme : THEME_OPTION.System;

  return (
    <Select
      value={selectedTheme}
      onValueChange={handleThemeChange}
      optionList={optionList}
      ariaLabel={translate('label')}
    />
  );
};
