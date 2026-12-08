import { createContext, useContext } from 'react';

export const ReaderContext = createContext(null);
export const useReader = () => useContext(ReaderContext);
