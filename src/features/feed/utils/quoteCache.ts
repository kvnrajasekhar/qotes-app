import type { InfiniteData, QueryClient, QueryKey } from '@tanstack/react-query';

import { quoteKeys } from '../hooks/quoteKeys';
import type { FeedPage, QuoteItem } from '../types/feed.types';

/** Every cache root that holds paginated lists of quotes. */
const LIST_ROOTS: readonly QueryKey[] = [['search', 'quotes'], ['feed'], ['profile', 'quotes'], ['profile', 'saved'], ['saved-quotes']];


/** Looks for a quote in the detail cache, then any cached list. */
export function findCachedQuote(queryClient: QueryClient, id: string): QuoteItem | undefined {
  const detail = queryClient.getQueryData<QuoteItem>(quoteKeys.detail(id));
  if (detail) return detail;

  for (const root of LIST_ROOTS) {
    for (const [, data] of queryClient.getQueriesData<InfiniteData<FeedPage>>({ queryKey: root })) {
      for (const page of data?.pages ?? []) {
        const hit = page.quotes.find((q) => q._id === id) ?? page.quotes.find((q) => q.parent?._id === id)?.parent;
        if (hit) return hit;
      }
    }
  }
  return undefined;
}

/** Makes sure ['quote', id] exists so optimistic edits (and rollbacks) have something to act on. */
export function seedQuoteDetail(queryClient: QueryClient, id: string): void {
  if (queryClient.getQueryData(quoteKeys.detail(id))) return;
  const found = findCachedQuote(queryClient, id);
  if (found) queryClient.setQueryData(quoteKeys.detail(id), found);
}

export interface QuoteCacheChange { rollback: () => void; release: () => void }

/** Keep commentary readable without retaining a deleted original's text. */
export function clearDeletedQuoteDetails(client: QueryClient, id: string): void {
  for (const [key, quote] of client.getQueriesData<QuoteItem>({ queryKey: ['quote'] })) {
    if (quote?._id === id) client.removeQueries({ queryKey: key, exact: true });
    else if (quote?.parent?._id === id) client.setQueryData(key, { ...quote, parent: undefined });
  }
}
const activeChanges = new WeakMap<QueryClient, Set<string>>();

function mapQuoteData(data: unknown, update: (q: QuoteItem, slot: string) => QuoteItem): unknown {
  if (!data || typeof data !== 'object') return data;
  const map = (q: QuoteItem) => {
    const next = update(q, q._id);
    const parent = next.parent ? update(next.parent, q._id + ':parent') : undefined;
    return parent !== next.parent ? { ...next, parent } : next;
  };
  if ('pages' in data && Array.isArray(data.pages)) {
    return { ...data, pages: data.pages.map((page: FeedPage) => ({ ...page, quotes: page.quotes.map(map) })) };
  }
  if ('_id' in data && 'reactions' in data) return map(data as QuoteItem);
  return data;
}

/** Own only these fields; unrelated successful mutations must survive rollback. */
export async function beginQuoteChange(client: QueryClient, id: string, fields: readonly (keyof QuoteItem)[],
  update: (q: QuoteItem) => QuoteItem): Promise<QuoteCacheChange> {
  const active = activeChanges.get(client) ?? new Set<string>();
  activeChanges.set(client, active);
  const keys = fields.map((field) => id + ':' + field);
  if (keys.some((key) => active.has(key))) throw new Error('Please wait for the previous action to finish.');
  keys.forEach((key) => active.add(key));
  const release = () => keys.forEach((key) => active.delete(key));
  try {
    await Promise.all([['quote'], ...LIST_ROOTS].map((queryKey) => client.cancelQueries({ queryKey })));
    seedQuoteDetail(client, id);
    const undo: (() => void)[] = [];
    for (const [key, data] of [...client.getQueriesData({ queryKey: ['quote'] }),
      ...LIST_ROOTS.flatMap((queryKey) => client.getQueriesData({ queryKey }))]) {
      const changed = new Map<string, { before: QuoteItem; after: QuoteItem }>();
      client.setQueryData(key, mapQuoteData(data, (q, slot) => {
        if (q._id !== id) return q;
        const after = update(q);
        changed.set(slot, { before: q, after });
        return after;
      }));
      if (!changed.size) continue;
      undo.push(() => client.setQueryData(key, (current: unknown) => mapQuoteData(current, (q, slot) => {
        const row = changed.get(slot);
        if (!row || q._id !== id || !fields.every((field) => field === 'reactions'
          ? Object.keys(row.after.reactions).every((type) => q.reactions[type as keyof typeof q.reactions] === row.after.reactions[type as keyof typeof q.reactions])
          : q[field] === row.after[field])) return q;
        const previous = Object.fromEntries(fields.map((field) => [field, row.before[field]]));
        return { ...q, ...previous };
      })));
    }
    return { rollback: () => undo.forEach((restore) => restore()), release };
  } catch (error) { release(); throw error; }
}

