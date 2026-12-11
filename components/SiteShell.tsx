import type { Metadata } from 'next';
import { Inter, Onest } from 'next/font/google';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { AnalyticsHead } from '@/components/AnalyticsHead';
import { OG_LOCALE, SITE, type Locale } from '@/lib/i18n';

const inter = Inter({ subsets: ['latin', 'cyrillic'], variable: '--font-body', display: 'swap' });
const onest = Onest({ subsets: ['latin', 'cyrillic'], variable: '--font-heading', display: 'swap' });
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

const COPY = {
  uk: {
    title: 'Шпаргалочка — оберіть експерта за рейтингом та відгуками',
    description: 'Платформа, де студенти обирають експерта для курсових, дипломних та інших робіт за рейтингом, відгуками та ціною.',
    org: 'Платформа, де студенти обирають експерта за рейтингом, відгуками та ціною для курсових, дипломних, рефератів та інших навчальних робіт.',
  },
  ru: {
    title: 'Шпаргалочка — выберите эксперта по рейтингу и отзывам',
    description: 'Платформа, где студенты выбирают эксперта для курсовых, дипломных и других работ по рейтингу, отзывам и цене.',
    org: 'Платформа, где студенты выбирают эксперта по рейтингу, отзывам и цене для курсовых, дипломных, рефератов и других учебных работ.',
  },
};

export function shellMetadata(locale: Locale): Metadata {
  return {
    title: { default: COPY[locale].title, template: '%s | Шпаргалочка' },
    description: COPY[locale].description,
    metadataBase: new URL(SITE),
    openGraph: { type: 'website', locale: OG_LOCALE[locale], siteName: 'Шпаргалочка' },
    // Static files live under the base path (/preview on the preview build).
    icons: { icon: [{ url: `${BASE}/favicon.svg`, type: 'image/svg+xml' }, { url: `${BASE}/icon-192.png`, sizes: '192x192', type: 'image/png' }], apple: `${BASE}/apple-touch-icon.png` },
    appleWebApp: { capable: true, title: 'Шпаргалочка', statusBarStyle: 'default' },
  };
}

/** <html> for one language: the two root layouts (Ukrainian at /, Russian at /ru) share it. */
export function SiteShell({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const org = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Шпаргалочка',
    url: SITE,
    logo: `${SITE}/icon-512.png`,
    description: COPY[locale].org,
    contactPoint: { '@type': 'ContactPoint', contactType: 'customer service', url: 'https://t.me/Shpargalochka_bot' },
  };
  return (
    <html lang={locale} className={`${inter.variable} ${onest.variable}`}>
      <head>
        <AnalyticsHead />
      </head>
      <body className="min-h-screen flex flex-col bg-white text-gray-900 font-body">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(org) }} />
      </body>
    </html>
  );
}
