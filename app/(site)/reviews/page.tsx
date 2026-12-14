import ReviewsPage, { reviewsMetadata } from '@/components/pages/ReviewsPage';

export const generateMetadata = ({ searchParams }: { searchParams: Promise<{ page?: string }> }) => reviewsMetadata('uk', searchParams);

export default function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  return <ReviewsPage locale="uk" searchParams={searchParams} />;
}
