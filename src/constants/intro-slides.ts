/** The three intro slides from the Figma "Intro flow" (Intro 1–3). */
export type IntroSlide = {
  key: string;
  title: string;
  body: string;
  /** Stand-in for the illustration in the empty Figma circle. */
  emoji: string;
};

export const INTRO_SLIDES: readonly IntroSlide[] = [
  {
    key: 'notes',
    title: 'Study your own notes',
    body: 'Upload your PDFs and turn them into short modules you can finish in minutes.',
    emoji: '📚',
  },
  {
    key: 'game',
    title: 'Learn like a game',
    body: 'Follow a learning path, earn diamonds, and unlock badges as you go.',
    emoji: '🎮',
  },
  {
    key: 'streak',
    title: 'Keep your streak',
    body: 'Daily goals and challenges make studying a habit.',
    emoji: '🔥',
  },
];
