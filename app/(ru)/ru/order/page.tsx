import type { Metadata } from 'next';
import { Suspense } from 'react';
import OrderForm from '@/components/order/OrderForm';
import { AuthProvider } from '@/providers/AuthProvider';

// The form itself is not a search result: people find the service pages that lead here.
export const metadata: Metadata = { title: 'Создать задание', description: 'Опишите задание — эксперты предложат цену за несколько минут. Бесплатно и без регистрации в начале.', robots: { index: false, follow: true } };

/** Order without signing in first: see OrderForm. */
export default function OrderPage() {
  return (
    <AuthProvider>
      <div className="bg-[var(--dash-bg)] px-3 sm:px-6 pt-4 sm:pt-8 pb-6">
        <div className="max-w-6xl mx-auto min-h-[70vh]">
          <Suspense fallback={<div className="skeleton h-96 rounded-[28px]" />}>
            <OrderForm locale="ru" guest />
          </Suspense>
        </div>
      </div>
    </AuthProvider>
  );
}
