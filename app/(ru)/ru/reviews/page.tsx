import ReviewsPage, { reviewsMetadata } from '@/components/pages/ReviewsPage';

export const metadata = reviewsMetadata('ru');

export default function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  return <ReviewsPage locale="ru" searchParams={searchParams} />;
}
