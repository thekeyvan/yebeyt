import type { ReactNode } from "react";

const Stroke = ({ size, width, className, children }: { size: number; width: number; className?: string; children: ReactNode }) => (
  <svg aria-hidden="true" className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

export const AppleIcon = () => (
  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
    <path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.2-1.7-3-1.9-3.6-1.9-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.8-1.7 0-3.2 1-4.1 2.5-1.8 3-.5 7.5 1.2 10 .8 1.2 1.8 2.6 3.1 2.5 1.3 0 1.7-.8 3.3-.8 1.5 0 1.9.8 3.3.8 1.4 0 2.2-1.2 3-2.4.9-1.4 1.3-2.8 1.3-2.8s-2.6-1-2.5-4.3zM14 5.4c.7-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.5 2.8-1.3z" />
  </svg>
);

export const GlobeIcon = () => (
  <Stroke size={20} width={2}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z" />
  </Stroke>
);

export const SearchIcon = ({ size = 18 }: { size?: number }) => (
  <Stroke size={size} width={2.3}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </Stroke>
);

export const MenuIcon = () => (
  <Stroke size={20} width={2.4}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Stroke>
);

/** An arrow towards the reading direction's end, drawn pointing left (the site is right to left). */
export const ChevronIcon = () => (
  <Stroke size={16} width={2.6} className="s-chevron">
    <path d="M15 5l-7 7 7 7" />
  </Stroke>
);

export const DownIcon = () => (
  <Stroke size={16} width={2.6}>
    <path d="M6 9l6 6 6-6" />
  </Stroke>
);
