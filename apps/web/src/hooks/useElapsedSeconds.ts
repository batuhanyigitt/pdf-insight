import { useEffect, useState } from 'react';

/** Seconds elapsed since `startedAt` (epoch ms), refreshed every second. */
export function useElapsedSeconds(startedAt: number): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [startedAt]);

  return Math.max(0, Math.floor((now - startedAt) / 1000));
}
