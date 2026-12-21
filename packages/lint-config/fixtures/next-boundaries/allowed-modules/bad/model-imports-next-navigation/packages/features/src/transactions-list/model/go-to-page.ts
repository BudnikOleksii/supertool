import { redirect } from 'next/navigation';

export const goToPage = (page: number) => redirect(`?page=${page}`);
