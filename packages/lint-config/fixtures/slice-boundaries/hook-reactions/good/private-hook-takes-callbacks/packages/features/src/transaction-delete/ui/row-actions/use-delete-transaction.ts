type Callbacks = { onSuccess: () => void; onError: (code: string) => void };

export const useDeleteTransaction = ({ onSuccess, onError }: Callbacks) => ({
  onDelete: async () => {
    try {
      await Promise.resolve();
      onSuccess();
    } catch {
      onError('UNKNOWN');
    }
  },
});
