'use client';

import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { fetchAuth, getAccessToken } from '@/lib/auth';
import { track } from '@/lib/analytics';
import { lp, type Locale } from '@/lib/i18n';
import { useAuth } from '@/providers/AuthProvider';
import SignInPanel from '@/components/auth/SignInPanel';
import SearchSelect, { type SelectOption } from '@/components/cabinet/SearchSelect';

interface DictItem { id: number; code: string; name: string; name_ru?: string; category?: string }
interface Stats { total_executors: number; completed_orders: number; average_rating: number }

const TITLE_MAX = 110;
const MORE_MAX = 2000; // Tasks.more on the backend
const MAX_FILE_MB = 20; // the API skips larger files
const ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.txt,.rtf,.jpg,.jpeg,.png,.gif,.webp,.heic';

function pad(n: number) { return String(n).padStart(2, '0'); }
function localDate(d: Date) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }

const COPY = {
  uk: {
    h1: 'Розкажіть детальніше про завдання', back: 'Назад', points: ['Гарантія до результату', 'Гроші під захистом до приймання роботи', 'Підтримка на кожному кроці'],
    title: 'Тема роботи', titlePh: 'Наприклад: Управління оборотним капіталом підприємства', subject: 'Предмет', subjectPh: 'Оберіть або почніть вводити',
    type: 'Тип роботи', typePh: 'Курсова, реферат, задачі…', nothing: 'Нічого не знайдено', due: 'Здати до', time: 'Час',
    quick: [[1, 'Завтра'], [3, '3 дні'], [7, 'Тиждень'], [14, '2 тижні'], [30, 'Місяць']] as [number, string][], quickLabel: 'Швидкий вибір терміну',
    more: 'Опис завдання', morePh: 'Вимоги викладача, обсяг, унікальність, оформлення, що вже зроблено. Чим детальніше — тим точніші відгуки й ціни.',
    files: 'Файли', drop: 'Перетягніть сюди методичку чи приклади або', pick: 'оберіть на пристрої', fileHint: `PDF, Word, Excel, зображення · до ${MAX_FILE_MB} МБ кожен`,
    tooBig: (n: string) => `Більше ${MAX_FILE_MB} МБ, не додано: ${n}`, remove: 'Прибрати',
    budget: 'Бюджет', optional: 'необов’язково', budgetPh: 'Договірний', budgetHint: 'Можна не вказувати: експерти запропонують ціни самі.',
    publish: 'Розмістити завдання', publishing: 'Розміщуємо…', asideTitle: 'Розмістіть завдання', asideText: 'Перші відгуки зазвичай за кілька хвилин. Це безкоштовно.',
    moder: 'Перед публікацією завдання коротко перевіряє модератор.',
    stats: (e: string, d: string, r: string) => [e, ' експертів на платформі, ', d, ' виконаних замовлень, середня оцінка ', r, '.'],
    eTitle: 'Напишіть тему роботи, хоча б кілька слів', eSubject: 'Оберіть предмет', eType: 'Оберіть тип роботи', eDate: 'Вкажіть, до якого числа потрібна робота',
    eSoon: 'Термін має бути хоча б на годину пізніше, ніж зараз', eBudget: 'Бюджет — додатне число, або залиште поле порожнім', eCreate: 'Не вдалося створити завдання',
    signTitle: 'Останній крок: куди надіслати пропозиції?', signText: 'Увійдіть — і завдання одразу піде експертам. Усе заповнене збережено.',
    signBot: 'Уже користувалися ботом Шпаргалочки? Увійдіть через Telegram — замовлення й баланс будуть в одному акаунті.',
    close: 'Закрити', agree: 'Розміщуючи завдання, ви погоджуєтеся з', terms: 'умовами використання', restored: 'Ми зберегли те, що ви почали заповнювати.', clear: 'Очистити',
  },
  ru: {
    h1: 'Расскажите подробнее о задании', back: 'Назад', points: ['Гарантия до результата', 'Деньги под защитой до приёмки работы', 'Поддержка на каждом шаге'],
    title: 'Тема работы', titlePh: 'Например: Управление оборотным капиталом предприятия', subject: 'Предмет', subjectPh: 'Выберите или начните вводить',
    type: 'Тип работы', typePh: 'Курсовая, реферат, задачи…', nothing: 'Ничего не найдено', due: 'Сдать до', time: 'Время',
    quick: [[1, 'Завтра'], [3, '3 дня'], [7, 'Неделя'], [14, '2 недели'], [30, 'Месяц']] as [number, string][], quickLabel: 'Быстрый выбор срока',
    more: 'Описание задания', morePh: 'Требования преподавателя, объём, уникальность, оформление, что уже сделано. Чем подробнее — тем точнее отклики и цены.',
    files: 'Файлы', drop: 'Перетащите сюда методичку или примеры либо', pick: 'выберите на устройстве', fileHint: `PDF, Word, Excel, изображения · до ${MAX_FILE_MB} МБ каждый`,
    tooBig: (n: string) => `Больше ${MAX_FILE_MB} МБ, не добавлено: ${n}`, remove: 'Убрать',
    budget: 'Бюджет', optional: 'необязательно', budgetPh: 'Договорной', budgetHint: 'Можно не указывать: эксперты предложат цены сами.',
    publish: 'Разместить задание', publishing: 'Размещаем…', asideTitle: 'Разместите задание', asideText: 'Первые отклики обычно за несколько минут. Это бесплатно.',
    moder: 'Перед публикацией задание коротко проверяет модератор.',
    stats: (e: string, d: string, r: string) => [e, ' экспертов на платформе, ', d, ' выполненных заказов, средняя оценка ', r, '.'],
    eTitle: 'Напишите тему работы, хотя бы несколько слов', eSubject: 'Выберите предмет', eType: 'Выберите тип работы', eDate: 'Укажите, к какому числу нужна работа',
    eSoon: 'Срок должен быть хотя бы на час позже, чем сейчас', eBudget: 'Бюджет — положительное число, или оставьте поле пустым', eCreate: 'Не удалось создать задание',
    signTitle: 'Последний шаг: куда прислать предложения?', signText: 'Войдите — и задание сразу уйдёт экспертам. Всё заполненное сохранено.',
    signBot: 'Уже пользовались ботом Шпаргалочки? Войдите через Telegram — заказы и баланс будут в одном аккаунте.',
    close: 'Закрыть', agree: 'Размещая задание, вы соглашаетесь с', terms: 'условиями использования', restored: 'Мы сохранили то, что вы начали заполнять.', clear: 'Очистить',
  },
};

