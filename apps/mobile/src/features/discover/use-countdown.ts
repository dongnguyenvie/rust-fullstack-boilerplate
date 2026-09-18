import { useEffect, useState } from 'react';

/** Milliseconds left until `target` (ISO), ticking every second; 0 once it passed. */
export function useCountdown(target: string | null | undefined, onDone?: () => void): number {
  const end = target ? new Date(target).getTime() : 0;
  const [left, setLeft] = useState(() => Math.max(0, end - Date.now()));

  useEffect(() => {
    const tick = () => {
      const next = Math.max(0, end - Date.now());
      setLeft(next);
      return next;
    };
    if (tick() === 0) return;
    const id = setInterval(() => {
      if (tick() === 0) {
        clearInterval(id);
        onDone?.();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [end]);

  return left;
}

/** `HH:MM:SS`. */
export function formatCountdown(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}
