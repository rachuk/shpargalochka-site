import type { StatsData } from '@/lib/api';

/** Real platform numbers (the same source as the home page); none are shown without data. */
export function Stats({ stats: data }: { stats: StatsData | null }) {
  if (!data) return null;
  const stats = [
    { value: data.completed_orders.toLocaleString('uk-UA'), label: 'Виконаних замовлень' },
    { value: String(data.total_executors), label: 'Авторів на платформі' },
    { value: data.average_rating.toFixed(1), label: 'Середня оцінка робіт' },
    { value: '55+', label: 'Типів робіт' },
  ];
  return (
    <section className="py-16 bg-teal-900 text-white">
      <div className="max-w-5xl mx-auto px-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          {stats.map(s => (
            <div key={s.label}>
              <div className="text-3xl md:text-4xl font-bold text-amber-400 mb-2">{s.value}</div>
              <div className="text-teal-200 text-sm">{s.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
