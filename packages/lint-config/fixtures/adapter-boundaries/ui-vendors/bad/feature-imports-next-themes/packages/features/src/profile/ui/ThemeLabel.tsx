import { useTheme } from 'next-themes';

export const ThemeLabel = () => <span>{useTheme().theme}</span>;
