/** Tuon PH palette, from the Figma prototype's color variables. */
export const Palette = {
  midnightNavy: '#243b53',
  slateBlue: '#526b80',
  babyBlue: '#8fc5e8',
  cloudBlue: '#eaf4fb',
  silverMist: '#dce3e9',
  snowWhite: '#ffffff',
} as const;

/** Colors for Tuon PH screens. Dark mode is our own extension of the Figma palette. */
export const BrandColors = {
  light: {
    background: Palette.snowWhite,
    text: Palette.midnightNavy,
    textSecondary: Palette.slateBlue,
    primary: Palette.midnightNavy,
    onPrimary: Palette.snowWhite,
    field: Palette.cloudBlue,
    accent: Palette.babyBlue,
    border: Palette.silverMist,
    error: '#b3261e',
  },
  dark: {
    background: '#10202f',
    text: Palette.cloudBlue,
    textSecondary: '#9fb3c4',
    primary: Palette.babyBlue,
    onPrimary: '#10202f',
    field: '#1b3044',
    accent: Palette.babyBlue,
    border: '#2c435a',
    error: '#ff8a80',
  },
} as const;

export type BrandColorSet = { [K in keyof typeof BrandColors.light]: string };

export const Radius = {
  field: 14,
  card: 16,
  pill: 999,
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

