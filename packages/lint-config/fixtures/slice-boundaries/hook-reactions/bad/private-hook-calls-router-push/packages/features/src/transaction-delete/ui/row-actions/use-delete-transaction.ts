import { useRouter } from 'next/navigation';

export const useDeleteTransaction = () => {
  const router = useRouter();

  return {
    onDelete: async () => {
      await Promise.resolve();
      router.push('/transactions');
    },
  };
};
