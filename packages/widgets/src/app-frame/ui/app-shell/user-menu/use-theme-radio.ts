'use client';

import { useTheme } from 'next-themes';

import type { ThemeOption } from '../../../model/theme-option';

import { checkIsThemeOption, THEME_OPTION } from '../../../model/theme-option';
import { useIsHydrated } from '../switchers/use-is-hydrated';

interface ThemeRadio {
  selectedTheme: ThemeOption;
  onThemeChange: (value: string) => void;
}

export const useThemeRadio = (): ThemeRadio => {
  const { theme, setTheme } = useTheme();
  const isHydrated = useIsHydrated();

  const onThemeChange = (value: string) => {
    if (!checkIsThemeOption(value)) {
      return;
    }

    setTheme(value);
  };

  const selectedTheme =
    isHydrated && theme !== undefined && checkIsThemeOption(theme) ? theme : THEME_OPTION.System;

  return { selectedTheme, onThemeChange };
};
