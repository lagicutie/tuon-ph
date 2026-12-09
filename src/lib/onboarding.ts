import './storage-polyfill';

/** Remembers on this device that the intro slides were seen, so they show only once. */
export const INTRO_SEEN_KEY = 'tuon.introSeen';

function storage(): Storage | null {
  // No localStorage while web pages are pre-rendered on the server.
  return typeof localStorage === 'undefined' ? null : localStorage;
}

export function hasSeenIntro(): boolean {
  try {
    return storage()?.getItem(INTRO_SEEN_KEY) === '1';
  } catch {
    // If storage fails, skip the intro rather than trap the user in it.
    return true;
  }
}

export function markIntroSeen(): void {
  try {
    storage()?.setItem(INTRO_SEEN_KEY, '1');
  } catch {
    // Not critical: worst case the intro shows again next time.
  }
}
