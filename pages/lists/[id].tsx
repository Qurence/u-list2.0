import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { ArrowPathIcon, ChevronLeftIcon, EllipsisHorizontalIcon, PlusIcon } from '@heroicons/react/24/outline';
import { ListMenu } from '../../components/ListMenu';
import { Members } from '../../components/Members';
import { ProductEditor } from '../../components/ProductEditor';
import { Avatars, CheckCircle, showError, showUndo } from '../../components/ui';
import { useList } from '../../hooks/useList';
import { useUser } from '../../hooks/useUser';
import { hueOf } from '../../lib/client';
import type { Product } from '../../lib/types';

/** «Молоко x2» → два молока */
function parseProduct(text: string) {
  const name = text.trim().replace(/\s+/g, ' ');
  const match = name.match(/^(.+?)\s*[xх×*]\s*(\d{1,3})$/i);
  const quantity = match ? Number(match[2]) : 1;
  return match && quantity > 0 && /\s[xх×*]|[×*]/i.test(name) ? { name: match[1].trim(), quantity } : { name, quantity: 1 };
}

function Row({ product, onToggle, onEdit }: { product: Product; onToggle: () => void; onEdit: () => void }) {
  return (
    <li id={`p-${product.id}`} className="flex items-center rounded-[20px]">
      <button
        type="button"
        role="checkbox"
        aria-checked={product.checked}
        onClick={onToggle}
        className="flex min-h-[56px] min-w-0 flex-1 items-center gap-4 py-2 pl-3 text-left text-[18px] leading-snug"
      >
        <CheckCircle on={product.checked} />
        <span className={`min-w-0 [overflow-wrap:anywhere] ${product.checked ? 'text-soft line-through' : ''}`}>{product.name}</span>
        {product.quantity > 1 && (
          <span className="ml-auto shrink-0 rounded-full bg-hue px-3 py-1 text-[15px] font-semibold tabular-nums text-hue-ink">
            {product.quantity} шт
          </span>
        )}
      </button>
      <button type="button" className="btn-icon text-soft" onClick={onEdit} aria-label={`Изменить: ${product.name}`}>
        <EllipsisHorizontalIcon className="h-6 w-6" strokeWidth={2} />
      </button>
    </li>
  );
}

