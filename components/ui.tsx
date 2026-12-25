import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import { CheckIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { displayName, hueOf } from '../lib/client';
import type { Person } from '../lib/types';

/** Панель снизу на телефоне, окно по центру на большом экране. */
export function Sheet({ open, onClose, title, children }: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) {
      dialog.showModal();
      (dialog.querySelector<HTMLElement>('[data-autofocus]') ?? dialog).focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-labelledby={titleId}
      className="sheet"
      onClose={onClose}
      onClick={e => e.target === ref.current && onClose()}
    >
      {open && (
        <div className="px-5 pt-5" style={{ paddingBottom: 'calc(var(--safe-b) + 12px)' }}>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id={titleId} className="min-w-0 text-[22px] font-bold leading-tight [overflow-wrap:anywhere]">{title}</h2>
            <button type="button" className="btn-icon -mr-1 bg-well text-soft" onClick={onClose} aria-label="Закрыть">
              <XMarkIcon className="h-5 w-5" strokeWidth={2.2} />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function Confirm({ open, onClose, title, text, action, onConfirm }: {
  open: boolean;
  onClose: () => void;
  title: string;
  text: string;
  action: string;
  onConfirm: () => Promise<unknown> | void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="mb-6 text-[17px] leading-relaxed text-soft">{text}</p>
      <div className="grid gap-2">
        <button
          type="button"
          className="btn-danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onConfirm();
            setBusy(false);
          }}
        >
          {action}
        </button>
        <button type="button" className="btn-soft" onClick={onClose}>Отмена</button>
      </div>
    </Sheet>
  );
}

export function Avatar({ person, size = 32 }: { person: Person; size?: number }) {
  const [broken, setBroken] = useState(false);
  const name = displayName(person);
  const style = { width: size, height: size, fontSize: size * 0.42 };
  if (person.image && !broken) {
    return (
      <img
        src={person.image}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="shrink-0 rounded-full object-cover"
        style={style}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={`${hueOf(person.id)} grid shrink-0 place-items-center rounded-full bg-hue-solid font-semibold text-hue-on`}
      style={style}
    >
      {name[0]?.toUpperCase()}
    </span>
  );
}

export function Avatars({ people, size = 28 }: { people: Person[]; size?: number }) {
  const shown = people.slice(0, people.length > 4 ? 3 : 4);
  const extra = people.length - shown.length;
  return (
    <span className="flex -space-x-2" role="img" aria-label={`Участники: ${people.map(displayName).join(', ')}`}>
      {shown.map(p => (
        <span key={p.id} className="rounded-full ring-2 ring-hue">
          <Avatar person={p} size={size} />
        </span>
      ))}
      {extra > 0 && (
        <span
          className="grid place-items-center rounded-full bg-hue-deep text-[12px] font-semibold text-hue-ink ring-2 ring-hue"
          style={{ width: size, height: size }}
        >
          +{extra}
        </span>
      )}
    </span>
  );
}

export function CheckCircle({ on }: { on: boolean }) {
  return (
    <span
      data-on={on}
      className={`check grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 transition-colors ${
        on ? 'border-hue-solid bg-hue-solid text-hue-on' : 'ring-empty'
      }`}
    >
      <CheckIcon className="h-4 w-4" strokeWidth={3.2} />
    </span>
  );
}

export function Switch({ label, hint, checked, disabled, onChange }: {
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex min-h-[56px] w-full items-center gap-4 py-2 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-medium">{label}</span>
        {hint && <span className="block text-[15px] text-soft">{hint}</span>}
      </span>
      <span className={`h-8 w-[52px] shrink-0 rounded-full p-1 transition-colors ${checked ? 'bg-brand' : 'bg-line'}`}>
        <span className={`block h-6 w-6 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  );
}

export const showError = (message: string) => toast(message, { id: message });

export function showUndo(message: string, undo: () => void) {
  toast(
    t => (
      <span className="flex items-center gap-3">
        <span className="line-clamp-2 [overflow-wrap:anywhere]">{message}</span>
        <button
          type="button"
          className="-my-1 -mr-2 min-h-[44px] shrink-0 rounded-full px-3 font-semibold underline underline-offset-4"
          onClick={() => {
            toast.dismiss(t.id);
            undo();
          }}
        >
          Вернуть
        </button>
      </span>
    ),
    { id: 'undo', duration: 6000 },
  );
}

export function Logo({ size = 40 }: { size?: number }) {
  return <img src="/icons/icon-192.png" alt="" width={size} height={size} style={{ borderRadius: size * 0.24 }} />;
}
