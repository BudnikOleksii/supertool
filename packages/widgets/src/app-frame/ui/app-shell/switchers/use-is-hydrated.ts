import { useSyncExternalStore } from 'react';

const unsubscribe = () => {};
const subscribe = () => unsubscribe;
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export const useIsHydrated = (): boolean =>
  useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
