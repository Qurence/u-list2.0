import { Head, Html, Main, NextScript } from 'next/document';

export default function Document() {
  return (
    <Html lang="ru">
      <Head>
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="icon" href="/icons/icon-192.png" type="image/png" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="U-List" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="description" content="Списки покупок, которые вы ведёте вместе" />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
