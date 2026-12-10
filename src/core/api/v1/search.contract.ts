import {
  record,
  pageCursor,
  publicPerson,
  requiredString,
  type PageCursor,
  type PublicPerson,
} from '../response.contract';
export type SearchType = 'quotes' | 'users' | 'hashtags';
export type SearchPerson = PublicPerson;
export interface SearchTag {
  tag: string;
  usageCount: number;
}
export function searchEnvelope(
  value: unknown,
  type: SearchType,
): { items: unknown[]; pagination: PageCursor } {
  const row = record(value);
  if (row.type !== type || !Array.isArray(row.items))
    throw new Error('The server returned invalid search results.');
  return { items: row.items, pagination: pageCursor(row.pagination) };
}
export const parseSearchPerson = publicPerson;
export function parseSearchTag(value: unknown): SearchTag {
  const row = record(value);
  if (typeof row.usageCount !== 'number' || !Number.isInteger(row.usageCount) || row.usageCount < 0)
    throw new Error('Invalid hashtag result.');
  return { tag: requiredString(row.tag), usageCount: row.usageCount };
}
