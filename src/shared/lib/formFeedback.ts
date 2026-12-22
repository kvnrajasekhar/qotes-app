import type { ApiFieldError } from '../../core/api/httpClient';

/** Unknown fields stay visible at form level instead of being assigned to an unrelated input. */
export function formFeedback<T extends string>(error: { message: string; fieldErrors?: readonly ApiFieldError[] },
  fields: readonly T[], aliases: Partial<Record<string, T>> = {}) {
  const errors: Partial<Record<T, string>> = {};
  const unmatched: string[] = [];
  for (const issue of error.fieldErrors ?? []) {
    const field = fields.find((name) => name === issue.field) ?? (Object.hasOwn(aliases, issue.field) ? aliases[issue.field] : undefined);
    if (field) errors[field] = errors[field] ? `${errors[field]} ${issue.message}` : issue.message;
    else unmatched.push(issue.message);
  }
  return { errors, message: unmatched.length ? unmatched.join(' ') : Object.keys(errors).length ? undefined : error.message };
}
