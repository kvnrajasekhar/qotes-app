import type { FeedPage } from '../../feed/public';

/** Skip nonmatching pages so filtering never produces a false empty profile. */
export async function profileQuotePage(
  fetchPage: (cursor?: string) => Promise<FeedPage>,
  requotes: boolean,
  cursor?: string,
): Promise<FeedPage> {
  const seen = new Set<string>();
  if (cursor) seen.add(cursor);
  while (true) {
    const page = await fetchPage(cursor);
    const quotes = page.quotes.filter((quote) => Boolean(quote.isRequote) === requotes);
    if (quotes.length || !page.pagination.hasMore) return { ...page, quotes };
    const next = page.pagination.cursor;
    if (!next || seen.has(next)) throw new Error('Could not load more profile posts. Please try again.');
    seen.add(next);
    cursor = next;
  }
}
