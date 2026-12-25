import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { ArrowRightStartOnRectangleIcon, ArrowUturnLeftIcon, PencilIcon, TrashIcon } from '@heroicons/react/24/outline';
import { api, messageOf } from '../lib/client';
import type { ListDetail } from '../lib/types';
import { Confirm, Sheet, showError } from './ui';

export function ListMenu({ open, onClose, list, me, onChange, onUncheckAll }: {
  open: boolean;
  onClose: () => void;
  list: ListDetail;
  me: string;
  onChange: () => void;
  onUncheckAll: () => void;
}) {
  const router = useRouter();
  const [step, setStep] = useState<'rename' | 'delete' | 'leave' | null>(null);
  const [name, setName] = useState(list.name);
  const [error, setError] = useState('');
  const isOwner = list.ownerId === me;
  const alone = list.members.length === 1;
  const bought = list.products.some(p => p.checked);

  useEffect(() => {
    if (step === 'rename') {
      setName(list.name);
      setError('');
    }
  }, [step]); // eslint-disable-line

  const go = (next: typeof step) => {
    onClose();
    setStep(next);
  };

  const quit = async (path: string, body?: unknown) => {
    try {
      await api(path, 'DELETE', body);
      router.replace('/lists');
    } catch (e) {
      setStep(null);
      showError(messageOf(e));
    }
  };

  const item = 'flex min-h-[56px] w-full items-center gap-4 text-left text-[17px] font-medium';

  return (
    <>
      <Sheet open={open} onClose={onClose} title={list.name}>
        <div className="divide-y divide-line">
          <button type="button" className={item} onClick={() => go('rename')}>
            <PencilIcon className="h-6 w-6 text-soft" />Переименовать
          </button>
          {bought && (
            <button
              type="button"
              className={item}
              onClick={() => {
                onUncheckAll();
                onClose();
              }}
            >
              <ArrowUturnLeftIcon className="h-6 w-6 text-soft" />Купить всё заново
            </button>
          )}
          {!alone && (
            <button type="button" className={item} onClick={() => go('leave')}>
              <ArrowRightStartOnRectangleIcon className="h-6 w-6 text-soft" />Выйти из списка
            </button>
          )}
          {isOwner && (
            <button type="button" className={`${item} text-danger`} onClick={() => go('delete')}>
              <TrashIcon className="h-6 w-6" />Удалить список
            </button>
          )}
        </div>
      </Sheet>

      <Sheet open={step === 'rename'} onClose={() => setStep(null)} title="Название списка">
        <form
          onSubmit={async e => {
            e.preventDefault();
            try {
              await api(`/api/lists/${list.id}`, 'PATCH', { name });
              onChange();
              setStep(null);
            } catch (err) {
              setError(messageOf(err));
            }
          }}
        >
          <input data-autofocus className="field" value={name} maxLength={60} onChange={e => setName(e.target.value)} aria-label="Название" enterKeyHint="done" />
          {error && <p role="alert" className="mt-3 text-[15px] text-danger">{error}</p>}
          <button className="btn-main mt-4 w-full" disabled={!name.trim()}>Сохранить</button>
        </form>
      </Sheet>

      <Confirm
        open={step === 'delete'}
        onClose={() => setStep(null)}
        title="Удалить список?"
        text={`«${list.name}» и все продукты в нём исчезнут${alone ? '' : ' у всех участников'}. Вернуть их не получится.`}
        action="Удалить список"
        onConfirm={() => quit(`/api/lists/${list.id}`)}
      />
      <Confirm
        open={step === 'leave'}
        onClose={() => setStep(null)}
        title="Выйти из списка?"
        text={
          isOwner
            ? 'Список останется у других участников, а владельцем станет тот, кто в нём дольше всех.'
            : 'Список останется у других участников. Вернуться можно будет по приглашению.'
        }
        action="Выйти из списка"
        onConfirm={() => quit(`/api/lists/${list.id}/users`, { userId: me })}
      />
    </>
  );
}
