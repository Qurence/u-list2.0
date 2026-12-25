import { useCallback, useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import { Logo } from '../../components/ui';
import { api, hueOf, messageOf } from '../../lib/client';
import type { InviteInfo } from '../../lib/types';
import { GoogleButton } from '../index';

export default function InvitePage() {
  const router = useRouter();
  const { status } = useSession();
  const token = typeof router.query.token === 'string' ? router.query.token : undefined;
  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (token) api<InviteInfo>(`/api/invite/${token}`).then(setInfo).catch(e => setError(messageOf(e)));
  }, [token]);

  const join = useCallback(async () => {
    setBusy(true);
    try {
      const { listId } = await api<{ listId: string }>(`/api/invite/${token}`, 'POST');
      await router.replace(`/lists/${listId}`);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }, [token, router]);

  // Человек уже согласился, когда нажал «Войти и присоединиться»
  useEffect(() => {
    if (info && status === 'authenticated' && router.query.join && !started.current) {
      started.current = true;
      join();
    }
  }, [info, status, router.query.join, join]);

  return (
    <>
      <Head>
        <title>Приглашение в список · U-List</title>
        <meta name="referrer" content="no-referrer" />
      </Head>
      <main className="grid min-h-[100dvh] place-items-center p-5">
        <div className="w-full max-w-[420px]">
          <div className="mb-6 flex justify-center"><Logo size={56} /></div>
          {error && (
            <div className="rounded-[32px] bg-card p-7 text-center">
              <p role="alert" className="mb-6 text-[18px] leading-relaxed">{error}</p>
              <Link href="/lists" className="btn-soft w-full">К моим спискам</Link>
            </div>
          )}
          {!info && !error && <div className="bone h-[220px] !rounded-[32px]" aria-label="Загрузка" />}
          {info && !error && (
            <div className={`${hueOf(info.listId)} rise rounded-[32px] bg-hue p-7 text-center text-hue-ink`}>
              <p className="text-[17px]">{info.inviterName} приглашает в список</p>
              <h1 className="mb-7 mt-2 text-[30px] font-extrabold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere]">{info.listName}</h1>
              {status === 'authenticated' ? (
                <button type="button" className="btn-main w-full" disabled={busy} onClick={join}>Присоединиться</button>
              ) : (
                <GoogleButton callbackUrl={`/invite/${token}?join=1`}>Войти и присоединиться</GoogleButton>
              )}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
