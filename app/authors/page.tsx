import type { Metadata } from 'next';
import { AuthorsClient } from './client';
import { getStats } from '@/lib/api';

export const metadata: Metadata = { alternates: { canonical: '/authors' },
  title: 'Стати автором',
  description: 'Приєднуйтесь до команди авторів Шпаргалочки. Заробляйте на знаннях — вільний графік, швидкі виплати, 55+ типів робіт.',
};

export default async function AuthorsPage() {
  const stats = await getStats().catch(() => null);
  return <AuthorsClient stats={stats} />;
}
