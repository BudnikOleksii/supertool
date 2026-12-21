import { create } from 'zustand';

const useScreenStore = create(() => ({ open: false }));

export const TransactionsScreen = () => <span>{String(useScreenStore.getState().open)}</span>;
