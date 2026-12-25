import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { PlusIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { InstallSteps, Settings } from '../../components/Settings';
import { Avatar, Avatars, Sheet } from '../../components/ui';
import { useLists } from '../../hooks/useLists';
import { usePush } from '../../hooks/usePush';
import { useUser } from '../../hooks/useUser';
import { api, hueOf, isIOS, isStandalone, messageOf, store } from '../../lib/client';
import type { ListSummary } from '../../lib/types';

const IDEAS = ['Продукты', 'Аптека', 'Для дома', 'Подарки'];

function ListCard({ list }: { list: ListSummary }) {
  const left = list.total - list.bought;
  const more = left - list.preview.length;
  const status = !list.total ? 'Пока пусто' : left ? `Осталось ${left} из ${list.total}` : 'Всё куплено';
  return (
    <Link
      href={`/lists/${list.id}`}
      className={`${hueOf(list.id)} relative flex h-full overflow-hidden rounded-card bg-hue p-5 text-hue-ink transition active:scale-[0.98]`}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 bg-hue-deep transition-[width] duration-500"
        style={{ width: list.total ? `${(list.bought / list.total) * 100}%` : 0 }}
      />
      <span className="relative flex min-w-0 flex-1 flex-col">
        <span className="block text-[22px] font-bold leading-tight [overflow-wrap:anywhere]">{list.name}</span>
        {left > 0 && (
          <span className="mt-1 line-clamp-1 text-[16px]">
            {list.preview.join(', ')}
            {more > 0 && ` и ещё ${more}`}
          </span>
        )}
        <span className="mt-auto flex min-h-[48px] items-center pt-4 justify-between gap-3">
          <span className="text-[16px] font-semibold tabular-nums">{status}</span>
          {list.members.length > 1 && <Avatars people={list.members} />}
        </span>
      </span>
    </Link>
  );
}

function Tip({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const [hidden, setHidden] = useState(true);
  useEffect(() => setHidden(!!store.get(`tip:${id}`)), [id]);
  if (hidden) return null;
  return (
    <section className="hue-mint rise mb-4 rounded-card bg-card p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <h2 className="pt-2 text-[18px] font-bold leading-snug">{title}</h2>
        <button
          type="button"
          className="btn-icon -mr-2 text-soft"
          aria-label="Скрыть подсказку"
          onClick={() => {
            store.set(`tip:${id}`, true);
            setHidden(true);
          }}
        >
          <XMarkIcon className="h-5 w-5" strokeWidth={2} />
        </button>
      </div>
      {children}
    </section>
  );
}

function NewList({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setError('');
    }
  }, [open]);

  const create = async (value: string) => {
    if (!value.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const list = await api<{ id: string }>('/api/lists', 'POST', { name: value });
      await router.push(`/lists/${list.id}`);
    } catch (e) {
      setError(messageOf(e));
    }
    setBusy(false);
  };

  return (
    <Sheet open={open} onClose={onClose} title="Новый список">
      <form
        className="hue-mint"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          create(name);
        }}
      >
        <input
          data-autofocus
          className="field"
          value={name}
          maxLength={60}
          onChange={e => setName(e.target.value)}
          placeholder="Например, На выходные"
          aria-label="Название списка"
          enterKeyHint="done"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {IDEAS.map(idea => (
            <button
              key={idea}
              type="button"
              disabled={busy}
              className="min-h-[44px] rounded-full bg-hue px-4 text-[16px] font-medium text-hue-ink active:scale-95"
              onClick={() => create(idea)}
            >
              {idea}
            </button>
          ))}
        </div>
        {error && <p role="alert" className="mt-3 text-[15px] text-danger">{error}</p>}
        <button className="btn-main mt-5 w-full" disabled={busy || !name.trim()}>Создать</button>
      </form>
    </Sheet>
  );
}

export default function ListsPage() {
  const user = useUser();
  const { lists, error, reload } = useLists(user?.id);
  const push = usePush(user?.id);
  const [creating, setCreating] = useState(false);
  const [settings, setSettings] = useState(false);
  const [installable, setInstallable] = useState(false);

  useEffect(() => setInstallable(isIOS() && !isStandalone()), []);

  return (
    <>
      <Head>
        <title>Мои списки · U-List</title>
      </Head>
      <main className="mx-auto max-w-[960px] px-4 pb-[calc(var(--safe-b)+96px)] pt-[calc(env(safe-area-inset-top)+12px)]">
        <header className="mb-5 flex min-h-[56px] items-center justify-between px-1">
          <h1 className="text-[32px] font-extrabold tracking-[-0.02em]">Мои списки</h1>
          {user && (
            <button type="button" className="btn-icon" onClick={() => setSettings(true)} aria-label="Настройки">
              <Avatar person={{ id: user.id, name: user.name ?? null, email: user.email ?? null, image: user.image ?? null }} size={40} />
            </button>
          )}
        </header>

        {installable && (
          <Tip id="install" title="Поставьте U-List на экран «Домой»">
            <InstallSteps />
          </Tip>
        )}
        {push.status === 'off' && !installable && (
          <Tip id="push" title="Узнавайте, когда вас добавят в список">
            <button type="button" className="btn-main w-full sm:w-auto" disabled={push.busy} onClick={push.enable}>
              Включить уведомления
            </button>
            {push.error && <p role="alert" className="mt-3 text-[15px] text-danger">{push.error}</p>}
          </Tip>
        )}

        {error && (
          <p role="status" className="mb-4 rounded-[20px] bg-well px-5 py-3 text-[16px]">
            {error}{lists ? ' Показаны последние сохранённые списки.' : ''}{' '}
            <button type="button" className="min-h-[32px] font-semibold underline underline-offset-4" onClick={reload}>Повторить</button>
          </p>
        )}

        {!lists && !error && (
          <div className="grid gap-3 md:grid-cols-2" aria-label="Загрузка">
            {[0, 1, 2].map(i => <div key={i} className="bone h-[142px] !rounded-card" />)}
          </div>
        )}

        {lists?.length === 0 && (
          <div className="px-6 py-16 text-center">
            <h2 className="mb-2 text-[24px] font-bold">Начните с первого списка</h2>
            <p className="mx-auto max-w-[30ch] text-[17px] leading-relaxed text-soft">
              Создайте его и позовите тех, с кем вместе ходите за покупками.
            </p>
          </div>
        )}

        {!!lists?.length && (
          <ul className="grid gap-3 md:grid-cols-2">
            {lists.map(list => <li key={list.id}><ListCard list={list} /></li>)}
          </ul>
        )}
      </main>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 bg-gradient-to-t from-page from-60% to-transparent px-4 pb-[var(--safe-b)] pt-8">
        <button
          type="button"
          className="btn pointer-events-auto mx-auto flex w-full max-w-[420px] bg-brand text-on-brand"
          onClick={() => setCreating(true)}
        >
          <PlusIcon className="h-6 w-6" strokeWidth={2.4} />
          Новый список
        </button>
      </div>

      <NewList open={creating} onClose={() => setCreating(false)} />
      {user && (
        <Settings
          open={settings}
          onClose={() => setSettings(false)}
          push={push}
          user={{ id: user.id, name: user.name ?? null, email: user.email ?? null, image: user.image ?? null }}
        />
      )}
    </>
  );
}
