import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { INTRO_SLIDES } from '@/constants/intro-slides';

import { hasSeenIntro, markIntroSeen } from '../onboarding';

jest.mock('../storage-polyfill', () => ({}));

// Simple in-memory stand-in for the device storage.
const store = new Map<string, string>();
const fakeStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
};

describe('onboarding', () => {
  beforeEach(() => {
    store.clear();
    Object.defineProperty(globalThis, 'localStorage', { value: fakeStorage, configurable: true });
  });

  it('shows the intro on first launch, then never again', () => {
    expect(hasSeenIntro()).toBe(false);
    markIntroSeen();
    expect(hasSeenIntro()).toBe(true);
  });

  it('skips the intro if storage is broken', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        getItem: () => {
          throw new Error('disk full');
        },
        setItem: () => {
          throw new Error('disk full');
        },
      },
      configurable: true,
    });
    expect(hasSeenIntro()).toBe(true);
    expect(() => markIntroSeen()).not.toThrow();
  });
});

describe('intro slides', () => {
  it('has the three Figma slides, each with a title and text', () => {
    expect(INTRO_SLIDES.map((s) => s.title)).toEqual([
      'Study your own notes',
      'Learn like a game',
      'Keep your streak',
    ]);
    for (const slide of INTRO_SLIDES) expect(slide.body.length).toBeGreaterThan(0);
  });
});
