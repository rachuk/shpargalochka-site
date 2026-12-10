const API_BASE = 'https://shpargalochka.org.ua/api/v1/public';
const API_KEY = process.env.PUBLIC_API_KEY || '';

export interface DictItem { id: number; code: string; name: string; name_ru: string; }
export interface SubjectItem extends DictItem { slug: string; category: string; }
export interface WorkTypeItem extends DictItem { slug: string; }
export interface UniversityItem extends DictItem { short_name: string; city: string; slug: string; }
export interface SubjectCategory { code: string; name: string; }

export interface StatsData {
  total_orders: number; completed_orders: number; total_reviews: number;
  average_rating: number; total_executors: number; total_clients: number;
  active_last_24h: number;
}

export interface RegistrationPayload {
  display_name: string; contact_email: string; phone: string; telegram_nick: string;
  country: string; university: string; professional_status: string; activity_type: string;
  work_types: string; languages: string; about: string;
  work_type_ids: number[]; subject_ids: number[];
}

async function fetchApi<T>(path: string, revalidate = 300): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'X-API-KEY': API_KEY },
    next: { revalidate },
  });
  if (!res.ok) throw new Error(`API ${res.status}: ${path}`);
  return res.json();
}

export const getWorkTypes = () =>
  fetchApi<{ items: WorkTypeItem[] }>('/dictionaries/work-types/').then(d => d.items);

export const getSubjects = () =>
  fetchApi<{ items: SubjectItem[]; categories: SubjectCategory[] }>('/dictionaries/subjects/');

export const getLanguages = () =>
  fetchApi<{ items: DictItem[] }>('/dictionaries/languages/').then(d => d.items);

export const getCountries = () =>
  fetchApi<{ items: DictItem[] }>('/dictionaries/countries/').then(d => d.items);

export const getStats = () => fetchApi<StatsData>('/stats/', 60);

// Client-side only (called from RegistrationForm)
const CLIENT_API = '/api/v1/public';

export async function clientGetWorkTypes(): Promise<WorkTypeItem[]> {
  const res = await fetch(`${CLIENT_API}/dictionaries/work-types/`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return data.items;
}

export async function clientGetSubjects(): Promise<{ items: SubjectItem[]; categories: SubjectCategory[] }> {
  const res = await fetch(`${CLIENT_API}/dictionaries/subjects/`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function clientGetLanguages(): Promise<DictItem[]> {
  const res = await fetch(`${CLIENT_API}/dictionaries/languages/`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return data.items;
}

export async function clientGetCountries(): Promise<DictItem[]> {
  const res = await fetch(`${CLIENT_API}/dictionaries/countries/`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return data.items;
}

export async function submitRegistration(payload: RegistrationPayload) {
  const res = await fetch(`${CLIENT_API}/register/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json() as Promise<{ id: number; bot_link: string }>;
}

// --- Real data for the public pages (server side, with the API key) ------------

export interface PublicReview {
  id: number; text: string | null; date: string; customer_name: string; task_subject: string;
  rating: number; recommend: boolean; executor_name: string | null; work_type_name: string | null;
}
export interface ReviewsPage {
  reviews: PublicReview[]; total: number; page: number; pages: number;
  summary: { total_reviews: number; average_rating: number; recommend_rate: number; criteria_averages: Record<string, number> };
}
export interface PublicExpert {
  id: number; name: string; slug: string; bio: string | null; average_rating: number; total_reviews: number;
  total_tasks: number; recommend_rate: number; subjects: { id: number; name: string; slug: string }[];
}
export interface PopularService { code: string; name: string; slug: string; orders: number; experts: number; price_from: number | null }

export const getReviews = (opts: { limit?: number; page?: number; withText?: boolean; quality?: boolean; workType?: string } = {}) => {
  const q = new URLSearchParams({ limit: String(opts.limit ?? 6), page: String(opts.page ?? 1) });
  if (opts.withText) q.set('with_text', '1');
  if (opts.quality) q.set('quality', '1');
  if (opts.workType) q.set('work_type', opts.workType);
  return fetchApi<ReviewsPage>(`/reviews/?${q}`, 600);
};

// Some old subject records are bare numbers ("145"); show only real names.
const cleanExpert = (e: PublicExpert): PublicExpert => ({ ...e, subjects: (e.subjects || []).filter(s => /\p{L}{2}/u.test(s.name)) });

export const getTopExperts = (limit = 6) =>
  fetchApi<{ executors: PublicExpert[] }>(`/executors/?limit=${limit}&sort=rating`, 600).then(d => d.executors.map(cleanExpert));

/** One page of the public expert list (the API caps a page at 20). */
export const getExpertsPage = (page: number) =>
  fetchApi<{ executors: PublicExpert[]; total: number; pages: number }>(`/executors/?limit=20&page=${page}&sort=rating`, 600)
    .then(d => ({ ...d, executors: d.executors.map(cleanExpert) }));

export const getPopularServices = (limit = 20) =>
  fetchApi<{ items: PopularService[] }>(`/popular-services/?limit=${limit}`, 600).then(d => d.items);

/** "Ім'я П." from a free-form display name; "Студент" when it is not a name. */
export function publicName(raw: string | null | undefined, fallback = 'Студент'): string {
  const words = (raw || '').replace(/[^\p{L}\s'’-]/gu, ' ').split(/\s+/).filter(w => /^\p{L}/u.test(w));
  if (!words.length || words[0].length < 2) return fallback;
  // Array.from splits by code point: some nicknames use letters outside the basic plane (𝕆𝕝𝕖𝕙),
  // and cutting one in half renders as "�" on the server and breaks hydration.
  const [head, ...rest] = Array.from(words[0]);
  const first = head.toUpperCase() + rest.join('').toLowerCase();
  return words[1] ? `${first} ${Array.from(words[1])[0].toUpperCase()}.` : first;
}


/** For showcase blocks: a review that reads as feedback, not as a question or a chat line. */
export function isShowcaseReview(r: PublicReview): boolean {
  const t = (r.text || '').trim();
  if (t.length < 30 || t.length > 420 || t.includes('?')) return false;
  if (/^(добр|привіт|здрав|вітаю|hello|hi\b|доброго)/i.test(t)) return false;
  // Lines about money or the deal itself are chat replies, not feedback on the work.
  if (/(грош|перерах|оплат|деньг|я так розумію|я так понимаю)/i.test(t)) return false;
  return r.rating >= 4.5;
}
