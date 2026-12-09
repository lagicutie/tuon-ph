import { describe, expect, it } from '@jest/globals';

import {
  friendlyAuthError,
  sanitizeOtp,
  validateConfirmPassword,
  validateEmail,
  validateOtp,
  validatePassword,
  validateUsername,
} from '../auth-validation';

describe('validateEmail', () => {
  it('accepts a normal email, ignoring surrounding spaces', () => {
    expect(validateEmail('juan@gmail.com')).toBeNull();
    expect(validateEmail('  juan@gmail.com ')).toBeNull();
  });

  it('rejects empty and malformed emails', () => {
    expect(validateEmail('')).toBe('Enter your email.');
    expect(validateEmail('juan')).not.toBeNull();
    expect(validateEmail('juan@gmail')).not.toBeNull();
    expect(validateEmail('juan @gmail.com')).not.toBeNull();
  });
});

describe('validateUsername', () => {
  it('accepts 3–20 letters, numbers and underscores', () => {
    expect(validateUsername('jan')).toBeNull();
    expect(validateUsername('Janjan_2026')).toBeNull();
    expect(validateUsername('a'.repeat(20))).toBeNull();
  });

  it('rejects too short, too long and other characters', () => {
    expect(validateUsername('')).toBe('Choose a username.');
    expect(validateUsername('ab')).toBe('Username must be 3–20 characters.');
    expect(validateUsername('a'.repeat(21))).toBe('Username must be 3–20 characters.');
    expect(validateUsername('jan jan')).toBe('Use only letters, numbers and _.');
    expect(validateUsername('jan-jan')).toBe('Use only letters, numbers and _.');
  });

  // Must match the database rule in supabase/migrations/*_create_profiles.sql.
  it('matches the database username pattern', () => {
    expect(validateUsername('ñino')).not.toBeNull();
  });
});

describe('validatePassword', () => {
  it('requires 8+ characters with a letter and a number', () => {
    expect(validatePassword('tuonph2026')).toBeNull();
    expect(validatePassword('')).toBe('Enter a password.');
    expect(validatePassword('abc123')).toBe('Password must be at least 8 characters.');
    expect(validatePassword('abcdefgh')).toBe('Use at least one letter and one number.');
    expect(validatePassword('12345678')).toBe('Use at least one letter and one number.');
  });
});

describe('validateConfirmPassword', () => {
  it('requires the same password typed again', () => {
    expect(validateConfirmPassword('tuonph2026', 'tuonph2026')).toBeNull();
    expect(validateConfirmPassword('tuonph2026', '')).toBe('Type your password again.');
    expect(validateConfirmPassword('tuonph2026', 'tuonph2025')).toBe('Passwords don’t match.');
  });
});

describe('OTP code', () => {
  it('needs exactly 6 digits', () => {
    expect(validateOtp('548412')).toBeNull();
    expect(validateOtp('5484')).not.toBeNull();
    expect(validateOtp('54841a')).not.toBeNull();
  });

  it('cleans pasted codes', () => {
    expect(sanitizeOtp('548 412')).toBe('548412');
    expect(sanitizeOtp('Code: 548-412-99')).toBe('548412');
  });
});

describe('friendlyAuthError', () => {
  it('maps known Supabase messages', () => {
    expect(friendlyAuthError(new Error('Invalid login credentials'))).toBe('Wrong email or password.');
    expect(friendlyAuthError(new Error('User already registered'))).toMatch(/already exists/);
    expect(friendlyAuthError(new Error('Database error saving new user'))).toMatch(/username/);
    expect(friendlyAuthError(new Error('Token has expired or is invalid'))).toMatch(/code/);
    expect(friendlyAuthError(new Error('email rate limit exceeded'))).toMatch(/Too many tries/);
    expect(friendlyAuthError(new TypeError('Network request failed'))).toMatch(/No connection/);
  });

  it('falls back to a generic message', () => {
    expect(friendlyAuthError(new Error('something odd'))).toBe('Something went wrong. Please try again.');
    expect(friendlyAuthError(undefined)).toBe('Something went wrong. Please try again.');
  });
});
