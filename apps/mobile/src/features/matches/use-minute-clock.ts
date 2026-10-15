import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';

/** The clock for countdowns: ticks once a minute while the screen is focused and the app is in front. */
export function useMinuteClock(active = true): number {
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(
    useCallback(() => {
      if (!active) return;
      setNow(Date.now());
      const id = setInterval(() => setNow(Date.now()), 60000);
      const sub = AppState.addEventListener('change', (s) => {
        if (s === 'active') setNow(Date.now());
      });
      return () => {
        clearInterval(id);
        sub.remove();
      };
    }, [active]),
  );
  return now;
}
