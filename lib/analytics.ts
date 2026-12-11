/**
 * Google Analytics 4 through the Google tag: GTM-MW4RR5VG is a container with the GA4
 * stream G-3Q2F2SN526. On in production builds; NEXT_PUBLIC_GOOGLE_TAG_ID= (empty) turns it off.
 */
// Not a secret: it is in every page's HTML. Dev builds stay out of the stats.
export const GOOGLE_TAG_ID = process.env.NEXT_PUBLIC_GOOGLE_TAG_ID
  ?? (process.env.NODE_ENV === 'production' ? 'GTM-MW4RR5VG' : '');
