const shared = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
};

export function SearchIcon({ size = 20, className = '' }) {
  return (
    <svg {...shared} width={size} height={size} className={className}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </svg>
  );
}

export function XIcon({ size = 20, className = '' }) {
  return (
    <svg {...shared} width={size} height={size} className={className}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

export function PlusIcon({ size = 20, className = '' }) {
  return (
    <svg {...shared} width={size} height={size} className={className}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function CopyIcon({ size = 18, className = '' }) {
  return (
    <svg {...shared} width={size} height={size} className={className}>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.2" />
      <path d="M15.5 8.5V6.6a2.1 2.1 0 0 0-2.1-2.1H6.6a2.1 2.1 0 0 0-2.1 2.1v6.8a2.1 2.1 0 0 0 2.1 2.1h1.9" />
    </svg>
  );
}

export function CheckIcon({ size = 18, className = '' }) {
  return (
    <svg {...shared} width={size} height={size} className={className}>
      <path d="m5 12.5 4.4 4.4L19 7.4" />
    </svg>
  );
}

export function PencilIcon({ size = 18, className = '' }) {
  return (
    <svg {...shared} width={size} height={size} className={className}>
      <path d="M4 20h4l10.2-10.2a2.83 2.83 0 0 0-4-4L4 16v4Z" />
      <path d="m13.5 6.5 4 4" />
    </svg>
  );
}

export function TrashIcon({ size = 18, className = '' }) {
  return (
    <svg {...shared} width={size} height={size} className={className}>
      <path d="M4 7h16M9.5 7V5.2a1.2 1.2 0 0 1 1.2-1.2h2.6a1.2 1.2 0 0 1 1.2 1.2V7" />
      <path d="m6.5 7 .9 11.9a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4L17.5 7" />
      <path d="M10 11v4.8M14 11v4.8" />
    </svg>
  );
}

export function TagIcon({ size = 22, className = '' }) {
  return (
    <svg {...shared} width={size} height={size} className={className} strokeWidth="1.9">
      <path d="M20.2 13.2 12.9 20.5a2 2 0 0 1-2.8 0L3.5 13.9V4h9.9l6.8 6.8a1.7 1.7 0 0 1 0 2.4Z" />
      <circle cx="8" cy="8.5" r="1.35" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function AlertIcon({ size = 18, className = '' }) {
  return (
    <svg {...shared} width={size} height={size} className={className}>
      <path d="M12 4.2 3.4 19.4h17.2L12 4.2Z" />
      <path d="M12 9.5v4.2M12 16.8v.1" />
    </svg>
  );
}

export function RefreshIcon({ size = 18, className = '' }) {
  return (
    <svg {...shared} width={size} height={size} className={className}>
      <path d="M20 11a8 8 0 0 0-14.6-3.4M4 4.2v4.2h4.2M4 13a8 8 0 0 0 14.6 3.4M20 19.8v-4.2h-4.2" />
    </svg>
  );
}

export function UserIcon({ size = 18, className = '' }) {
  return (
    <svg {...shared} width={size} height={size} className={className}>
      <circle cx="12" cy="8.2" r="3.6" />
      <path d="M5.2 19.4a6.8 6.8 0 0 1 13.6 0" />
    </svg>
  );
}

export function LogOutIcon({ size = 18, className = '' }) {
  return (
    <svg {...shared} width={size} height={size} className={className}>
      <path d="M10 5H6.5A1.5 1.5 0 0 0 5 6.5v11A1.5 1.5 0 0 0 6.5 19H10" />
      <path d="M14.5 8.5 18 12l-3.5 3.5M18 12H9.5" />
    </svg>
  );
}

export function EmptyBoxIcon({ size = 26, className = '' }) {
  return (
    <svg {...shared} width={size} height={size} className={className}>
      <path d="M4 9.5 6.2 5h11.6L20 9.5v8.3a1.7 1.7 0 0 1-1.7 1.7H5.7A1.7 1.7 0 0 1 4 17.8V9.5Z" />
      <path d="M4 9.5h16M9.5 13.2h5" />
    </svg>
  );
}
