// Line icons for work types (instead of emoji, which render differently per device).
const P = {
  doc: 'M7 3h7l5 5v12a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1zM14 3v5h5M9 13h6M9 17h6',
  cap: 'M3 9l9-4 9 4-9 4-9-4zM7 11v4c0 1.5 2.2 3 5 3s5-1.5 5-3v-4M21 9v5',
  check: 'M7 3h10a1 1 0 011 1v16a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1zM9 12l2 2 4-4',
  calc: 'M6 3h12a1 1 0 011 1v16a1 1 0 01-1 1H6a1 1 0 01-1-1V4a1 1 0 011-1zM8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01',
  pen: 'M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4',
  slides: 'M4 4h16v11H4zM12 15v4M8 19h8M8 11l2.5-3 2.5 2 3-4',
  flask: 'M9 3h6M10 3v6l-5 9a1.5 1.5 0 001.3 2.2h11.4A1.5 1.5 0 0019 18l-5-9V3M7.5 14h9',
  book: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5zM19 19v2H6M8 7h7',
  chart: 'M4 20h16M7 16v-5M12 16V7M17 16v-8',
  globe: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c2.5 2.7 3.5 5.7 3.5 9S14.5 18.3 12 21M12 3C9.5 5.7 8.5 8.7 8.5 12s1 6.3 3.5 9',
};

const BY_SLUG: Record<string, keyof typeof P> = {
  'course-works': 'doc', 'diploma-works': 'cap', 'master-works': 'cap', 'bachelor-works': 'cap', 'dissertations': 'cap',
  'module-works': 'check', 'control-works': 'check', 'tests': 'check', 'exam-preparation': 'check', 'assignments': 'check',
  'problem-solving': 'calc', 'calculation-graphic-work': 'calc', 'drawings': 'chart', 'individual-homework': 'book',
  'essays': 'pen', 'articles': 'pen', 'creative-work': 'pen', 'abstracts': 'book', 'reports': 'book', 'theses': 'book',
  'presentations': 'slides', 'laboratory-works': 'flask', 'lab-works': 'flask', 'practical-work': 'flask',
  'practice-report': 'book', 'project-work': 'chart', 'business-plans': 'chart', 'translations': 'globe',
};

export function ServiceIcon({ slug, className = 'w-6 h-6' }: { slug: string; className?: string }) {
  const d = P[BY_SLUG[slug] ?? 'doc'];
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
