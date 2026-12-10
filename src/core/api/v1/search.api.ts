import { apiRequest } from '../client';
import { mapQuote } from '../../../features/feed/api/feedApi';
import type { QuoteItem } from '../../../features/feed/types/feed.types';
import type { PageCursor } from '../response.contract';
import {
  searchEnvelope,
  parseSearchPerson,
  parseSearchTag,
  type SearchType,
  type SearchPerson,
  type SearchTag,
} from './search.contract';
export type { SearchType, SearchPerson, SearchTag } from './search.contract';
export interface SearchPage {
  quotes: QuoteItem[];
  users: SearchPerson[];
  hashtags: SearchTag[];
  pagination: PageCursor;
}

export async function searchApi(
  q: string,
  type: SearchType,
  cursor?: string,
  signal?: AbortSignal,
): Promise<SearchPage> {
  const query = new URLSearchParams({ q, type, limit: '20' });
  if (cursor) query.set('cursor', cursor);
  const page = searchEnvelope(
    await apiRequest('/search?' + query.toString(), {
      signal,
      authenticated: 'optional',
    }),
    type,
  );
  const result: SearchPage = {
    quotes: [],
    users: [],
    hashtags: [],
    pagination: page.pagination,
  };
  if (type === 'quotes')
    result.quotes = page.items.map((item) => {
      const quote = mapQuote(item);
      if (!quote) throw new Error('The server returned an invalid quote result.');
      return quote;
    });
  if (type === 'users') result.users = page.items.map(parseSearchPerson);
  if (type === 'hashtags') result.hashtags = page.items.map(parseSearchTag);
  return result;
}
