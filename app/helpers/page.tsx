import type { Metadata } from 'next';
import Link from 'next/link';
import { getExpertsPage, publicName, type PublicExpert } from '@/lib/api';

export const metadata: Metadata = {
  alternates: { canonical: '/helpers' },
  title: 'Експерти: рейтинг, відгуки, предмети',
  description: 'Експерти Шпаргалочки з рейтингом і реальними відгуками студентів. Опишіть завдання — вони запропонують ціну, а ви оберете.',
};

const TONES = ['bg-teal-600', 'bg-sky-600', 'bg-violet-600', 'bg-amber-600', 'bg-rose-600', 'bg-emerald-600'];
const initials = (name: string) => name.split(/\s+/).filter(Boolean).map(w => Array.from(w)[0]).slice(0, 2).join('').toUpperCase();

// Rating that does not let 2 reviews beat 200: pulls small samples toward the site average.
const score = (e: PublicExpert) => (e.average_rating * e.total_reviews + 4.7 * 10) / (e.total_reviews + 10);

const plural = (n: number, one: string, few: string, many: string) => {
  const d = n % 10, h = n % 100;
  return d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
};

/** A bio worth showing: real words, not a one-word placeholder. */
function cleanBio(bio: string | null) {
  const t = (bio || '').replace(/\s*\n\s*-?/g, ', ').replace(/\s+/g, ' ').replace(/^[,\s-]+|[,\s-]+$/g, '').trim();
  return t.length >= 20 ? t : null;
}

async function loadExperts(): Promise<PublicExpert[]> {
  const pages = await Promise.all([1, 2, 3].map(p => getExpertsPage(p).then(d => d.executors).catch(() => [])));
  const seen = new Set<number>();
  return pages.flat()
    .filter(e => e.total_reviews >= 3 && !seen.has(e.id) && seen.add(e.id))
    .sort((a, b) => score(b) - score(a))
    .slice(0, 18);
}

function Card({ e, i }: { e: PublicExpert; i: number }) {
  const name = publicName(e.name, 'Експерт');
  const bio = cleanBio(e.bio);
  const subjects = e.subjects || [];
  return (
    <li className="flex flex-col rounded-2xl bg-white p-5 ring-1 ring-gray-100 shadow-sm">
      <div className="flex items-center gap-3">
        <span className={`w-12 h-12 rounded-full ${TONES[i % TONES.length]} text-white font-bold flex items-center justify-center shrink-0`} aria-hidden="true">{initials(name)}</span>
        <div className="min-w-0">
          <p className="font-semibold text-gray-900 truncate">{name}</p>
          <p className="text-sm text-gray-600 inline-flex items-center gap-1">
            <svg className="w-4 h-4 text-amber-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M9.05 2.93c.3-.92 1.6-.92 1.9 0l1.07 3.29a1 1 0 00.95.69h3.46c.97 0 1.37 1.24.59 1.81l-2.8 2.03a1 1 0 00-.37 1.12l1.07 3.3c.3.91-.75 1.68-1.54 1.11l-2.8-2.03a1 1 0 00-1.17 0l-2.8 2.03c-.78.57-1.84-.2-1.54-1.12l1.07-3.29a1 1 0 00-.37-1.12L2.4 8.72c-.78-.57-.38-1.81.59-1.81h3.46a1 1 0 00.95-.69l1.07-3.29z" /></svg>
            <span className="font-semibold text-gray-900">{e.average_rating.toFixed(1)}</span>
            <span>· {e.total_reviews} {plural(e.total_reviews, 'відгук', 'відгуки', 'відгуків')}</span>
          </p>
        </div>
      </div>
      <p className="mt-3 text-sm text-gray-500">
        {e.total_tasks} {plural(e.total_tasks, 'виконане завдання', 'виконані завдання', 'виконаних завдань')}
        {e.recommend_rate > 0 && <> · <span className="whitespace-nowrap">рекомендують {Math.round(e.recommend_rate)}%</span></>}
      </p>
      {bio && <p className="mt-3 text-[15px] leading-6 text-gray-700 line-clamp-3">{bio}</p>}
      {subjects.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Предмети">
          {subjects.slice(0, 4).map(s => <li key={s.id} className="rounded-full bg-gray-50 ring-1 ring-gray-100 px-2.5 py-1 text-[13px] text-gray-600">{s.name}</li>)}
        </ul>
      )}
    </li>
  );
}

export default async function HelpersPage() {
  const experts = await loadExperts();
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
      <div className="max-w-2xl">
        <h1 className="font-[family-name:var(--font-heading)] text-3xl sm:text-4xl font-bold text-gray-900">Експерти Шпаргалочки</h1>
        <p className="mt-4 text-lg text-gray-600">
          Рейтинг і відгуки — від студентів, які вже отримали роботу. Опишіть завдання, і експерти з потрібних предметів самі запропонують ціну.
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <Link href="/dashboard/orders/new" className="inline-flex justify-center bg-teal-700 hover:bg-teal-800 text-white font-semibold px-6 py-3 rounded-xl transition-colors">Створити завдання</Link>
          <Link href="/reviews" className="inline-flex justify-center border border-gray-200 hover:border-gray-300 text-gray-700 font-semibold px-6 py-3 rounded-xl transition-colors">Читати відгуки</Link>
        </div>
      </div>

      {experts.length > 0 ? (
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {experts.map((e, i) => <Card key={e.id} e={e} i={i} />)}
        </ul>
      ) : (
        <p className="mt-12 rounded-2xl bg-gray-50 p-6 text-gray-600">Список експертів зараз оновлюється. Створіть завдання — експерти побачать його й запропонують ціну.</p>
      )}

      <div className="mt-14 rounded-2xl bg-teal-50 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex-1">
          <p className="font-semibold text-gray-900">Ви експерт у своєму предметі?</p>
          <p className="mt-1 text-gray-600">Беріть завдання з біржі й отримуйте оплату через платформу.</p>
        </div>
        <Link href="/authors" className="inline-flex justify-center bg-white ring-1 ring-teal-200 hover:ring-teal-300 text-teal-800 font-semibold px-6 py-3 rounded-xl transition-colors">Стати автором</Link>
      </div>
    </div>
  );
}
