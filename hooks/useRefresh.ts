import { useEffect } from 'react';

/** iOS замораживает свёрнутое приложение, поэтому при возвращении обновляем данные сами. */
export function useRefresh(refresh: () => void) {
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', refresh);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', refresh);
    };
  }, [refresh]);
}
