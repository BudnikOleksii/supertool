import { create } from 'zustand';

export const useSelectionStore = create(() => ({ idList: [] as string[] }));
