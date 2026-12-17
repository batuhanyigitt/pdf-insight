/** Logo: a sheet of paper with one line marked by a highlighter. */
export function BrandMark({ className = '' }: { readonly className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <path
        d="M7 3.5h12.5L25 9v19.5H7z"
        fill="#fff"
        stroke="#1d2025"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M19 3.5V9.5h6" fill="none" stroke="#1d2025" strokeWidth="2" strokeLinejoin="round" />
      <rect x="9.5" y="14" width="13" height="5" rx="1" fill="#d2f53c" />
      <path d="M11 16.5h10M11 23h7" stroke="#1d2025" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
