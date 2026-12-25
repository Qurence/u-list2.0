import { useEffect, useState } from 'react';
import { LinkIcon } from '@heroicons/react/24/outline';
import { api, displayName, messageOf } from '../lib/client';
import type { ListDetail, Person } from '../lib/types';
import { Avatar, Confirm, Sheet, showError } from './ui';

export function Members({ open, onClose, list, me, onChange }: {
  open: boolean;
  onClose: () => void;
  list: ListDetail;
  me: string;
  onChange: () => void;
}) {
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [email, setEmail] = useState('');
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<Person | null>(null);
  const isOwner = list.ownerId === me;

  // Ссылку готовим заранее: iPhone открывает «Поделиться» только сразу после нажатия
  useEffect(() => {
    if (!open) return;
    setNote(null);
    setCopied(false);
    setEmail('');
    api<{ path: string }>(`/api/lists/${list.id}/invite`, 'POST')
      .then(({ path }) => setLink(location.origin + path))
      .catch(e => setNote({ ok: false, text: messageOf(e) }));
  }, [open, list.id]);

  const share = async () => {
    const data = { title: `Список «${list.name}»`, text: `Присоединяйтесь к списку «${list.name}» в U-List`, url: link };
    try {
      if (navigator.share && navigator.maxTouchPoints > 0) await navigator.share(data);
      else {
        await navigator.clipboard.writeText(link);
        setCopied(true);
      }
    } catch (e) {
      if ((e as DOMException).name !== 'AbortError') setNote({ ok: false, text: `Скопируйте ссылку: ${link}` });
    }
  };

  const invite = async () => {
    setBusy(true);
    setNote(null);
    try {
      const { name } = await api<{ name: string }>(`/api/lists/${list.id}/users`, 'POST', { email });
      setNote({ ok: true, text: `${name} теперь в списке` });
      setEmail('');
      onChange();
    } catch (e) {
      setNote({ ok: false, text: messageOf(e) });
    }
    setBusy(false);
  };

  const remove = async (person: Person) => {
    try {
      await api(`/api/lists/${list.id}/users`, 'DELETE', { userId: person.id });
      onChange();
    } catch (e) {
      showError(messageOf(e));
    }
    setRemoving(null);
  };

  return (
    <>
      <Sheet open={open} onClose={onClose} title="Участники">
        <ul className="mb-5">
          {list.members.map(person => (
            <li key={person.id} className="flex min-h-[60px] items-center gap-3">
              <Avatar person={person} size={42} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[17px] font-medium">
                  {displayName(person)}
                  {person.id === me && <span className="text-soft"> (вы)</span>}
                </p>
                {person.id === list.ownerId && <p className="text-[15px] text-soft">Владелец</p>}
              </div>
              {isOwner && person.id !== me && (
                <button
                  type="button"
                  className="min-h-[44px] px-2 text-[16px] font-medium text-danger"
                  onClick={() => {
                    onClose();
                    setRemoving(person);
                  }}
                >
                  Убрать
                </button>
              )}
            </li>
          ))}
        </ul>

        <button type="button" className="btn-main w-full" disabled={!link} onClick={share}>
          <LinkIcon className="h-5 w-5" strokeWidth={2.2} />
          {copied ? 'Ссылка скопирована' : 'Отправить приглашение'}
        </button>
        <p className="mb-5 mt-2 text-center text-[15px] text-soft">Ссылка действует неделю</p>

        <form
          className="flex gap-2"
          onSubmit={e => {
            e.preventDefault();
            invite();
          }}
        >
          <input
            className="field"
            type="email"
            inputMode="email"
            autoCapitalize="none"
            autoComplete="off"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Или почта Google"
            aria-label="Почта участника"
          />
          <button className="btn-soft shrink-0" disabled={busy || !email.trim()}>Добавить</button>
        </form>
        {note && (
          <p role="status" className={`mt-3 text-[15px] [overflow-wrap:anywhere] ${note.ok ? 'text-soft' : 'text-danger'}`}>{note.text}</p>
        )}
      </Sheet>

      <Confirm
        open={!!removing}
        onClose={() => setRemoving(null)}
        title="Убрать участника?"
        text={removing ? `${displayName(removing)} больше не увидит этот список.` : ''}
        action="Убрать"
        onConfirm={() => (removing ? remove(removing) : undefined)}
      />
    </>
  );
}
