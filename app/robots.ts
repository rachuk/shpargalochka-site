import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    // The cabinet and sign-in are private; the API and the Telegram mini app are not for crawlers.
    rules: { userAgent: '*', allow: '/', disallow: ['/dashboard', '/login', '/api/', '/miniapp/', '/admin'] },
    sitemap: 'https://shpargalochka.org.ua/sitemap.xml',
  };
}
