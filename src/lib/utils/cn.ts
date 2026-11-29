import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatDateTimeVi(isoString: string): string {
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) {
      return isoString;
    }
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  } catch {
    return isoString;
  }
}

export function maskPhoneNumber(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 7) {
    return '***';
  }
  return `${digits.slice(0, 3)}***${digits.slice(-4)}`;
}

export function maskBankAccountNumber(rawAccount: string): string {
  const cleaned = rawAccount.replace(/\s+/g, '');
  if (cleaned.length <= 6) {
    return `${cleaned.slice(0, 2)}***${cleaned.slice(-2)}`;
  }
  return `${cleaned.slice(0, 4)}***${cleaned.slice(-4)}`;
}

export function extractNormalizedDomain(rawInput: string): string {
  const trimmed = rawInput.trim();
  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    return parsed.hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return trimmed.toLowerCase();
  }
}
