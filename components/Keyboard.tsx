import { useEffect } from 'react';

/**
 * На iPhone клавиатура ложится поверх страницы и закрывает всё, что прижато к низу.
 * Записываем её высоту в --kb, а нижние панели поднимаются на это значение.
 */
export function Keyboard() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const measure = () => {
      const hidden = viewport.scale > 1.01 ? 0 : window.innerHeight - viewport.height - viewport.offsetTop;
      const height = hidden > 80 ? Math.round(hidden) : 0;
      document.documentElement.style.setProperty('--kb', `${height}px`);
      if (height) document.documentElement.style.setProperty('--safe-b', '12px');
      else document.documentElement.style.removeProperty('--safe-b');
    };
    viewport.addEventListener('resize', measure);
    viewport.addEventListener('scroll', measure);
    return () => {
      viewport.removeEventListener('resize', measure);
      viewport.removeEventListener('scroll', measure);
    };
  }, []);
  return null;
}
