/** Form checks and error messages for the sign up / sign in screens. */

export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
export const OTP_LENGTH = 6;
export const MIN_PASSWORD_LENGTH = 8;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Each validator returns an error message, or null when the value is fine. */
export function validateEmail(email: string): string | null {
  const value = email.trim();
  if (!value) return 'Enter your email.';
  if (!EMAIL_PATTERN.test(value)) return 'Enter a valid email, like juan@gmail.com.';
  return null;
}

export function validateUsername(username: string): string | null {
  const value = username.trim();
  if (!value) return 'Choose a username.';
  if (value.length < 3 || value.length > 20) return 'Username must be 3–20 characters.';
  if (!USERNAME_PATTERN.test(value)) return 'Use only letters, numbers and _.';
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Enter a password.';
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Use at least one letter and one number.';
  }
  return null;
}

export function validateConfirmPassword(password: string, confirm: string): string | null {
  if (!confirm) return 'Type your password again.';
  if (password !== confirm) return 'Passwords don’t match.';
  return null;
}

export function validateOtp(code: string): string | null {
  if (code.length !== OTP_LENGTH || !/^\d+$/.test(code)) {
    return `Enter the ${OTP_LENGTH}-digit code.`;
  }
  return null;
}

/** Keeps only digits and cuts to the code length (for pasted codes like "123 456"). */
export function sanitizeOtp(input: string): string {
  return input.replace(/\D/g, '').slice(0, OTP_LENGTH);
}

/** Turns Supabase error messages into short, friendly text. */
export function friendlyAuthError(error: unknown): string {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  const m = message.toLowerCase();

  if (m.includes('invalid login credentials')) return 'Wrong email or password.';
  if (m.includes('email not confirmed')) return 'Confirm your email first. Check your inbox.';
  if (m.includes('user already registered')) return 'An account with this email already exists. Log in instead.';
  if (m.includes('database error saving new user')) return 'That username was just taken. Try another one.';
  if (m.includes('token has expired') || m.includes('otp_expired') || m.includes('invalid token')) {
    return 'That code is wrong or expired. Check it or tap Resend code.';
  }
  if (m.includes('rate limit') || m.includes('security purposes')) {
    return 'Too many tries. Wait a minute and try again.';
  }
  if (m.includes('should be different')) return 'Your new password must be different from the old one.';
  if (m.includes('network') || m.includes('fetch')) return 'No connection. Check your internet and try again.';
  return 'Something went wrong. Please try again.';
}
