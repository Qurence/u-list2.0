import { signOut } from 'next-auth/react';
import { ArrowUpOnSquareIcon, BellIcon, PlusIcon } from '@heroicons/react/24/outline';
import { displayName, store } from '../lib/client';
import { resetOutbox } from '../lib/outbox';
import type { Person } from '../lib/types';
import { forgetDevice, type usePush } from '../hooks/usePush';
import { Avatar, Sheet, Switch } from './ui';

type Push = ReturnType<typeof usePush>;

export function InstallSteps() {
  const steps = [
    {
      icon: <ArrowUpOnSquareIcon className="h-5 w-5" strokeWidth={2} />,
      text: <>Нажмите <b>«Поделиться»</b>. В новых версиях iOS кнопка спрятана за «•••»</>,
    },
    { icon: <PlusIcon className="h-5 w-5" strokeWidth={2.4} />, text: <>Выберите <b>«На экран „Домой“»</b> и нажмите «Добавить»</> },
    { icon: <BellIcon className="h-5 w-5" strokeWidth={2} />, text: <>Откройте U-List с экрана «Домой», войдите и включите уведомления</> },
  ];
  return (
    <ol className="grid gap-4">
      {steps.map((step, i) => (
        <li key={i} className="flex items-center gap-4 text-[16px] leading-snug">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[16px] bg-hue text-hue-ink">{step.icon}</span>
          <span>{step.text}</span>
        </li>
      ))}
    </ol>
  );
}

function Notifications({ push }: { push: Push }) {
  const { status, prefs, busy, error, enable, disable, change } = push;
  const note = (text: string) => <p className="text-[16px] leading-relaxed text-soft">{text}</p>;

  return (
    <>
      {status === 'loading' && note('Проверяем…')}
      {status === 'unsupported' && note('Этот браузер не умеет показывать уведомления.')}
      {status === 'unavailable' && note('Сейчас уведомления недоступны. Попробуйте позже.')}
      {status === 'denied' &&
        note('Уведомления запрещены. Разрешите их в настройках телефона или браузера: «Уведомления» → U-List.')}
      {status === 'needs-install' && (
        <>
          <p className="mb-4 text-[16px] leading-relaxed text-soft">
            На iPhone уведомления работают, когда U-List добавлен на экран «Домой»:
          </p>
          <InstallSteps />
        </>
      )}
      {status === 'off' && (
        <>
          <p className="mb-4 text-[16px] leading-relaxed text-soft">
            Сообщим, когда вас добавят в список или кто-то допишет продукты.
          </p>
          <button type="button" className="btn-main w-full" disabled={busy} onClick={enable}>Включить уведомления</button>
        </>
      )}
      {status === 'on' && (
        <div className="divide-y divide-line">
          <Switch
            label="Приглашения"
            hint="Вас добавили или кто-то принял приглашение"
            checked={prefs.notifyInvites}
            disabled={busy}
            onChange={notifyInvites => change({ notifyInvites })}
          />
          <Switch
            label="Новые продукты"
            hint="Не чаще раза в 10 минут на список"
            checked={prefs.notifyProducts}
            disabled={busy}
            onChange={notifyProducts => change({ notifyProducts })}
          />
          <button type="button" className="min-h-[52px] w-full text-left text-[16px] font-medium text-soft" disabled={busy} onClick={disable}>
            Отключить на этом устройстве
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-[15px] text-danger">{error}</p>}
    </>
  );
}

export async function leaveAccount() {
  await forgetDevice().catch(() => {});
  resetOutbox();
  store.clear();
  await signOut({ callbackUrl: '/' });
}

export function Settings({ open, onClose, user, push }: { open: boolean; onClose: () => void; user: Person; push: Push }) {
  return (
    <Sheet open={open} onClose={onClose} title="Настройки">
      <div className="hue-mint">
        <div className="mb-6 flex items-center gap-4">
          <Avatar person={user} size={52} />
          <div className="min-w-0">
            <p className="truncate text-[18px] font-semibold">{displayName(user)}</p>
            {user.name && <p className="truncate text-[15px] text-soft">{user.email}</p>}
          </div>
        </div>
        <h3 className="mb-2 text-[17px] font-bold">Уведомления</h3>
        <Notifications push={push} />
        <button type="button" className="btn-soft mt-6 w-full" onClick={leaveAccount}>Выйти из аккаунта</button>
      </div>
    </Sheet>
  );
}
