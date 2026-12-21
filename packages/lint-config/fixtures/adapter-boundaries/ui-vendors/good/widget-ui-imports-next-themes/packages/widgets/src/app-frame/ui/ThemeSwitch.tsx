import { useTheme } from 'next-themes';

export const ThemeSwitch = () => (
  <button onClick={() => useTheme().setTheme('dark')} type="button" />
);
