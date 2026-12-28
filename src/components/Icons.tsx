import React from 'react';

export const DimFleetLogo: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 32 32"
    fill="none"
    className={className}
    role="img"
    aria-label="DimFleet logo"
  >
    <path
      d="M3 8V4.5C3 3.67 3.67 3 4.5 3H8M24 3H27.5C28.33 3 29 3.67 29 4.5V8M29 24V27.5C29 28.33 28.33 29 27.5 29H24M8 29H4.5C3.67 29 3 28.33 3 27.5V24"
      stroke="#B87A40"
      strokeWidth="1.75"
      strokeLinecap="round"
    />
    <path
      d="M16 6.5L25 11.5V20.5L16 25.5L7 20.5V11.5L16 6.5Z"
      fill="#FBF5EE"
      stroke="#0F172A"
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
    <path
      d="M16 10.5L21 13.3V18.7L16 21.5L11 18.7V13.3L16 10.5Z"
      fill="#1D4ED8"
      fillOpacity="0.16"
      stroke="#1D4ED8"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <path
      d="M7 11.5L16 16.5L25 11.5M16 16.5V25.5"
      stroke="#0F172A"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <circle cx="16" cy="16.5" r="1.4" fill="#B87A40" />
  </svg>
);

export const IconAlertTriangle: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path
      d="M8 1.75L14.5 13.25H1.5L8 1.75Z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path d="M8 6V9.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <circle cx="8" cy="11.4" r="0.85" fill="currentColor" />
  </svg>
);

export const IconDiamond: React.FC<{ className?: string }> = ({ className = 'w-3 h-3' }) => (
  <svg viewBox="0 0 12 12" fill="none" className={className} aria-hidden="true">
    <path d="M6 1L11 6L6 11L1 6L6 1Z" fill="currentColor" />
  </svg>
);

export const IconCheck: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M3 8.5L6.5 12L13 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconUpload: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M8 10.5V2.5M8 2.5L4.75 5.75M8 2.5L11.25 5.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M2.5 11.5V12.5C2.5 13.05 2.95 13.5 3.5 13.5H12.5C13.05 13.5 13.5 13.05 13.5 12.5V11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const IconDownload: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M8 2.5V10.5M8 10.5L4.75 7.25M8 10.5L11.25 7.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M2.5 11.5V12.5C2.5 13.05 2.95 13.5 3.5 13.5H12.5C13.05 13.5 13.5 13.05 13.5 12.5V11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const IconLink: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path
      d="M6.5 9.5L9.5 6.5M5.2 7.2L3.8 8.6C2.7 9.7 2.7 11.5 3.8 12.6C4.9 13.7 6.7 13.7 7.8 12.6L9.2 11.2M10.8 8.8L12.2 7.4C13.3 6.3 13.3 4.5 12.2 3.4C11.1 2.3 9.3 2.3 8.2 3.4L6.8 4.8"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

export const IconTrash: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M2.5 4.25H13.5M5.75 4.25V2.75C5.75 2.34 6.09 2 6.5 2H9.5C9.91 2 10.25 2.34 10.25 2.75V4.25M4 4.25L4.7 13C4.74 13.56 5.2 14 5.76 14H10.24C10.8 14 11.26 13.56 11.3 13L12 4.25" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconPrinter: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M4.5 6V2.5H11.5V6M4.5 11.5H3C2.45 11.5 2 11.05 2 10.5V7C2 6.45 2.45 6 3 6H13C13.55 6 14 6.45 14 7V10.5C14 11.05 13.55 11.5 13 11.5H11.5M4.5 9.5H11.5V13.5H4.5V9.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
  </svg>
);

export const IconClose: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M4 4L12 12M12 4L4 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const IconPlus: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M8 3V13M3 8H13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const IconChevronDown: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconCopy: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
    <path d="M10.5 5.5V3.5C10.5 2.95 10.05 2.5 9.5 2.5H3.5C2.95 2.5 2.5 2.95 2.5 3.5V9.5C2.5 10.05 2.95 10.5 3.5 10.5H5.5" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);
