/**
 * Google Analytics 4 through the Google tag. On in production builds (GTM-MW4RR5VG: a
 * container with the GA4 stream G-3Q2F2SN526); NEXT_PUBLIC_GOOGLE_TAG_ID= (empty) turns it off. Page views
 * (including client-side navigation) come from GA's enhanced measurement; the events
 * below mark the order funnel: sign-up → task created → expert chosen → paid.
 */
// Not a secret: it is in every page's HTML. Dev builds stay out of the stats.
export const GOOGLE_TAG_ID = process.env.NEXT_PUBLIC_GOOGLE_TAG_ID
  ?? (process.env.NODE_ENV === 'production' ? 'GTM-MW4RR5VG' : '');

type Gtag = (...args: unknown[]) => void;

export function track(event: string, params: Record<string, string | number | boolean | undefined> = {}) {
  if (typeof window === 'undefined') return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (gtag) gtag('event', event, params);
}

/** The order is paid (from the balance or by card); transaction_id keeps GA from counting it twice. */
export function trackPurchase(kind: 'order' | 'rework', id: number | string, value: number) {
  track('purchase', { transaction_id: `${kind}-${id}`, value, currency: 'UAH', item_category: kind });
}
