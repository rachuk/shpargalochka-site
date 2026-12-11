'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchAuth } from '@/lib/auth';
import { useAuth } from '@/providers/AuthProvider';
import { ExpertAvatar } from '@/components/cabinet/ExpertBits';
import ExpertProfile from '@/components/cabinet/ExpertProfile';
import SideDrawer from '@/components/cabinet/SideDrawer';
import NotifyWords from '@/components/cabinet/NotifyWords';
import { useRole } from '../layout';

const BOT_URL = 'https://t.me/Shpargalochka_bot';

export default function ProfilePage() {
  const { user, isLoading, logout, refreshUser } = useAuth();
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [preview, setPreview] = useState(false);
  const { role } = useRole();
  const asExpert = role === 'executor';

  useEffect(() => {
    if (!user) return;
    setName(user.name ?? '');
    setCity(user.city ?? '');
    setBio(user.bio ?? '');
  }, [user]);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 4000);
    return () => clearTimeout(t);
  }, [message]);

  const changed = !!user && (name !== (user.name ?? '') || city !== (user.city ?? '') || bio !== (user.bio ?? ''));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setMessage({ ok: false, text: 'Вкажіть ім’я' }); return; }
    setSaving(true);
    try {
      await fetchAuth('/clients/update_profile/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ str_name: name.trim(), city: city.trim(), more: bio.trim() }),
      });
      await refreshUser();
      setMessage({ ok: true, text: 'Зміни збережено' });
    } catch (err: unknown) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : 'Не вдалося зберегти' });
    } finally {
      setSaving(false);
    }
  }

  if (isLoading) {
    return <div className="flex justify-center py-20"><div className="w-8 h-8 border-3 border-[var(--dash-accent)] border-t-transparent rounded-full animate-spin" /></div>;
  }
  if (!user) return <p className="cab-card p-5 text-sm text-red-700">Не вдалося завантажити профіль.</p>;

  const input = 'w-full h-12 rounded-xl border border-transparent bg-slate-50 px-4 text-[15px] text-[var(--dash-text)] focus:outline-none focus:bg-white focus:border-[var(--dash-accent)]';

  return (
    <div className="space-y-6 max-w-4xl">
      <h1 className="font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">Профіль</h1>

      <section className="cab-card p-6 sm:p-7 flex flex-wrap items-center gap-5">
        <PhotoPicker name={user.name || user.login || 'Я'} photo={user.avatar} onChanged={refreshUser} hint={asExpert} />
        <div className="min-w-0">
          <p className="font-semibold text-xl text-[var(--dash-text)] truncate">{user.name || 'Без імені'}</p>
          <p className="text-[14px] text-[var(--dash-text-muted)]">
            {user.login ? `@${user.login} · ` : ''}{user.is_executor ? 'Замовник і експерт' : 'Замовник'}
          </p>
        </div>
        {asExpert && <button type="button" onClick={() => setPreview(true)} className="ml-auto cab-btn cab-btn-soft hidden sm:inline-flex">Як мене бачать замовники</button>}
      </section>
      {asExpert && (
        <button type="button" onClick={() => setPreview(true)} className="cab-btn cab-btn-soft w-full sm:hidden">Як мене бачать замовники</button>
      )}

      <form onSubmit={save} className="cab-card p-6 sm:p-7 space-y-6">
        <h2 className="font-semibold text-lg text-[var(--dash-text)]">Особисті дані</h2>
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="name" className="block text-[15px] font-semibold text-[var(--dash-text)] mb-2">Ім’я</label>
            <input id="name" value={name} onChange={e => setName(e.target.value)} maxLength={100} className={input} />
            <p className="mt-1.5 text-[13px] text-[var(--dash-text-muted)]">{asExpert ? 'Замовники бачать ім’я та першу літеру прізвища.' : 'Експертам приємніше звертатися на ім’я.'}</p>
          </div>
          <div>
            <label htmlFor="city" className="block text-[15px] font-semibold text-[var(--dash-text)] mb-2">Місто</label>
            <input id="city" value={city} onChange={e => setCity(e.target.value)} maxLength={100} className={input} />
          </div>
        </div>
        <div>
          <label htmlFor="bio" className="block text-[15px] font-semibold text-[var(--dash-text)] mb-2">{asExpert ? 'Про себе для замовників' : 'Про себе'}</label>
          <textarea id="bio" value={bio} onChange={e => setBio(e.target.value)} rows={asExpert ? 4 : 3} maxLength={299}
            placeholder={asExpert
              ? 'Наприклад: магістр економіки КНЕУ, 6 років пишу курсові з фінансів і менеджменту, роблю розрахунки в Excel, оформлюю за ДСТУ.'
              : 'Наприклад: КНЕУ, 3 курс, спеціальність «Фінанси». Так експерт підлаштує роботу під ваш виш.'}
            className="w-full rounded-xl border border-transparent bg-slate-50 px-4 py-3 text-[15px] leading-[22px] text-[var(--dash-text)] focus:outline-none focus:bg-white focus:border-[var(--dash-accent)] resize-y" />
        </div>
        {asExpert && <p className="-mt-3 text-[13px] text-[var(--dash-text-muted)]">Цей текст замовники бачать у вашому профілі, коли обирають експерта. Не вказуйте контакти.</p>}
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={!changed || saving} className="cab-btn cab-btn-primary">{saving ? 'Зберігаємо…' : 'Зберегти зміни'}</button>
          {message && <p role="status" className={`text-sm ${message.ok ? 'text-emerald-700' : 'text-red-600'}`}>{message.text}</p>}
        </div>
      </form>

      {asExpert && <NotifyWords />}

      <section className="grid gap-4 sm:grid-cols-2">
        <Link href="/dashboard/balance" className="cab-card cab-card-hover p-5 flex items-center gap-4 no-underline">
          <span className="w-11 h-11 rounded-full bg-[var(--dash-accent-bg)] text-[var(--dash-accent)] flex items-center justify-center shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6} aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M3 7.5A2.5 2.5 0 015.5 5h13A2.5 2.5 0 0121 7.5v9a2.5 2.5 0 01-2.5 2.5h-13A2.5 2.5 0 013 16.5v-9zM16 12h2" /></svg>
          </span>
          <span className="min-w-0">
            <span className="block font-semibold text-[var(--dash-text)]">Баланс і виведення</span>
            <span className="block text-[13px] text-[var(--dash-text-muted)]">Історія оплат, реквізити картки</span>
          </span>
        </Link>
        <Link href="/dashboard/referral" className="cab-card cab-card-hover p-5 flex items-center gap-4 no-underline">
          <span className="w-11 h-11 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6} aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M18 7.5v3m0 0v3m0-3h3m-3 0h-3M12.75 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM3 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 019.374 21C7.043 21 4.862 20.355 3 19.235z" /></svg>
          </span>
          <span className="min-w-0">
            <span className="block font-semibold text-[var(--dash-text)]">Запросити друзів</span>
            <span className="block text-[13px] text-[var(--dash-text-muted)]">25% комісії з кожної їхньої угоди</span>
          </span>
        </Link>
      </section>


      <section className="cab-card p-6 sm:p-7">
        <h2 className="font-semibold text-lg text-[var(--dash-text)]">Сповіщення</h2>
        <p className="mt-2 text-[15px] leading-[22px] text-[var(--dash-text-muted)] max-w-2xl">
          {user.telegram_linked === false
            ? 'Сповіщення приходять на сайт, у браузер і на пошту — оберіть, які саме. Підключіть Telegram, щоб отримувати їх ще й у боті.'
            : asExpert ? 'Нові завдання з ваших предметів, повідомлення замовників і зміни статусу замовлень приходять у Telegram-бот і на сайт. Оберіть, що ще дублювати в браузер і на пошту.'
            : 'Нові відгуки, повідомлення експертів і зміни статусу завдань приходять у Telegram-бот і на сайт. Оберіть, що ще дублювати в браузер і на пошту.'}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/dashboard/settings" className="cab-btn cab-btn-primary">Налаштувати сповіщення</Link>
          {user.telegram_linked !== false
            ? <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="cab-btn cab-btn-outline">Відкрити бота</a>
            : <Link href="/dashboard/settings#logins-h" className="cab-btn cab-btn-outline">Підключити Telegram</Link>}
        </div>
      </section>

      <button type="button" onClick={logout} className="py-2 -my-2 text-sm font-semibold text-red-600 hover:underline">Вийти з акаунта</button>
      {asExpert && (
        <SideDrawer open={preview} onClose={() => setPreview(false)} label="Ваш профіль очима замовника">
          <ExpertProfile executorId={user.id} name={user.name || 'Експерт'} />
        </SideDrawer>
      )}
    </div>
  );
}

