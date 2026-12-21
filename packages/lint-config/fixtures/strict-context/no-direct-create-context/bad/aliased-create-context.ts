import { createContext as makeContext } from 'react';

export const ThemeContext = makeContext<string | null>(null);
