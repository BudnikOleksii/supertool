import { toast } from '@supertool/ui/src/components/toast';

export function useDeleteTransaction() {
  return {
    onDelete: async () => {
      await Promise.resolve();
      toast.success('Deleted');
    },
  };
}
