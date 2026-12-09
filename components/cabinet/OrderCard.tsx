'use client';

import Link from 'next/link';
import TaskStatusBadge from '@/components/dashboard/TaskStatusBadge';
import { plural } from '@/lib/cabinet';

export interface TaskSummary {
  id: number;
  subject: string;
  status: string;
  raw_status?: string;
  deadline: string | null;
  work_type?: string | null;
  subject_name?: string | null;
  bids_count?: number;
  date_add: string;
  executor_name?: string | null;
}

/** The stored status when the API sends it; `status` folds several of them together. */
export function taskState(t: TaskSummary): string {
  return t.raw_status ?? (t.status === 'active' ? 'published' : t.status);
}

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' });
}

/** What the customer can do next with the order, as the card's button. */
function nextStep(t: TaskSummary): { label: string; primary: boolean; hash?: string } {
  const bids = t.bids_count ?? 0;
  switch (taskState(t)) {
    case 'published':
      return bids > 0
        ? { label: `Переглянути ${bids} ${plural(bids, 'відгук', 'відгуки', 'відгуків')}`, primary: true }
        : { label: 'Чекаємо на відгуки', primary: false };
    case 'in_work':
    case 'confirming':
      return { label: 'Відкрити чат', primary: true };
    case 'guarantee':
      return { label: 'Перевірити роботу', primary: true };
    case 'moderation':
    case 'draft':
      return { label: 'На модерації', primary: false };
    default:
      return { label: 'Відкрити', primary: false };
  }
}

export default function OrderCard({ task }: { task: TaskSummary }) {
  const state = taskState(task);
  const step = nextStep(task);
  const meta = [task.deadline && `Здати до ${shortDate(task.deadline)}`, task.work_type, task.subject_name].filter(Boolean).join(' · ');
  return (
    <Link href={`/dashboard/orders/${task.id}`}
      className="cab-card cab-card-hover flex flex-col p-5 sm:p-6 min-w-0 focus-visible:outline-2 focus-visible:outline-[var(--color-brand-500)]">
      <div className="flex items-center justify-between gap-3">
        <TaskStatusBadge status={['moderation', 'draft', 'rejected'].includes(state) ? state : task.status} />
        <span className="text-xs text-[var(--dash-text-muted)]">№{task.id}</span>
      </div>
      <h3 className="mt-3 font-semibold text-[17px] leading-6 text-[var(--dash-text)] line-clamp-2">{task.subject}</h3>
      {meta && <p className="mt-1 text-[13px] text-[var(--dash-text-muted)] line-clamp-1">{meta}</p>}
      <div className="mt-auto pt-5 flex items-end justify-between gap-3">
        <p className="text-[13px] leading-[18px] text-[var(--dash-text-muted)]">
          Створено {shortDate(task.date_add)}
          {task.executor_name && <><br />Експерт: {task.executor_name.split(' ')[0]}</>}
        </p>
        <span className={`cab-btn !h-10 !px-4 ${step.primary ? 'cab-btn-primary' : 'cab-btn-soft'}`}>{step.label}</span>
      </div>
    </Link>
  );
}