/** The profile photo with «Змінити фото» / «Прибрати»; the server crops it to a square. */
function PhotoPicker({ name, photo, onChanged, hint }: { name: string; photo: string | null; onChanged: () => Promise<unknown> | void; hint: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function upload(file: File) {
    setError('');
    if (file.size > 8 * 1024 * 1024) { setError('Фото завелике: до 8 МБ'); return; }
    setBusy(true);
    try {
      const body = new FormData();
      body.append('file', file);
      await fetchAuth('/clients/avatar/', { method: 'POST', body });
      await onChanged();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Не вдалося завантажити фото');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try { await fetchAuth('/clients/avatar/', { method: 'DELETE' }); await onChanged(); } catch { setError('Не вдалося прибрати фото'); } finally { setBusy(false); }
  }

  return (
    <div className="flex items-center gap-4">
      <div className={busy ? 'opacity-50' : ''}><ExpertAvatar name={name} size={72} withPill={false} photo={photo} /></div>
      <div className="flex flex-col items-start gap-1">
        <label className="cab-btn cab-btn-soft !h-9 cursor-pointer">
          {busy ? 'Завантажуємо…' : photo ? 'Змінити фото' : 'Додати фото'}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy}
            onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f); }} />
        </label>
        {photo && !busy && <button type="button" onClick={remove} className="text-[13px] text-[var(--dash-text-muted)] hover:text-red-600 underline underline-offset-2">Прибрати</button>}
        {hint && !photo && <span className="text-[12px] text-[var(--dash-text-muted)] max-w-[220px]">Експертів з фото обирають частіше</span>}
        {error && <span role="alert" className="text-[13px] text-red-600">{error}</span>}
      </div>
    </div>
  );
}
