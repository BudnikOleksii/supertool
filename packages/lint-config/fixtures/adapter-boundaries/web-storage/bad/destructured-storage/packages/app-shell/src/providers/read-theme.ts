const { localStorage } = window;

export const readTheme = () => localStorage.getItem('theme');
