export const TARGET_MS = 10000;

export type AttemptStatus = 'EARLY' | 'LATE' | 'EXACT';

export interface CalculatedAttempt {
  actualElapsedMs: number;
  displayedTime: string;
  differenceMs: number;
  status: AttemptStatus;
}

export function formatStopwatch(elapsedMs: number): string {
  const safeMs = Math.max(0, Math.round(elapsedMs));
  const totalSeconds = Math.floor(safeMs / 1000);
  const hundredths = Math.floor((safeMs % 1000) / 10);

  const ss = String(totalSeconds).padStart(2, '0');
  const ms = String(hundredths).padStart(2, '0');
  return `${ss}.${ms}`;
}

export function formatSecondsDecimal(ms: number): string {
  const safeMs = Math.max(0, Math.round(ms));
  return (safeMs / 1000).toFixed(3);
}

export function calculateAttemptResult(rawElapsedMs: number): CalculatedAttempt {
  const actualElapsedMs = Math.max(0, Math.round(rawElapsedMs));
  const differenceMs = Math.abs(actualElapsedMs - TARGET_MS);
  let status: AttemptStatus = 'EXACT';
  if (actualElapsedMs < TARGET_MS) {
    status = 'EARLY';
  } else if (actualElapsedMs > TARGET_MS) {
    status = 'LATE';
  }
  return {
    actualElapsedMs,
    displayedTime: formatStopwatch(actualElapsedMs),
    differenceMs,
    status,
  };
}

export function normalizeIndianMobile(raw: string): string {
  const digitsOnly = raw.replace(/\D/g, '');
  if (digitsOnly.length === 12 && digitsOnly.startsWith('91')) {
    return digitsOnly.slice(2);
  }
  if (digitsOnly.length === 11 && digitsOnly.startsWith('0')) {
    return digitsOnly.slice(1);
  }
  return digitsOnly;
}

export function isValidIndianMobile(mobile: string): boolean {
  return /^[6-9]\d{9}$/.test(mobile);
}
