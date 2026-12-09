import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { friendlyFileError } from '@/lib/files';
import { manilaDate, type Rewards } from '@/lib/rewards';
import { getRewards } from '@/lib/rewards-api';

/**
 * The student's XP, streak and badges, reloaded whenever the screen comes into view
 * (e.g. after finishing a quiz). `today` is the Philippine date at load time.
 */
export function useRewards() {
  const [rewards, setRewards] = useState<Rewards | null>(null);
  const [today, setToday] = useState('');
  const [error, setError] = useState<string | null>(null);
  const loadingRef = useRef(false);

  const load = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      const next = await getRewards();
      setToday(manilaDate(new Date()));
      setRewards(next);
      setError(null);
    } catch (e) {
      setError(friendlyFileError(e));
    } finally {
      loadingRef.current = false;
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return { rewards, today, error, reload: load };
}
