import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { signIn, useSession } from 'next-auth/react';
import { Avatars, CheckCircle, Logo } from '../components/ui';

/** Возвращаем только на страницы своего сайта. */
function nextPath(value: unknown) {
  return typeof value === 'string' && /^\/[^/\\]/.test(value) ? value : '/lists';
}

const DEMO = ['Молоко', 'Яйца', 'Хлеб', 'Помидоры'];
const DEMO_PEOPLE = ['Аня', 'Миша'].map((name, i) => ({ id: `demo-${i + 2}`, name, email: null, image: null }));

export function GoogleButton({ callbackUrl, children }: { callbackUrl: string; children: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn w-full bg-brand text-on-brand"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        signIn('google', { callbackUrl }).catch(() => setBusy(false));
      }}
    >
      {children}
    </button>
  );
}

export default function Home() {
  const { status } = useSession();
  const router = useRouter();
  const next = nextPath(router.query.next);
  const [bought, setBought] = useState([true, false, false, false]);
  const left = bought.filter(b => !b).length;

  useEffect(() => {
    if (status === 'authenticated' && router.isReady) router.replace(next);
  }, [status, router, next]);

  if (status !== 'unauthenticated') {
    return (
      <div className="grid min-h-[100dvh] place-items-center">
        <Logo size={72} />
      </div>
    );
  }

  return (
    <main className="mx-auto grid min-h-[100dvh] max-w-[1040px] content-center gap-10 px-5 pb-[calc(var(--safe-b)+20px)] pt-[calc(env(safe-area-inset-top)+28px)] md:grid-cols-2 md:items-center md:gap-20">
      <div>
        <div className="mb-8 flex items-center gap-3 text-[20px] font-bold">
          <Logo size={44} />
          U-List
        </div>
        <h1 className="mb-4 text-balance text-[40px] font-extrabold leading-[1.05] tracking-[-0.02em] sm:text-[52px]">
          Один список покупок на всех
        </h1>
        <p className="mb-8 max-w-[34ch] text-[19px] leading-relaxed text-soft">
          Дома дописали молоко — вы уже видите его в магазине.
        </p>
        <div className="max-w-[380px]">
          <GoogleButton callbackUrl={next}>Войти через Google</GoogleButton>
          {router.query.error && (
            <p role="alert" className="mt-4 text-[16px] text-danger">Не получилось войти. Попробуйте ещё раз.</p>
          )}
        </div>
      </div>

      <section aria-label="Пример списка" className="hue-peach overflow-hidden rounded-[36px] bg-hue">
        <div className="flex items-end justify-between px-6 pb-5 pt-6 text-hue-ink">
          <div>
            <h2 className="text-[24px] font-bold">На ужин</h2>
            <p className="text-[16px]">{left ? `Осталось ${left} из ${DEMO.length}` : 'Всё куплено'}</p>
          </div>
          <Avatars people={DEMO_PEOPLE} size={34} />
        </div>
        <ul className="rounded-t-[32px] bg-card px-3 py-3">
          {DEMO.map((name, i) => (
            <li key={name}>
              <button
                type="button"
                role="checkbox"
                aria-checked={bought[i]}
                className="flex min-h-[56px] w-full items-center gap-4 rounded-[20px] px-3 text-left text-[18px]"
                onClick={() => setBought(b => b.map((v, j) => (i === j ? !v : v)))}
              >
                <CheckCircle on={bought[i]} />
                <span className={bought[i] ? 'text-soft line-through' : ''}>{name}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
