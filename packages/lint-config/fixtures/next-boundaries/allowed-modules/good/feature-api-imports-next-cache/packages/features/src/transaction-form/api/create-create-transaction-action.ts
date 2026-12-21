import { getLocale } from 'next-intl/server';
import { revalidatePath } from 'next/cache';

export const createCreateTransactionAction = () => async () => {
  revalidatePath(`/${await getLocale()}/transactions`);
};
