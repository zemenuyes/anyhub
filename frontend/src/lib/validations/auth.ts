import { isValidPhone, isValidEmail } from '@/lib/validations/common';
import { MIN_PASSWORD_LENGTH } from '@/lib/constants/validation';
import type { LoginErrors, RegisterErrors } from '@/types';

export type { LoginErrors, RegisterErrors };

export interface PasswordStrengthRule {
  id: string;
  label: string;
  test: (password: string, phone?: string) => boolean;
}

function extractDigits(value: string): string {
  return value.replace(/\D/g, '');
}

function checkNotPhone(password: string, phone?: string): boolean {
  if (!/^\d{6}$/.test(password) || !phone) return true;
  const digits = extractDigits(phone);
  const reversed = digits.split('').reverse().join('');
  return digits.length < 6 || (!digits.includes(password) && !reversed.includes(password));
}

function checkNotConsecutive(password: string): boolean {
  if (!/^\d{6}$/.test(password)) return false;
  const digits = password.split('').map(Number);
  const increasing = digits.every((digit, index) => index === 0 || digit - digits[index - 1] === 1);
  const decreasing = digits.every((digit, index) => index === 0 || digits[index - 1] - digit === 1);
  return !increasing && !decreasing;
}

function checkNoDigitRepeatedMoreThanTwice(password: string): boolean {
  if (!/^\d+$/.test(password)) return false;
  const counts = new Map<string, number>();
  for (const digit of password) {
    const count = (counts.get(digit) ?? 0) + 1;
    if (count > 2) return false;
    counts.set(digit, count);
  }
  return true;
}

function checkMinDistinct(password: string): boolean {
  return /^\d+$/.test(password) && new Set(password).size >= 3;
}

export const PASSWORD_STRENGTH_RULES: PasswordStrengthRule[] = [
  { id: 'length_digits', label: 'Exactly 6 digits (numbers only)', test: password => /^\d{6}$/.test(password) },
  { id: 'not_phone', label: 'Not part of your phone number', test: checkNotPhone },
  { id: 'not_consecutive', label: 'Not consecutive (123456 or 654321)', test: checkNotConsecutive },
  { id: 'repeat_limit', label: 'No number repeated > 2 times', test: checkNoDigitRepeatedMoreThanTwice },
  { id: 'min_distinct', label: 'At least 3 different numbers', test: checkMinDistinct },
];

export function validatePasswordStrength(
  password: string,
  phone?: string
): { valid: boolean; message: string; errKey?: string } {
  if (!password) return { valid: false, message: 'Password is required' };
  if (!/^\d{6}$/.test(password)) {
    return { valid: false, message: 'Password must be exactly 6 digits (numbers only)', errKey: 'validation_password_min' };
  }
  if (phone && !checkNotPhone(password, phone)) {
    return { valid: false, message: 'Password cannot match or be part of your phone number', errKey: 'account_password_phone_substring' };
  }
  if (!checkNotConsecutive(password)) {
    return { valid: false, message: 'Password cannot be consecutive numbers (e.g. 123456 or 654321)', errKey: 'account_password_consecutive' };
  }
  if (!checkNoDigitRepeatedMoreThanTwice(password)) {
    return { valid: false, message: 'No number can be repeated more than 2 times', errKey: 'account_password_repeat_limit' };
  }
  if (!checkMinDistinct(password)) {
    return { valid: false, message: 'Password must contain at least 3 different numbers', errKey: 'account_password_min_distinct' };
  }
  return { valid: true, message: '' };
}

export function validateLogin(phone: string, password: string): LoginErrors {
  const errors: LoginErrors = {};
  if (!phone.trim()) errors.phone = 'validation_phone_required';
  else if (!isValidPhone(phone)) errors.phone = 'validation_phone_invalid';
  if (!password || password.length < MIN_PASSWORD_LENGTH) errors.password = 'validation_password_min';
  return errors;
}

export function validateRegister(data: {
  name: string;
  phone: string;
  email: string;
  password: string;
}): RegisterErrors {
  const errors: RegisterErrors = {};
  if (!data.name.trim()) errors.name = 'validation_name_required';
  if (!isValidPhone(data.phone)) errors.phone = 'validation_phone_invalid';
  const pwCheck = validatePasswordStrength(data.password, data.phone);
  if (!pwCheck.valid) {
    errors.password = pwCheck.errKey || 'validation_password_min';
  }
  return errors;
}
