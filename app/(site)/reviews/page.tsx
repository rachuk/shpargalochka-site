import ReviewsPage, { reviewsMetadata } from '@/components/pages/ReviewsPage';

export const metadata = reviewsMetadata('uk');

export default function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  return <ReviewsPage locale="uk" searchParams={searchParams} />;
}
