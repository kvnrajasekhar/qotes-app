import type { ComposeQuoteInput } from './types/compose.types';

const MAX_AGE = 7 * 24 * 60 * 60 * 1000;
export type ComposeDraft = ComposeQuoteInput & { tagDraft?: string };
export function decodeDraft(raw: string, now = Date.now()): ComposeDraft | null {
  const value: unknown = JSON.parse(raw);
  if (typeof value !== 'object' || value === null || !('savedAt' in value) || typeof value.savedAt !== 'number'
    || !Number.isFinite(value.savedAt) || value.savedAt > now || now - value.savedAt > MAX_AGE
    || !('text' in value) || typeof value.text !== 'string' || !('author' in value) || typeof value.author !== 'string'
    || !('category' in value) || !(value.category === null || typeof value.category === 'string')
    || !('tags' in value) || !Array.isArray(value.tags) || !value.tags.every((tag: unknown) => typeof tag === 'string')) return null;
  const draft = { text: value.text, author: value.author, category: value.category, tags: value.tags };
  if ('tagDraft' in value) {
    if (typeof value.tagDraft !== 'string') return null;
    return { ...draft, tagDraft: value.tagDraft };
  }
  return draft;
}

export function encodeDraft(value: ComposeDraft, now = Date.now()): string | null {
  return value.text || value.author || value.category || value.tags.length || value.tagDraft ? JSON.stringify({ ...value, savedAt: now }) : null;
}