export default function ListPage() {
  const router = useRouter();
  const user = useUser();
  const listId = typeof router.query.id === 'string' ? router.query.id : undefined;
  const { list, error, gone, waiting, reload, add, edit, uncheckAll, remove, restore } = useList(user?.id, listId, showError);

  const [text, setText] = useState('');
  const [sheet, setSheet] = useState<'menu' | 'members' | null>(null);
  const [editing, setEditing] = useState<Product | null>(null);
  // Отмеченный продукт ненадолго остаётся на месте, чтобы было видно, что нажалось
  const [held, setHeld] = useState<Record<string, boolean>>({});
  const input = useRef<HTMLInputElement>(null);
  const added = useRef<string | null>(null);

  const hue = listId ? hueOf(listId) : 'hue-none';

  useEffect(() => {
    if (!gone) return;
    showError('Этот список больше недоступен');
    router.replace('/lists');
  }, [gone, router]);

  // Фон под «резинкой» прокрутки и строкой состояния — в цвет списка
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add(hue);
    root.style.background = 'var(--hue)';
    return () => {
      root.classList.remove(hue);
      root.style.background = '';
    };
  }, [hue]);

  const products = list?.products;
  useEffect(() => {
    if (!added.current) return;
    document.getElementById(`p-${added.current}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    added.current = null;
  }, [products]);

  const { active, bought, left } = useMemo(() => {
    const sorted = [...(products ?? [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const inBought = (p: Product) => held[p.id] ?? p.checked;
    return {
      active: sorted.filter(p => !inBought(p)),
      bought: sorted.filter(inBought),
      left: sorted.filter(p => !p.checked).length,
    };
  }, [products, held]);

  const total = products?.length ?? 0;

  const toggle = (p: Product) => {
    setHeld(h => ({ ...h, [p.id]: h[p.id] ?? p.checked }));
    setTimeout(() => setHeld(({ [p.id]: _, ...rest }) => rest), 450);
    edit(p.id, { checked: !p.checked });
  };

  const drop = (items: Product[], message: string) => {
    remove(items);
    showUndo(message, () => restore(items));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const draft = parseProduct(text);
    if (!draft.name) return;
    setText('');
    input.current?.focus();
    const same = products?.find(p => p.name.toLowerCase() === draft.name.toLowerCase());
    if (!same) {
      added.current = add(draft);
      return;
    }
    // Такой продукт уже есть: возвращаем его из купленных, а не заводим второй
    added.current = same.id;
    if (same.checked) edit(same.id, { checked: false, quantity: draft.quantity });
    else {
      if (draft.quantity > 1) edit(same.id, { quantity: draft.quantity });
      showError(`«${same.name}» уже в списке`);
      document.getElementById(`p-${same.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      added.current = null;
    }
  };

  const ready = list && user;

  return (
    <>
      <Head>
        <title>{list ? `${list.name} · U-List` : 'U-List'}</title>
      </Head>
      <div className={`${hue} mx-auto flex min-h-[100dvh] max-w-[720px] flex-col bg-hue`}>
        <header className="px-4 pb-5 pt-[calc(env(safe-area-inset-top)+8px)] text-hue-ink">
          <div className="-mx-1 flex items-center justify-between">
            <button type="button" className="btn-icon" onClick={() => router.push('/lists')} aria-label="Мои списки">
              <ChevronLeftIcon className="h-6 w-6" strokeWidth={2.4} />
            </button>
            {ready && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  className="flex min-h-[44px] items-center gap-2 rounded-full px-2 text-[16px] font-semibold active:scale-95"
                  onClick={() => setSheet('members')}
                >
                  <Avatars people={list.members} size={30} />
                  {list.members.length === 1 ? 'Пригласить' : <span className="sr-only">Участники</span>}
                </button>
                <button type="button" className="btn-icon" onClick={() => setSheet('menu')} aria-label="Действия со списком">
                  <EllipsisHorizontalIcon className="h-7 w-7" strokeWidth={2} />
                </button>
              </div>
            )}
          </div>
          <div className="px-2 pt-3">
            {list ? (
              <>
                <h1 className="text-[30px] font-extrabold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere]">{list.name}</h1>
                <p className="mt-1 text-[17px] tabular-nums" aria-live="polite">
                  {!total ? 'Пока пусто' : left ? `Осталось ${left} из ${total}` : 'Всё куплено'}
                </p>
                <div className={`mt-4 h-2.5 overflow-hidden rounded-full bg-hue-deep ${total ? '' : 'invisible'}`} aria-hidden>
                  <div
                    className="h-full rounded-full bg-hue-solid transition-[width] duration-500"
                    style={{ width: total ? `${((total - left) / total) * 100}%` : 0 }}
                  />
                </div>
              </>
            ) : (
              <div className="h-[92px]" />
            )}
          </div>
        </header>

        <main className="flex-1 rounded-t-[32px] bg-card px-2 pb-6 pt-3 sm:px-4">
          {(waiting || error) && (
            <p role="status" className="mx-2 mb-2 flex items-center gap-3 rounded-[20px] bg-well px-4 py-3 text-[16px]">
              <ArrowPathIcon className="h-5 w-5 shrink-0" strokeWidth={2} />
              <span className="flex-1">
                {waiting ? 'Нет связи. Изменения сохранены здесь и отправятся позже.' : error}
              </span>
              {!waiting && (
                <button type="button" className="min-h-[32px] font-semibold underline underline-offset-4" onClick={reload}>Повторить</button>
              )}
            </p>
          )}

          {!list && !error && (
            <div className="grid gap-7 px-3 py-4" aria-label="Загрузка">
              {['60%', '40%', '72%', '50%'].map(width => (
                <div key={width} className="flex items-center gap-4">
                  <div className="bone h-7 w-7" />
                  <div className="bone h-4" style={{ width }} />
                </div>
              ))}
            </div>
          )}

          {list && !total && (
            <div className="px-6 py-14 text-center">
              <h2 className="mb-2 text-[22px] font-bold">Что нужно купить?</h2>
              <p className="mx-auto max-w-[30ch] text-[17px] leading-relaxed text-soft">
                Пишите внизу по одному продукту. Можно сразу с количеством: «Молоко x2».
              </p>
            </div>
          )}

          <ul>
            {active.map(p => <Row key={p.id} product={p} onToggle={() => toggle(p)} onEdit={() => setEditing(p)} />)}
          </ul>

          {bought.length > 0 && (
            <section>
              <div className="mt-3 flex items-center justify-between px-3">
                <h2 className="text-[16px] font-semibold text-soft">Куплено: {bought.length}</h2>
                <button
                  type="button"
                  className="min-h-[44px] text-[16px] font-semibold text-hue-solid"
                  onClick={() => drop(bought, bought.length === 1 ? `«${bought[0].name}» убран` : `Убрано: ${bought.length}`)}
                >
                  Убрать купленное
                </button>
              </div>
              <ul>
                {bought.map(p => <Row key={p.id} product={p} onToggle={() => toggle(p)} onEdit={() => setEditing(p)} />)}
              </ul>
            </section>
          )}
        </main>

        <form
          onSubmit={submit}
          className="sticky z-10 flex gap-2 border-t border-line bg-card px-4 pt-3"
          style={{ bottom: 'var(--kb)', paddingBottom: 'var(--safe-b)' }}
        >
          <input
            ref={input}
            className="field"
            value={text}
            maxLength={120}
            disabled={!ready}
            onChange={e => setText(e.target.value)}
            placeholder="Добавить продукт"
            aria-label="Новый продукт"
            enterKeyHint="send"
            autoComplete="off"
          />
          <button
            className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full bg-hue-solid text-hue-on transition active:scale-90 disabled:opacity-40"
            disabled={!text.trim()}
            aria-label="Добавить"
          >
            <PlusIcon className="h-6 w-6" strokeWidth={2.6} />
          </button>
        </form>

        {ready && (
          <>
            <ProductEditor
              product={editing}
              onClose={() => setEditing(null)}
              onSave={change => editing && edit(editing.id, change)}
              onRemove={() => editing && drop([editing], `«${editing.name}» убран`)}
            />
            <Members open={sheet === 'members'} onClose={() => setSheet(null)} list={list} me={user.id} onChange={reload} />
            <ListMenu
              open={sheet === 'menu'}
              onClose={() => setSheet(null)}
              list={list}
              me={user.id}
              onChange={reload}
              onUncheckAll={uncheckAll}
            />
          </>
        )}
      </div>
    </>
  );
}
