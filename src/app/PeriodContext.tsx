import { createContext, useContext, useState, type ReactNode } from 'react';
import type { UiPeriod } from '../domain/types';

const PeriodContext = createContext<{ period: UiPeriod; setPeriod: (p: UiPeriod) => void }>({
  period: '30d',
  setPeriod: () => {},
});

/** Period shared by Evolução and Métricas (memory only). */
export function PeriodProvider({ children }: { children: ReactNode }) {
  const [period, setPeriod] = useState<UiPeriod>('30d');
  return <PeriodContext.Provider value={{ period, setPeriod }}>{children}</PeriodContext.Provider>;
}
export const usePeriod = () => useContext(PeriodContext);
