import { isValidISODate, todayISO } from './dates';

export type Errors = Record<string, string>;

export function req(errs: Errors, key: string, label: string, value: string, min = 1) {
  const v = value.trim();
  if (v.length === 0) errs[key] = `${label} is required.`;
  else if (v.length < min) errs[key] = `${label} needs at least ${min} characters.`;
}

export function futureDate(errs: Errors, key: string, label: string, value: string, now = new Date()) {
  if (!value) errs[key] = `${label} is required.`;
  else if (!isValidISODate(value)) errs[key] = `${label} must be a valid date.`;
  else if (value < todayISO(now)) errs[key] = `${label} cannot be in the past.`;
}

export function pastDate(errs: Errors, key: string, label: string, value: string, now = new Date()) {
  if (!value) errs[key] = `${label} is required.`;
  else if (!isValidISODate(value)) errs[key] = `${label} must be a valid date.`;
  else if (value > todayISO(now)) errs[key] = `${label} cannot be in the future.`;
}

export const hasErrors = (e: Errors) => Object.keys(e).length > 0;
