import { GOOGLE_TAG_ID } from '@/lib/analytics';

/**
 * The Google tag in <head>, as Google's install page gives it. A "GTM-" container is the
 * Google tag with GA4 configured inside it; a "G-" id is plain gtag.js and needs config.
 */
export function AnalyticsHead() {
  if (!GOOGLE_TAG_ID) return null;
  const container = GOOGLE_TAG_ID.startsWith('GTM-');
  const id = encodeURIComponent(GOOGLE_TAG_ID);
  const src = container ? `https://www.googletagmanager.com/gtm.js?id=${id}` : `https://www.googletagmanager.com/gtag/js?id=${id}`;
  const init = 'window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag(\'js\',new Date());'
    + (container ? '' : `gtag('config',${JSON.stringify(GOOGLE_TAG_ID)});`);
  return (
    <>
      <script async src={src} />
      <script dangerouslySetInnerHTML={{ __html: init }} />
    </>
  );
}
