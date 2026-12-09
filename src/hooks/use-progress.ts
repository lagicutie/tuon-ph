import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { friendlyFileError } from '@/lib/files';
import type { Progress } from '@/lib/progress';
import { getProgress } from '@/lib/progress-api';

/** The student's progress, reloaded whenever the screen comes into view. */
export function useProgress() {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loadingRef = useRef(false);

  const load = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      setProgress(await getProgress());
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

  return { progress, error, reload: load };
}
