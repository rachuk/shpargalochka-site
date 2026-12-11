'use client';

import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { fetchAuth, getAccessToken } from '@/lib/auth';
import { track } from '@/lib/analytics';
import SearchSelect, { type SelectOption } from '@/components/cabinet/SearchSelect';

interface DictItem { id: number; code: string; name: string; category?: string }
interface Stats { total_executors: number; completed_orders: number; average_rating: number }

const TITLE_MAX = 110;
const MORE_MAX = 2000; // Tasks.more on the backend
const MAX_FILE_MB = 20; // the API skips larger files
const ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.txt,.rtf,.jpg,.jpeg,.png,.gif,.webp,.heic';

function pad(n: number) { return String(n).padStart(2, '0'); }
function localDate(d: Date) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }

/** First dictionary entry whose every long word (by its first 5 letters) appears in the text. */
function guess(items: DictItem[], text: string): DictItem | undefined {
  const t = text.toLowerCase();
  return items.find(i => {
    const words = i.name.toLowerCase().split(/[\s-]+/).filter(w => w.length >= 5);
    return words.length > 0 && words.every(w => t.includes(w.slice(0, 5)));
  });
}

export default function NewOrderPage() {
  const router = useRouter();
  const params = useSearchParams();
  const fileRef = useRef<HTMLInputElement>(null);

  const [workTypes, setWorkTypes] = useState<DictItem[]>([]);
  const [subjects, setSubjects] = useState<DictItem[]>([]);
  const [categories, setCategories] = useState<Record<string, string>>({});
  const [stats, setStats] = useState<Stats | null>(null);

  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [workType, setWorkType] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('23:59');
  const [more, setMore] = useState('');
  const [budget, setBudget] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    fetch('/api/v1/public/dictionaries/work-types/').then(r => r.json()).then(d => setWorkTypes(d.items || [])).catch(() => {});
    fetch('/api/v1/public/dictionaries/subjects/').then(r => r.json()).then(d => {
      setSubjects(d.items || []);
      setCategories(Object.fromEntries((d.categories || []).map((c: { code: string; name: string }) => [c.code, c.name])));
    }).catch(() => {});
    fetch('/api/v1/public/stats/').then(r => r.json()).then(setStats).catch(() => {});
  }, []);

  // Text from the quick-create box on the cabinet home: fill in what we can recognise.
  const desc = params.get('desc') ?? '';
  useEffect(() => {
    if (!desc) return;
    setMore(desc.slice(0, MORE_MAX));
    setTitle(desc.split('\n')[0].slice(0, TITLE_MAX));
  }, [desc]);
  useEffect(() => {
    if (!desc) return;
    if (workTypes.length) setWorkType(w => w || guess(workTypes, desc)?.code || '');
    if (subjects.length) setSubjectId(s => s || String(guess(subjects, desc)?.id ?? ''));
  }, [desc, workTypes, subjects]);

  // "Створити завдання" on a popular-service card preselects its work type.
  const typeParam = params.get('type') ?? '';
  useEffect(() => {
    if (typeParam && workTypes.some(w => w.code === typeParam)) setWorkType(typeParam);
  }, [typeParam, workTypes]);
  // «Дублювати завдання»: the same topic, description, type and subject, a new deadline.
  const dupId = params.get('dup') ?? '';
  useEffect(() => {
    if (!/^\d+$/.test(dupId)) return;
    fetchAuth<{ subject: string; more: string | null; work_type_code: string | null; subject_fk: number | null }>(`/tasks/${dupId}/`)
      .then(t => {
        if (!t) return;
        setTitle((t.subject || '').slice(0, TITLE_MAX));
        setMore((t.more || '').slice(0, MORE_MAX));
        if (t.work_type_code) setWorkType(t.work_type_code);
        if (t.subject_fk) setSubjectId(String(t.subject_fk));
      })
      .catch(() => {});
  }, [dupId]);

  // A "work type × subject" page passes its subject slug too.
  const subjectParam = params.get('subject') ?? '';
  useEffect(() => {
    const match = subjectParam && subjects.find(s => (s as { slug?: string }).slug === subjectParam);
    if (match) setSubjectId(String(match.id));
  }, [subjectParam, subjects]);

  const subjectOptions: SelectOption[] = useMemo(() => {
    const order = Object.keys(categories);
    return [...subjects]
      .sort((a, b) => order.indexOf(a.category || '') - order.indexOf(b.category || '') || a.name.localeCompare(b.name, 'uk'))
      .map(s => ({ value: String(s.id), label: s.name, group: categories[s.category || ''] }));
  }, [subjects, categories]);
  const workTypeOptions: SelectOption[] = useMemo(
    () => workTypes.map(w => ({ value: w.code, label: w.name })), [workTypes]);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const all = Array.from(list);
    const tooBig = all.filter(f => f.size > MAX_FILE_MB * 1024 * 1024);
    setFiles(prev => [...prev, ...all.filter(f => !tooBig.includes(f))]);
    setErrors(e => ({ ...e, files: tooBig.length ? `Більше ${MAX_FILE_MB} МБ, не додано: ${tooBig.map(f => f.name).join(', ')}` : '' }));
  }

  function validate() {
    const e: Record<string, string> = {};
    if (title.trim().length < 5) e.title = 'Напишіть тему роботи, хоча б кілька слів';
    if (!subjectId) e.subject = 'Оберіть предмет';
    if (!workType) e.workType = 'Оберіть тип роботи';
    if (!date) e.date = 'Вкажіть, до якого числа потрібна робота';
    else if (new Date(`${date}T${time || '23:59'}`).getTime() < Date.now() + 60 * 60 * 1000) e.date = 'Термін має бути хоча б на годину пізніше, ніж зараз';
    if (budget && !(Number(budget) > 0)) e.budget = 'Бюджет — додатне число, або залиште поле порожнім';
    setErrors(prev => ({ ...e, files: prev.files || '' }));
    return Object.keys(e).length === 0;
  }

  async function submit() {
    setSubmitError('');
    if (!validate()) {
      setTimeout(() => document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0);
      return;
    }
    const token = getAccessToken();
    if (!token) { router.push('/login'); return; }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('subject', title.trim());
      fd.append('more', more.trim());
      fd.append('deadline', new Date(`${date}T${time || '23:59'}`).toISOString());
      fd.append('work_type_code', workType);
      fd.append('subject_fk', subjectId);
      if (budget) fd.append('price', String(Number(budget)));
      files.forEach(f => fd.append('files', f));
      const res = await fetch('/miniapp/api/v1/tasks/', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.detail || Object.values(data).flat().join(' ') || `HTTP ${res.status}`);
      track('task_created', { work_type: workType });
      router.push(`/dashboard/orders/${data.id}?created=1`);
    } catch (e: unknown) {
      setSubmitError(e instanceof Error ? e.message : 'Не вдалося створити завдання');
      setSubmitting(false);
    }
  }

  const today = localDate(new Date());
  const inputCls = (bad?: string) => `w-full h-12 rounded-xl border bg-slate-50 px-4 text-[15px] text-[var(--dash-text)] placeholder:text-[var(--dash-text-muted)] focus:outline-none focus:bg-white focus:border-[var(--dash-accent)] ${bad ? 'border-red-400' : 'border-transparent'}`;

  return (
    <div>
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0F766E] via-[#0D9488] to-[#14B8A6] px-5 sm:px-10 pt-8 pb-24">
        <div aria-hidden="true" className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-white/10" />
        <div aria-hidden="true" className="absolute right-40 -bottom-40 w-80 h-80 rounded-full bg-white/5" />
        <div className="relative max-w-6xl mx-auto">
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => router.back()} aria-label="Назад"
              className="w-10 h-10 shrink-0 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <h1 className="font-[family-name:var(--font-heading)] text-2xl sm:text-[34px] sm:leading-[42px] font-bold text-white">Розкажіть детальніше про завдання</h1>
          </div>
          <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[14px] font-medium text-white/90">
            {['Гарантія до результату', 'Гроші під захистом до приймання роботи', 'Підтримка на кожному кроці'].map(t => (
              <li key={t} className="flex items-center gap-2">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M5 12l5 5 9-10" strokeLinecap="round" strokeLinejoin="round" /></svg>
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="relative z-10 px-0 sm:px-6 -mt-16 pb-12 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] items-start">
        <form className="cab-card p-6 sm:p-8 space-y-7 min-w-0" noValidate onSubmit={e => { e.preventDefault(); submit(); }}>
          <div>
            <label htmlFor="title" className="block text-[15px] font-semibold text-[var(--dash-text)] mb-2">Тема роботи</label>
            <input id="title" value={title} maxLength={TITLE_MAX} onChange={e => setTitle(e.target.value)}
              placeholder="Наприклад: Управління оборотним капіталом підприємства" aria-invalid={!!errors.title} className={inputCls(errors.title)} />
            <div className="flex justify-between mt-1.5 text-[13px]">
              <span className="text-red-600">{errors.title}</span>
              <span className="text-[var(--dash-text-muted)]">{title.length}/{TITLE_MAX}</span>
            </div>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <SearchSelect label="Предмет" placeholder="Оберіть або почніть вводити" options={subjectOptions}
              value={subjectId} onChange={setSubjectId} error={errors.subject} />
            <SearchSelect label="Тип роботи" placeholder="Курсова, реферат, задачі…" options={workTypeOptions}
              value={workType} onChange={setWorkType} error={errors.workType} />
          </div>

          <div className="grid gap-6 grid-cols-[minmax(0,1fr)_130px] sm:grid-cols-[minmax(0,1fr)_160px]">
            <div>
              <label htmlFor="date" className="block text-[15px] font-semibold text-[var(--dash-text)] mb-2">Здати до</label>
              <input id="date" type="date" min={today} value={date} onChange={e => setDate(e.target.value)} aria-invalid={!!errors.date} className={inputCls(errors.date)} />
              {errors.date && <p className="mt-1.5 text-[13px] text-red-600">{errors.date}</p>}
            </div>
            <div>
              <label htmlFor="time" className="block text-[15px] font-semibold text-[var(--dash-text)] mb-2">Час</label>
              <input id="time" type="time" value={time} onChange={e => setTime(e.target.value)} className={inputCls()} />
            </div>
          </div>

          <div>
            <label htmlFor="more" className="block text-[15px] font-semibold text-[var(--dash-text)] mb-2">Опис завдання</label>
            <textarea id="more" value={more} maxLength={MORE_MAX} onChange={e => setMore(e.target.value)} rows={6}
              placeholder="Вимоги викладача, обсяг, унікальність, оформлення, що вже зроблено. Чим детальніше — тим точніші відгуки й ціни."
              className="w-full rounded-xl border border-transparent bg-slate-50 px-4 py-3 text-[15px] leading-[22px] text-[var(--dash-text)] placeholder:text-[var(--dash-text-muted)] focus:outline-none focus:bg-white focus:border-[var(--dash-accent)] resize-y" />
            {more.length > MORE_MAX * 0.8 && <p className="mt-1 text-right text-[13px] text-[var(--dash-text-muted)]">{more.length}/{MORE_MAX}</p>}
          </div>

          <div>
            <p className="text-[15px] font-semibold text-[var(--dash-text)] mb-2">Файли</p>
            <div
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e: DragEvent) => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files); }}
              className={`rounded-2xl border-2 border-dashed px-6 py-7 text-center transition-colors ${dragOver ? 'border-[var(--dash-accent)] bg-[var(--dash-accent-bg)]' : 'border-[var(--dash-border)]'}`}
            >
              <p className="text-[15px] text-[var(--dash-text)]">
                Перетягніть сюди методичку чи приклади або{' '}
                <button type="button" onClick={() => fileRef.current?.click()} className="font-semibold text-[var(--dash-accent)] hover:underline">оберіть на комп’ютері</button>
              </p>
              <p className="mt-1 text-[13px] text-[var(--dash-text-muted)]">PDF, Word, Excel, зображення · до {MAX_FILE_MB} МБ кожен</p>
              <input ref={fileRef} type="file" multiple accept={ACCEPT} className="hidden" onChange={e => { addFiles(e.target.files); e.target.value = ''; }} />
            </div>
            {errors.files && <p className="mt-1.5 text-[13px] text-red-600">{errors.files}</p>}
            {files.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {files.map((f, i) => (
                  <li key={`${f.name}-${i}`} className="cab-chip !h-9 gap-2 !text-[var(--dash-text)]">
                    <span className="max-w-[220px] truncate">{f.name}</span>
                    <button type="button" onClick={() => setFiles(prev => prev.filter((_, j) => j !== i))} aria-label={`Прибрати ${f.name}`}
                      className="text-[var(--dash-text-muted)] hover:text-red-600">✕</button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="sm:max-w-xs">
            <label htmlFor="budget" className="block text-[15px] font-semibold text-[var(--dash-text)] mb-2">Бюджет <span className="font-normal text-[var(--dash-text-muted)]">· необов’язково</span></label>
            <div className="relative">
              <input id="budget" inputMode="numeric" value={budget} onChange={e => setBudget(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="Договірний" aria-invalid={!!errors.budget} className={`${inputCls(errors.budget)} pr-10`} />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--dash-text-muted)]" aria-hidden="true">₴</span>
            </div>
            <p className={`mt-1.5 text-[13px] ${errors.budget ? 'text-red-600' : 'text-[var(--dash-text-muted)]'}`}>
              {errors.budget || 'Можна не вказувати: експерти запропонують ціни самі.'}
            </p>
          </div>

          {submitError && <p className="rounded-xl bg-red-50 text-red-700 text-sm p-3">{submitError}</p>}
          <button type="submit" disabled={submitting} className="cab-btn cab-btn-primary w-full !h-12 lg:hidden">
            {submitting ? 'Розміщуємо…' : 'Розмістити завдання'}
          </button>
        </form>

        <aside className="lg:sticky lg:top-24 space-y-4 order-first lg:order-none hidden lg:block">
          <div className="cab-card p-6">
            <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--dash-text)]">Розмістіть завдання</h2>
            <p className="mt-1 text-[15px] text-[var(--dash-text-muted)]">Перші відгуки зазвичай за кілька хвилин. Це безкоштовно.</p>
            <button type="button" onClick={submit} disabled={submitting} className="cab-btn cab-btn-primary w-full mt-5 !h-12">
              {submitting ? 'Розміщуємо…' : 'Розмістити завдання'}
            </button>
            <p className="mt-3 text-[13px] text-[var(--dash-text-muted)]">Перед публікацією завдання коротко перевіряє модератор.</p>
          </div>
          {stats && (
            <p className="px-2 text-[15px] leading-[22px] text-[var(--dash-text)]">
              <strong>{stats.total_executors}</strong> експертів на платформі, <strong>{stats.completed_orders.toLocaleString('uk-UA')}</strong> виконаних замовлень, середня оцінка <strong>{stats.average_rating.toFixed(1)}</strong>.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
