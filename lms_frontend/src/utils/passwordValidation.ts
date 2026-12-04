export interface PasswordRequirementCheck {
  hasMinLength: boolean;
  hasLetter: boolean;
  hasNumber: boolean;
  hasSymbol: boolean;
  hasNoSpaces: boolean;
  isStrong: boolean;
}

export function checkStrongPassword(password: string): PasswordRequirementCheck {
  const hasMinLength = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9\s]/.test(password);
  const hasNoSpaces = !/\s/.test(password);
  return {
    hasMinLength,
    hasLetter,
    hasNumber,
    hasSymbol,
    hasNoSpaces,
    isStrong: hasMinLength && hasLetter && hasNumber && hasSymbol && hasNoSpaces,
  };
}

export function getStrongPasswordError(password: string): string | null {
  const checks = checkStrongPassword(password);
  if (!checks.hasNoSpaces) {
    return 'Password must not contain spaces.';
  }
  const missing: string[] = [];
  if (!checks.hasMinLength) missing.push('at least 8 characters');
  if (!checks.hasLetter) missing.push('one letter');
  if (!checks.hasNumber) missing.push('one number');
  if (!checks.hasSymbol) missing.push('one symbol (e.g. !@#$%^&*)');
  if (missing.length === 0) return null;
  return `Password must include ${missing.join(', ')}.`;
}
