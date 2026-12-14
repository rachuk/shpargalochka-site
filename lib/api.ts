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

export interface ServiceFacts {
  work_type: { code: string; slug: string; name: string; name_ru: string };
  subject: { slug: string; name: string; name_ru: string } | null;
  prices: { from: number; median: number; p75: number; sample: number; source: 'offers' | 'completed' } | null;
  completed: number;
  experts_total: number;
  experts: { id: number; name: string; slug: string; average_rating: number; total_reviews: number; total_tasks: number; done_of_type: number; subjects: { name: string; slug: string | null }[] }[];
  recent: { subject: string | null; subject_ru: string | null; price: number | null; month: string | null }[];
  updated: string;
}

/** Prices, experts and recent orders for a service page (a work type, optionally × subject). */
export const getServiceFacts = (workType: string, subject?: string) =>
  fetchApi<ServiceFacts>(`/service-facts/?work_type=${encodeURIComponent(workType)}${subject ? `&subject=${encodeURIComponent(subject)}` : ''}`, 1800);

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
  rating: number | null; recommend: boolean; executor_name: string | null; work_type_name: string | null;
}
export interface ReviewsPage {
  reviews: PublicReview[]; total: number; page: number; pages: number;
  summary: { total_reviews: number; average_rating: number; recommend_rate: number; criteria_averages: Record<string, number> };
}
export interface PublicExpert {
  id: number; name: string; slug: string; bio: string | null; average_rating: number; total_reviews: number;
  total_tasks: number; recommend_rate: number; subjects: { id: number; name: string; slug: string }[];
  /** Reviews with words about the work, not only marks. */
  text_reviews?: number;
}

/** A profile search engines should see: someone has written about this expert's work.
 *  The others stay open to people (owner's decision, 2026-12-15). */
export const isIndexableExpert = (e: PublicExpert) => (e.text_reviews ?? 0) > 0;
export interface PopularService { code: string; name: string; name_ru?: string; slug: string; orders: number; experts: number; price_from: number | null }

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
export interface ExpertProfile extends PublicExpert {
  criteria_averages: Record<string, number> | null;
  subjects_full: { id: number | null; name: string; slug: string | null }[];
  latest_activity: string | null; first_task_date: string | null;
  work_types?: { slug: string; name: string; name_ru: string; done: number }[];
}
/** `rating` is null when the customer left a text without marks. */
export interface ExpertReview { id: number; text: string | null; date: string; customer_name: string; rating: number | null; recommend: boolean }

/** One expert by the numeric id at the end of the profile slug ("olga-138"). */
export const getExpert = (id: number) => fetchApi<ExpertProfile>(`/executors/${id}/`, 1800).then(cleanExpert) as Promise<ExpertProfile>;
export const getExpertReviews = (id: number, limit = 30) =>
  fetchApi<{ reviews: ExpertReview[]; total: number }>(`/executors/${id}/reviews/?limit=${limit}`, 1800);
/** Experts with at least five finished orders: the ones that get a public profile page. */
export async function getAllExperts(): Promise<PublicExpert[]> {
  const first = await fetchApi<{ executors: PublicExpert[]; pages: number }>(`/executors/?limit=100&page=1&sort=rating`, 1800);
  const rest = await Promise.all(Array.from({ length: Math.max(0, first.pages - 1) }, (_, i) =>
    fetchApi<{ executors: PublicExpert[] }>(`/executors/?limit=100&page=${i + 2}&sort=rating`, 1800).then(d => d.executors).catch(() => [])));
  return [...first.executors, ...rest.flat()].map(cleanExpert);
}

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
  return (r.rating ?? 0) >= 4.5;
}
