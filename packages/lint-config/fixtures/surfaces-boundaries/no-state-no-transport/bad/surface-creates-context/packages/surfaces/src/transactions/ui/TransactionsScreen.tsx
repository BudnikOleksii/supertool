import { createContext } from 'react';

const ScreenContext = createContext(false);

export const TransactionsScreen = () => <ScreenContext.Provider value>x</ScreenContext.Provider>;
