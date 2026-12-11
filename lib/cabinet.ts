// Shared types and helpers for the customer cabinet (offers, experts, chats).

export type Criterion = 'quality' | 'speed' | 'design' | 'politeness' | 'on_time';

export const CRITERIA_LABELS: Record<Criterion, string> = {
  quality: 'Якість',
  speed: 'Швидкість',
  design: 'Оформлення',
  politeness: 'Ввічливість',
  on_time: 'Вчасно',
};

export interface ExpertStats {
  completed_jobs: number;
  reviews_count: number;
  rating: number | null;
  criteria: Partial<Record<Criterion, number>>;
  positive_count: number;
  negative_count: number;
  positive_percent: number | null;
  on_time_percent: number | null;
  education: string | null;
  about: string | null;
  subjects: string[];
  work_types: string[];
  verified: boolean;
  is_online: boolean;
  is_new: boolean;
  member_since: string | null;
  /** Only «experienced» and «pro» are shown to customers. */
  level?: 'experienced' | 'pro' | null;
  /** Profile photo URL (/media/avatars/…). */
  avatar?: string | null;
}

export interface OfferChat {
  unread: number;
  last_message: string | null;
  last_at: string | null;
}

export interface Offer {
  id: number;
  task_id: number;
  executor_id: number;
  client_name: string;
  question: string | null;
  price_one: string | number | null;
  price_two: string | number | null;
  /** What this customer pays (their first-order bonus or discount applied). */
  customer_price: number | null;
  /** The standard price, to show what the bonus or discount saves. */
  customer_price_full?: number | null;
  price_note?: 'bonus' | 'discount' | null;
  is_recommended: boolean;
  state: boolean;
  state_refuse: boolean;
  state_user_cancel: boolean;
  state_money: boolean;
  date_add: string;
  expert: ExpertStats | null;
  chat: OfferChat | null;
}

export interface ExpertReview {
  id: number;
  type: 'positive' | 'negative';
  text: string | null;
  date: string | null;
}

export interface ExpertProfileData {
  id: number;
  str_name: string;
  reviews: ExpertReview[];
  stats: ExpertStats;
}

/**
 * Price shown on offer cards: the expert's price (price_two), as in the bot.
 * The service fee is added only at confirmation (`customer_price`); a business decision.
 */
export function listedPrice(o: Offer): number | null {
  const n = Number(o.price_two);
  return n > 0 ? n : null;
}

/** An offer the customer can still act on: not declined by either side. */
export function isOpenOffer(o: Offer): boolean {
  return o.state && !o.state_refuse && !o.state_user_cancel;
}

export function uah(n: number): string {
  return `${new Intl.NumberFormat('uk-UA').format(n)} ₴`;
}

/** Ukrainian plural: plural(5, 'робота', 'роботи', 'робіт') -> 'робіт'. */
export function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).map(w => Array.from(w)[0]).slice(0, 2).join('').toUpperCase() || '?';
}

/** "Ім'я П." — first name and the initial of the last one, like on offer cards. */
export function shortName(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length < 2) return name || 'Експерт';
  return `${parts[0]} ${parts[1][0]}.`;
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'щойно';
  if (mins < 60) return `${mins} хв тому`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} год тому`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} дн тому`;
  return new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' });
}

export type OfferSort = 'new' | 'cheap' | 'rating' | 'experience';

export const SORT_LABELS: Record<OfferSort, string> = {
  new: 'Спочатку нові',
  cheap: 'Спочатку дешевші',
  rating: 'Вищий рейтинг',
  experience: 'Більше робіт',
};

/** Recommended offer first, then by the chosen order; offers without a price go last when sorting by price. */
export function sortOffers(offers: Offer[], sort: OfferSort): Offer[] {
  const by: Record<OfferSort, (a: Offer, b: Offer) => number> = {
    new: (a, b) => b.date_add.localeCompare(a.date_add),
    cheap: (a, b) => (listedPrice(a) ?? Infinity) - (listedPrice(b) ?? Infinity),
    rating: (a, b) => (b.expert?.rating ?? 0) - (a.expert?.rating ?? 0),
    experience: (a, b) => (b.expert?.completed_jobs ?? 0) - (a.expert?.completed_jobs ?? 0),
  };
  return [...offers].sort((a, b) => Number(b.is_recommended) - Number(a.is_recommended) || by[sort](a, b));
}

/** Human support, as in the bot ("Допомога"). */
export const SUPPORT_URL = 'https://t.me/Shparg_admin';

// --- Executor side -------------------------------------------------------------

export interface MyOffer {
  id: number;
  /** What the executor gets. */
  price_one: number | null;
  /** What customers see on the offer card. */
  price_two: number | null;
  question: string;
  declined: boolean;
  chosen: boolean;
  date_add: string;
}

export interface OrderRequests {
  refund?: { percent_customer: number; percent_executor: number; initiator: string | null; mine: boolean };
  rework?: { initiator: string; mine: boolean; customer_price: number; executor_price: number; awaiting_payment?: boolean; pay_amount?: number };
}

/** A task attachment as the API returns it (FileSerializer). */
export interface TaskFile { id: number; file_url: string | null; upload: string | null; type_file?: string }

export function fileName(f: TaskFile): string {
  const raw = (f.upload || f.file_url || '').split('?')[0];
  return decodeURIComponent(raw.split('/').pop() || 'файл');
}

/** An order as the executor (or a candidate) sees it. */
export interface ExecTask {
  id: number;
  subject: string;
  more: string;
  status: string;
  raw_status?: string;
  work_type?: string | null;
  subject_name?: string | null;
  deadline: string | null;
  price: string | null;
  price_two?: string | number | null;
  files: TaskFile[];
  client_id: number | null;
  client_name?: string | null;
  executor_id: number | null;
  executor_name?: string | null;
  bids_count?: number;
  date_add: string;
  requests?: OrderRequests;
  executor_earning?: number | null;
  my_offer?: MyOffer | null;
  /** On a single order, for an executor: the customer's track record. */
  customer_stats?: { orders_done: number; worked_with_me: boolean; invited_me?: boolean } | null;
}

/** An own offer in "Мої відгуки". */
export interface MyBid {
  id: number;
  task_id: number;
  question: string | null;
  price_one: string | number | null;
  price_two: string | number | null;
  state_refuse: boolean;
  state_user_cancel: boolean;
  date_add: string;
  task_brief: { id: number; subject: string; status: string; deadline: string | null; chosen_me: boolean; chosen_other: boolean } | null;
}

export function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })}, ${d.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}`;
}

/** "через 2 дн 5 год" / "прострочено" — time left until a deadline. */
export function timeLeft(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'термін минув';
  const hrs = Math.floor(ms / 3600000);
  if (hrs < 1) return `${Math.max(1, Math.floor(ms / 60000))} хв`;
  if (hrs < 48) return `${hrs} год`;
  const days = Math.floor(hrs / 24);
  return `${days} ${plural(days, 'день', 'дні', 'днів')}`;
}
