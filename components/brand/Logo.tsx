// The Shpargalochka mark: a note with a folded corner ("шпаргалка") and the letter Ш,
// whose right stroke starts below the fold. Plain fills, no gradient ids: two marks on a
// page (one of them hidden) would otherwise share an id and the visible one lose its fill.

export function LogoMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={`shrink-0 ${className}`} aria-hidden="true">
      <path d="M12 2h21l13 13v21a10 10 0 0 1-10 10H12A10 10 0 0 1 2 36V12A10 10 0 0 1 12 2z" fill="#0D9488" />
      <path d="M12 2h21l13 13v6C30 19 14 24 2 34V12A10 10 0 0 1 12 2z" fill="#fff" fillOpacity=".08" />
      <path d="M33 2v7a6 6 0 0 0 6 6h7z" fill="#CCFBF1" />
      <path d="M14 15v16.5a2.5 2.5 0 0 0 2.5 2.5h15a2.5 2.5 0 0 0 2.5-2.5V21M24 15v18" stroke="#fff" strokeWidth="4.6"
        strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

/** Mark and wordmark; `tone` for dark or light backgrounds. */
export function Logo({ size = 32, tone = 'dark', className = '' }: { size?: number; tone?: 'dark' | 'light'; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} />
      <span className={`font-[family-name:var(--font-heading)] font-extrabold tracking-[-0.02em] ${tone === 'light' ? 'text-white' : 'text-[#0F172A]'}`}
        style={{ fontSize: Math.round(size * 0.62) }}>
        Шпаргалочка
      </span>
    </span>
  );
}
