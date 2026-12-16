import type { ReactElement, ReactNode } from "react";

/** The client's v10 Dr. Talk icons (paths copied from the mockup), 24 px grid. */
function Icon({ children }: { children: ReactNode }): ReactElement {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {children}
    </svg>
  );
}

export const DsPeople = () => (
  <Icon>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2 20a7 7 0 0 1 14 0m0-14a3.5 3.5 0 0 1 0 6m2 3c2 1 3 3 3 5" />
  </Icon>
);
export const DsPhoto = () => (
  <Icon>
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <circle cx="8" cy="9" r="1.5" />
    <path d="m4 17 5-5 3 3 3-5 5 6" />
  </Icon>
);
export const DsVideo = () => (
  <Icon>
    <rect x="2.5" y="5" width="19" height="14" rx="3" />
    <path d="m10 9 5 3-5 3Z" />
  </Icon>
);
export const DsPoll = () => (
  <Icon>
    <path d="M4 4v16h17M8 16v-5m5 5V6m5 10V9" />
  </Icon>
);
export const DsLock = () => (
  <Icon>
    <rect x="4" y="10" width="16" height="11" rx="2" />
    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
  </Icon>
);
export const DsSearch = () => (
  <Icon>
    <circle cx="10" cy="10" r="6" />
    <path d="m15 15 5 5" />
  </Icon>
);
export const DsSave = () => (
  <Icon>
    <path d="M6 3h12v18l-6-4-6 4Z" />
  </Icon>
);
export const DsSliders = () => (
  <Icon>
    <path d="M3 7h18M5 16h14" />
    <circle cx="9" cy="7" r="2" />
    <circle cx="15" cy="16" r="2" />
  </Icon>
);
export const DsHeart = () => (
  <Icon>
    <path d="M20.8 5.7a5 5 0 0 0-6.9 0L12 7.6l-1.9-1.9a5 5 0 0 0-6.9 7L12 21l8.8-8.3a5 5 0 0 0 0-7Z" />
  </Icon>
);
export const DsComment = () => (
  <Icon>
    <path d="M4 4h16v12H9l-5 4Z" />
  </Icon>
);
export const DsShare = () => (
  <Icon>
    <path d="m14 3 7 7-7 7v-5c-5 0-9 2-11 7 0-8 4-12 11-12Z" />
  </Icon>
);
export const DsCheck = () => (
  <Icon>
    <path d="m5 12 4 4 10-10" />
  </Icon>
);

/**
 * The verified-doctor badge: a white tick on the orange seal (v10's
 * `.ds-verified`). `label` is read out by screen readers.
 */
export const VerifiedBadge = ({ label, large = false }: { label: string; large?: boolean }) => (
  <span
    className={large ? "ds-verified ds-verified-lg" : "ds-verified"}
    role="img"
    aria-label={label}
    title={label}
  >
    <DsCheck />
  </span>
);
