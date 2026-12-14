import { createContext, useContext } from 'react';

/** True while a detail view covers the overview: rotating modules hold still behind it. */
export const CoveredContext = createContext(false);
export const useCovered = () => useContext(CoveredContext);
