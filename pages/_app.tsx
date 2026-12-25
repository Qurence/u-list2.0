import '../styles/globals.css';
import { useEffect } from 'react';
import type { AppProps } from 'next/app';
import Head from 'next/head';
import { Onest } from 'next/font/google';
import { useRouter } from 'next/router';
import { SessionProvider } from 'next-auth/react';
import { Toaster } from 'react-hot-toast';
import { Keyboard } from '../components/Keyboard';

const font = Onest({ subsets: ['latin', 'cyrillic'], variable: '--font', display: 'swap' });

export default function App({ Component, pageProps: { session, ...pageProps } }: AppProps) {
  const router = useRouter();

  useEffect(() => {
    // Окна и всплывающие сообщения живут вне контейнера страницы, поэтому шрифт нужен на корне
    document.documentElement.classList.add(font.variable);
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker
      .register(process.env.NODE_ENV === 'production' ? '/sw.js' : '/sw.js?dev')
      .catch(error => console.warn('Service worker', error));
  }, []);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'open') router.push(event.data.url);
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [router]);

  return (
    <>
      <Head>
        <title>U-List</title>
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content"
        />
        <meta key="tc-l" name="theme-color" content="#f1f5f2" media="(prefers-color-scheme: light)" />
        <meta key="tc-d" name="theme-color" content="#111613" media="(prefers-color-scheme: dark)" />
      </Head>
      <Keyboard />
      <SessionProvider session={session} refetchOnWindowFocus={false}>
        <div className={`${font.variable} font-sans`}>
          <Component {...pageProps} />
        </div>
      </SessionProvider>
      <Toaster
        position="bottom-center"
        containerStyle={{ bottom: 'calc(var(--kb) + var(--safe-b) + 84px)' }}
        toastOptions={{
          duration: 3500,
          className: 'font-sans',
          style: {
            background: 'var(--ink)',
            color: 'var(--page)',
            borderRadius: 22,
            padding: '6px 10px',
            fontSize: 16,
            maxWidth: 440,
            boxShadow: '0 10px 30px rgb(0 0 0 / 0.18)',
          },
        }}
      />
    </>
  );
}
