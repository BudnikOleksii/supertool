import { cookies } from 'next/headers';

export const ExportMenu = () => <span>{String(cookies)}</span>;
