import { useRouter } from 'next/navigation';

export const useDeleteTransactionAction = () => {
  const router = useRouter();

  return { onSuccess: () => router.push('/transactions') };
};