// What a person typed survives a reload or a detour to their mail for the sign-in code.
const DRAFT_KEY = 'shpargalochka_order_draft';
const DRAFT_DAYS = 7;
type Draft = { title: string; subjectId: string; workType: string; date: string; time: string; more: string; budget: string; at: number };
function readDraft(): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null') as Draft | null;
    return d && Date.now() - d.at < DRAFT_DAYS * 86400000 ? d : null;
  } catch { return null; }
}

/** First dictionary entry whose every long word (by its first 5 letters) appears in the text. */
function guess(items: DictItem[], text: string): DictItem | undefined {
  const t = text.toLowerCase();
  const found = (name?: string) => {
    const words = (name || '').toLowerCase().split(/[\s-]+/).filter(w => w.length >= 5);
    return words.length > 0 && words.every(w => t.includes(w.slice(0, 5)));
  };
  return items.find(i => found(i.name) || found(i.name_ru));
}

/**
 * The order form. In the cabinet (`guest` off) the person is signed in. On the public /order
 * page a guest fills everything first and signs in only when publishing, in a dialog over the
 * form, so the text and the files stay where they are.
 */
export default function OrderForm({ locale = 'uk', guest = false }: { locale?: Locale; guest?: boolean }) {
  const c = COPY[locale];
  const { user, isLoading } = useAuth();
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
  const [signIn, setSignIn] = useState(false);
  const [restored, setRestored] = useState(false);
  const draftReady = useRef(false);
  const signInRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('/api/v1/public/dictionaries/work-types/').then(r => r.json()).then(d => setWorkTypes(d.items || [])).catch(() => {});
    fetch('/api/v1/public/dictionaries/subjects/').then(r => r.json()).then(d => {
      setSubjects(d.items || []);
      setCategories(Object.fromEntries((d.categories || []).map((c: { code: string; name: string }) => [c.code, c.name])));
    }).catch(() => {});
    fetch('/api/v1/public/stats/').then(r => r.json()).then(setStats).catch(() => {});
  }, []);

  // Signed in already: the same form inside the cabinet, with what the landing passed on.
  const arrivedSignedIn = guest && !isLoading && !!user && !signIn && !submitting;
  useEffect(() => {
    if (arrivedSignedIn) router.replace(`/dashboard/orders/new${params.size ? `?${params}` : ''}`);
    // Only on arrival: signing in from the dialog publishes instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading]);
  useEffect(() => { if (guest) track('order_form_open', { locale }); }, [guest, locale]);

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

  useEffect(() => {
    const d = desc || dupId ? null : readDraft();
    if (d && (d.title || d.more)) {
      setTitle(d.title); setMore(d.more); setBudget(d.budget); setTime(d.time || '23:59');
      if (d.subjectId) setSubjectId(d.subjectId);
      if (d.workType && !typeParam) setWorkType(d.workType);
      if (d.date >= localDate(new Date())) setDate(d.date);
      setRestored(true);
    }
    draftReady.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!draftReady.current || submitting) return;
    const t = setTimeout(() => {
      try {
        if (title || more) localStorage.setItem(DRAFT_KEY, JSON.stringify({ title, subjectId, workType, date, time, more, budget, at: Date.now() }));
      } catch { /* private mode */ }
    }, 400);
    return () => clearTimeout(t);
  }, [title, subjectId, workType, date, time, more, budget, submitting]);
  function clearDraft() {
    try { localStorage.removeItem(DRAFT_KEY); } catch { /* private mode */ }
  }

  useEffect(() => {
    if (!signIn) return;
    track('order_signin_shown', { locale });
    signInRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSignIn(false); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [signIn, locale]);

  const subjectOptions: SelectOption[] = useMemo(() => {
    const order = Object.keys(categories);
    return [...subjects]
      .sort((a, b) => order.indexOf(a.category || '') - order.indexOf(b.category || '') || a.name.localeCompare(b.name, 'uk'))
      .map(s => ({ value: String(s.id), label: locale === 'ru' ? s.name_ru || s.name : s.name, group: locale === 'ru' ? undefined : categories[s.category || ''] }));
  }, [subjects, categories, locale]);
  const workTypeOptions: SelectOption[] = useMemo(
    () => workTypes.map(w => ({ value: w.code, label: locale === 'ru' ? w.name_ru || w.name : w.name })), [workTypes, locale]);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const all = Array.from(list);
    const tooBig = all.filter(f => f.size > MAX_FILE_MB * 1024 * 1024);
    setFiles(prev => [...prev, ...all.filter(f => !tooBig.includes(f))]);
    setErrors(e => ({ ...e, files: tooBig.length ? c.tooBig(tooBig.map(f => f.name).join(', ')) : '' }));
  }

  function validate() {
    const e: Record<string, string> = {};
    if (title.trim().length < 5) e.title = c.eTitle;
    if (!subjectId) e.subject = c.eSubject;
    if (!workType) e.workType = c.eType;
    if (!date) e.date = c.eDate;
    else if (new Date(`${date}T${time || '23:59'}`).getTime() < Date.now() + 60 * 60 * 1000) e.date = c.eSoon;
    if (budget && !(Number(budget) > 0)) e.budget = c.eBudget;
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
    if (!token) {
      if (guest) setSignIn(true); else router.push('/login');
      return;
    }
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
      clearDraft();
      track('task_created', { work_type: workType, source: guest ? 'order_page' : 'cabinet' });
      router.push(`/dashboard/orders/${data.id}?created=1`);
    } catch (e: unknown) {
      setSubmitError(e instanceof Error ? e.message : c.eCreate);
      setSubmitting(false);
      setSignIn(false);
    }
  }

  function fixed(key: string) { setErrors(e => (e[key] ? { ...e, [key]: '' } : e)); }
  function inDays(n: number) { return localDate(new Date(Date.now() + n * 86400000)); }
  const today = localDate(new Date());
  const inputCls = (bad?: string) => `w-full h-12 rounded-xl border bg-slate-50 px-4 text-[15px] text-[var(--dash-text)] placeholder:text-[var(--dash-text-muted)] focus:outline-none focus:bg-white focus:border-[var(--dash-accent)] ${bad ? 'border-red-400' : 'border-transparent'}`;

  return (
    <div>
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0F766E] via-[#0D9488] to-[#14B8A6] px-5 sm:px-10 pt-8 pb-24">
        <div aria-hidden="true" className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-white/10" />
        <div aria-hidden="true" className="absolute right-40 -bottom-40 w-80 h-80 rounded-full bg-white/5" />
        <div className="relative max-w-6xl mx-auto">
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => router.back()} aria-label={c.back}
              className="w-10 h-10 shrink-0 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <h1 className="font-[family-name:var(--font-heading)] text-2xl sm:text-[34px] sm:leading-[42px] font-bold text-white">{c.h1}</h1>
          </div>
          <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[14px] font-medium text-white/90">
            {c.points.map(t => (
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
          {restored && (title || more) && (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-[var(--dash-accent-bg)] px-4 py-3 text-[14px] text-[var(--dash-text)]">
              {c.restored}
              <button type="button" onClick={() => { clearDraft(); setRestored(false); setTitle(''); setMore(''); setBudget(''); setDate(''); setSubjectId(''); setWorkType(''); }} className="font-semibold text-[var(--dash-accent)] hover:underline">{c.clear}</button>
            </p>
          )}
          <div>
            <label htmlFor="title" className="block text-[15px] font-semibold text-[var(--dash-text)] mb-2">{c.title}</label>
            <input id="title" value={title} maxLength={TITLE_MAX} onChange={e => { setTitle(e.target.value); fixed('title'); }}
              placeholder={c.titlePh} aria-invalid={!!errors.title} className={inputCls(errors.title)} />
            <div className="flex justify-between mt-1.5 text-[13px]">
              <span className="text-red-600">{errors.title}</span>
              <span className="text-[var(--dash-text-muted)]">{title.length}/{TITLE_MAX}</span>
            </div>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <SearchSelect label={c.subject} placeholder={c.subjectPh} emptyText={c.nothing} options={subjectOptions}
              value={subjectId} onChange={v => { setSubjectId(v); fixed('subject'); }} error={errors.subject} />
            <SearchSelect label={c.type} placeholder={c.typePh} emptyText={c.nothing} options={workTypeOptions}
              value={workType} onChange={v => { setWorkType(v); fixed('workType'); }} error={errors.workType} />
          </div>

          <div className="grid gap-6 grid-cols-[minmax(0,1fr)_130px] sm:grid-cols-[minmax(0,1fr)_160px]">
            <div>
              <label htmlFor="date" className="block text-[15px] font-semibold text-[var(--dash-text)] mb-2">{c.due}</label>
              <input id="date" type="date" min={today} value={date} onChange={e => { setDate(e.target.value); fixed('date'); }} aria-invalid={!!errors.date} className={inputCls(errors.date)} />
              {errors.date && <p className="mt-1.5 text-[13px] text-red-600">{errors.date}</p>}
            </div>
            <div>
              <label htmlFor="time" className="block text-[15px] font-semibold text-[var(--dash-text)] mb-2">{c.time}</label>
              <input id="time" type="time" value={time} onChange={e => setTime(e.target.value)} className={inputCls()} />
            </div>
            <div className="col-span-2 -mt-3 flex flex-wrap gap-2" role="group" aria-label={c.quickLabel}>
              {c.quick.map(([n, label]) => (
                <button key={n} type="button" aria-pressed={date === inDays(n)} onClick={() => { setDate(inDays(n)); fixed('date'); }}
                  className={`h-9 px-3.5 rounded-full text-sm font-medium border transition-colors ${date === inDays(n) ? 'bg-[var(--dash-accent)] border-[var(--dash-accent)] text-white' : 'bg-white border-[var(--dash-border)] text-[var(--dash-text)] hover:border-[var(--dash-accent)]'}`}>{label}</button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="more" className="block text-[15px] font-semibold text-[var(--dash-text)] mb-2">{c.more}</label>
            <textarea id="more" value={more} maxLength={MORE_MAX} onChange={e => setMore(e.target.value)} rows={6}
              placeholder={c.morePh}
              className="w-full rounded-xl border border-transparent bg-slate-50 px-4 py-3 text-[15px] leading-[22px] text-[var(--dash-text)] placeholder:text-[var(--dash-text-muted)] focus:outline-none focus:bg-white focus:border-[var(--dash-accent)] resize-y" />
            {more.length > MORE_MAX * 0.8 && <p className="mt-1 text-right text-[13px] text-[var(--dash-text-muted)]">{more.length}/{MORE_MAX}</p>}
          </div>

          <div>
            <p className="text-[15px] font-semibold text-[var(--dash-text)] mb-2">{c.files}</p>
            <div
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e: DragEvent) => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files); }}
              className={`rounded-2xl border-2 border-dashed px-6 py-7 text-center transition-colors ${dragOver ? 'border-[var(--dash-accent)] bg-[var(--dash-accent-bg)]' : 'border-[var(--dash-border)]'}`}
            >
              <p className="text-[15px] text-[var(--dash-text)]">
                {c.drop}{' '}
                <button type="button" onClick={() => fileRef.current?.click()} className="font-semibold text-[var(--dash-accent)] hover:underline">{c.pick}</button>
              </p>
              <p className="mt-1 text-[13px] text-[var(--dash-text-muted)]">{c.fileHint}</p>
              <input ref={fileRef} type="file" multiple accept={ACCEPT} className="hidden" onChange={e => { addFiles(e.target.files); e.target.value = ''; }} />
            </div>
            {errors.files && <p className="mt-1.5 text-[13px] text-red-600">{errors.files}</p>}
            {files.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {files.map((f, i) => (
                  <li key={`${f.name}-${i}`} className="cab-chip !h-9 gap-2 !text-[var(--dash-text)]">
                    <span className="max-w-[220px] truncate">{f.name}</span>
                    <button type="button" onClick={() => setFiles(prev => prev.filter((_, j) => j !== i))} aria-label={`${c.remove} ${f.name}`}
                      className="text-[var(--dash-text-muted)] hover:text-red-600">✕</button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="sm:max-w-xs">
            <label htmlFor="budget" className="block text-[15px] font-semibold text-[var(--dash-text)] mb-2">{c.budget} <span className="font-normal text-[var(--dash-text-muted)]">· {c.optional}</span></label>
            <div className="relative">
              <input id="budget" inputMode="numeric" value={budget} onChange={e => setBudget(e.target.value.replace(/[^\d]/g, ''))}
                placeholder={c.budgetPh} aria-invalid={!!errors.budget} className={`${inputCls(errors.budget)} pr-10`} />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--dash-text-muted)]" aria-hidden="true">₴</span>
            </div>
            <p className={`mt-1.5 text-[13px] ${errors.budget ? 'text-red-600' : 'text-[var(--dash-text-muted)]'}`}>
              {errors.budget || c.budgetHint}
            </p>
          </div>

          {submitError && <p className="rounded-xl bg-red-50 text-red-700 text-sm p-3">{submitError}</p>}
          <button type="submit" disabled={submitting} className="cab-btn cab-btn-primary w-full !h-12 lg:hidden">
            {submitting ? c.publishing : c.publish}
          </button>
          {guest && (
            <p className="text-[13px] text-[var(--dash-text-muted)]">{c.agree} <Link href={lp(locale, '/terms')} target="_blank" className="underline hover:text-[var(--dash-text)]">{c.terms}</Link>.</p>
          )}
        </form>

        <aside className="lg:sticky lg:top-24 space-y-4 order-first lg:order-none hidden lg:block">
          <div className="cab-card p-6">
            <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--dash-text)]">{c.asideTitle}</h2>
            <p className="mt-1 text-[15px] text-[var(--dash-text-muted)]">{c.asideText}</p>
            <button type="button" onClick={submit} disabled={submitting} className="cab-btn cab-btn-primary w-full mt-5 !h-12">
              {submitting ? c.publishing : c.publish}
            </button>
            <p className="mt-3 text-[13px] text-[var(--dash-text-muted)]">{c.moder}</p>
          </div>
          {stats && (
            <p className="px-2 text-[15px] leading-[22px] text-[var(--dash-text)]">
              {c.stats(String(stats.total_executors), stats.completed_orders.toLocaleString('uk-UA'), stats.average_rating.toFixed(1)).map((x, i) => i % 2 === 0 && i < 5 ? <strong key={i}>{x}</strong> : <span key={i}>{x}</span>)}
            </p>
          )}
        </aside>
      </div>

      {signIn && (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="signin-h">
          <div ref={signInRef} tabIndex={-1} className="relative w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white p-6 sm:p-8 outline-none">
            <button type="button" onClick={() => setSignIn(false)} aria-label={c.close} className="absolute top-4 right-4 w-10 h-10 rounded-full hover:bg-slate-100 flex items-center justify-center text-[var(--dash-text-muted)]">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" /></svg>
            </button>
            <h2 id="signin-h" className="pr-10 font-[family-name:var(--font-heading)] text-[22px] leading-7 font-bold text-[var(--dash-text)]">{c.signTitle}</h2>
            <p className="mt-2 mb-6 text-[15px] leading-[22px] text-[var(--dash-text-muted)]">{c.signText}</p>
            <SignInPanel lang={locale} askTelegram={false} onDone={submit} />
            <p className="mt-6 pt-5 border-t border-[var(--dash-border)] text-[13px] leading-5 text-[var(--dash-text-muted)]">{c.signBot}</p>
          </div>
        </div>
      )}
    </div>
  );
}
