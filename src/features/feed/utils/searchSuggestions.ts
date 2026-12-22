import { FEED_CATEGORIES } from '../types/feed.types';

export const SEARCH_EXAMPLES = FEED_CATEGORIES.filter((category) => category !== 'All').slice(0, 3);

function oneEditAway(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return a.length < b.length ? a.slice(i) === b.slice(i + 1) : a.slice(i + 1) === b.slice(i);
}

export function suggestedSearch(query: string): string | undefined {
  const value = query.trim().replace(/^#/, '').toLowerCase();
  if (value.length < 4 || value.includes(' ') || value.startsWith('@')) return;
  const candidates = FEED_CATEGORIES.filter((category) => category !== 'All' && category.toLowerCase() !== value && oneEditAway(value, category.toLowerCase()));
  return candidates.length === 1 ? candidates[0] : undefined;
}
