import type { ReactNode } from 'react';

const icon = (paths: ReactNode) => function Icon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths}</svg>
  );
};
export const Search = icon(<><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></>);
export const Plus = icon(<path d="M12 5v14M5 12h14" />);
export const Bell = icon(<><path d="M6 10a6 6 0 0 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7Z" /><path d="M10 20.5h4" /></>);
export const Home = icon(<path d="M4 20V11C4 6.5 7.5 4 12 4s8 2.500 8 7v9M9 20v-7a3 3 0 0 1 6 0v7" />);
export const Lock = icon(<><rect x="5" y="11" width="14" height="9" rx="1.500" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>);
export const Play = icon(<path d="M8 5.500v13l10.500-6.500Z" fill="currentColor" />);
export const Close = icon(<path d="m6 6 12 12M18 6 6 18" />);
export const Check = icon(<path d="m5 12.500 4.500 4.500L19 7.500" />);
export const Person = icon(<><circle cx="12" cy="8.500" r="4" /><path d="M4.500 20.500c1-4 4-6 7.500-6s6.500 2 7.500 6" /></>);
export const Heart = ({ filled = false, size = 22 }: { filled?: boolean; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20.500C6 16.500 3.500 13 3.500 9.300 3.500 6.500 5.600 4.500 8 4.500c1.700 0 3.100.9 4 2.400.9-1.500 2.300-2.400 4-2.400 2.400 0 4.500 2 4.500 4.800 0 3.700-2.500 7.200-8.500 11.200Z" />
  </svg>
);
/** Two walls of twigs with one blue find between them. */
export const Logo = ({ size = 34 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" strokeWidth="5" strokeLinecap="round" aria-hidden="true">
    <g stroke="var(--straw)"><path d="M8 56C5 36 9 19 21 7M18 56c-2-17 1-30 9-41M56 56c3-20-1-37-13-49M46 56c2-17-1-30-9-41" /></g>
    <circle cx="32" cy="48" r="8" fill="var(--cobalt)" />
  </svg>
);
