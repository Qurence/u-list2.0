import { useEffect, useState } from 'react';
import { MinusIcon, PlusIcon } from '@heroicons/react/24/outline';
import type { Product } from '../lib/types';
import { Sheet } from './ui';

export function ProductEditor({ product, onClose, onSave, onRemove }: {
  product: Product | null;
  onClose: () => void;
  onSave: (change: { name: string; quantity: number }) => void;
  onRemove: () => void;
}) {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (product) {
      setName(product.name);
      setQuantity(product.quantity);
    }
  }, [product]);

  const step = 'btn-icon h-[52px] w-[52px] bg-hue text-hue-ink disabled:opacity-40';

  return (
    <Sheet open={!!product} onClose={onClose} title="Изменить продукт">
      <form
        onSubmit={e => {
          e.preventDefault();
          if (!name.trim() || !product) return;
          if (name.trim() !== product.name || quantity !== product.quantity) onSave({ name: name.trim(), quantity });
          onClose();
        }}
      >
        <input className="field" value={name} maxLength={120} onChange={e => setName(e.target.value)} aria-label="Название" enterKeyHint="done" />
        <div className="my-4 flex items-center justify-between pl-1">
          <span className="text-[17px] font-medium">Количество</span>
          <div className="flex items-center gap-2">
            <button type="button" className={step} disabled={quantity <= 1} onClick={() => setQuantity(q => q - 1)} aria-label="Меньше">
              <MinusIcon className="h-5 w-5" strokeWidth={2.6} />
            </button>
            <output className="w-12 text-center text-[20px] font-bold tabular-nums">{quantity}</output>
            <button type="button" className={step} disabled={quantity >= 999} onClick={() => setQuantity(q => q + 1)} aria-label="Больше">
              <PlusIcon className="h-5 w-5" strokeWidth={2.6} />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className="btn-danger"
            onClick={() => {
              onRemove();
              onClose();
            }}
          >
            Удалить
          </button>
          <button className="btn-main" disabled={!name.trim()}>Сохранить</button>
        </div>
      </form>
    </Sheet>
  );
}