/** Record removed positions, and reinsert without replacing newer pages or other rows. */
export function removeQuoteRows(client: QueryClient, id: string, roots: readonly QueryKey[] = LIST_ROOTS): () => void {
  const undo: (() => void)[] = [];
  for (const root of roots) for (const [key, data] of client.getQueriesData<InfiniteData<FeedPage>>({ queryKey: root })) {
    if (!data?.pages) continue;
    const removed = data.pages.flatMap((page, pageIndex) => page.quotes.flatMap((quote, index) =>
      quote._id === id || quote.parent?._id === id ? [{ quote, index, pageIndex }] : []));
    if (!removed.length) continue;
    client.setQueryData(key, { ...data, pages: data.pages.map((page) => ({ ...page,
      quotes: page.quotes.filter((q) => q._id !== id && q.parent?._id !== id) })) });
    undo.push(() => client.setQueryData<InfiniteData<FeedPage>>(key, (current) => {
      if (!current) return current;
      const pages = current.pages.map((page) => ({ ...page, quotes: [...page.quotes] }));
      for (const row of removed) {
        if (pages.some((page) => page.quotes.some((q) => q._id === row.quote._id))) continue;
        const page = pages[row.pageIndex];
        if (page) page.quotes.splice(row.index, 0, findCachedQuote(client, row.quote._id) ?? row.quote);
      }
      return { ...current, pages };
    }));
  }
  return () => undo.forEach((restore) => restore());
}

/** Applies `updater` to one quote everywhere it is cached: detail view and every paginated list. */
export function patchQuoteEverywhere(
  queryClient: QueryClient,
  id: string,
  updater: (quote: QuoteItem) => QuoteItem,
): void {
  queryClient.setQueryData<QuoteItem>(quoteKeys.detail(id), (old) => (old ? updater(old) : old));

  for (const root of LIST_ROOTS) {
    queryClient.setQueriesData<InfiniteData<FeedPage>>({ queryKey: root }, (old) =>
      old && Array.isArray(old.pages)
        ? {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              quotes: page.quotes.map((q) =>
                q._id === id ? updater(q) : q.parent?._id === id ? { ...q, parent: updater(q.parent) } : q,
              ),
            })),
          }
        : old,
    );
  }
}

/** Pure helper: removes quotes created by `blockedUserId` (or echoing a blocked user's quote) from pages. */
export function filterBlockedUserFromPages(pages: FeedPage[], blockedUserId: string): FeedPage[] {
  return pages.map((page) => ({
    ...page,
    quotes: page.quotes.filter(
      (q) => q.creator._id !== blockedUserId && q.parent?.creator._id !== blockedUserId,
    ),
  }));
}

/** Removes all cached quotes authored/created by a blocked user across feed and saved lists. */
export function removeUserQuotesFromCaches(queryClient: QueryClient, blockedUserId: string): void {
  for (const [key, quote] of queryClient.getQueriesData<QuoteItem>({ queryKey: ['quote'] })) {
    if (quote?.creator._id === blockedUserId || quote?.parent?.creator._id === blockedUserId)
      void queryClient.resetQueries({ queryKey: key, exact: true });
  }
  void queryClient.invalidateQueries({ queryKey: ['search'] });
  void queryClient.invalidateQueries({ queryKey: ['comments'] });
  void queryClient.invalidateQueries({ queryKey: ['safety'] });
  void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  for (const root of LIST_ROOTS) {
    queryClient.setQueriesData<InfiniteData<FeedPage>>({ queryKey: root }, (old) =>
      old && Array.isArray(old.pages)
        ? { ...old, pages: filterBlockedUserFromPages(old.pages, blockedUserId) }
        : old,
    );
  }
}
