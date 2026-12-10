import type { MetadataRoute } from 'next';

// Installable web app: on iPhone, push notifications only work for a site added
// to the home screen, and iOS treats it as an app only when this manifest exists.
const base = process.env.NEXT_PUBLIC_BASE_PATH || '';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: `${base}/dashboard`,
    name: 'Шпаргалочка — допомога зі студентськими роботами',
    short_name: 'Шпаргалочка',
    description: 'Замовляйте курсові, дипломні та інші роботи в перевірених авторів або беріть завдання як автор.',
    lang: 'uk',
    start_url: `${base}/dashboard`,
    scope: `${base}/`,
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#0D9488',
    icons: [
      { src: `${base}/icon-192.png`, sizes: '192x192', type: 'image/png' },
      { src: `${base}/icon-512.png`, sizes: '512x512', type: 'image/png' },
    ],
  };
}
