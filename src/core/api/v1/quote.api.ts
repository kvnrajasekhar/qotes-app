import { mapQuote } from './feed.api';
import type { QuoteItem } from '../../../features/feed/types/feed.types';
import { ApiRequestError, apiRequest } from '../client';

/** Server mounts the quote controller at /quote (no /v1 prefix today; see SERVER_PATCHES.md). */
export const QUOTE_PATH = '/quote';

export interface CreateQuotePayload {
  text: string;
  author?: string;
  category?: string;
  /** Without the leading "#". */
  hashtags: string[];
}

export interface UpdateQuotePayload {
  text?: string;
  author?: string;
  category?: string;
  hashtags?: string[];
}

function toQuote(data: unknown): QuoteItem {
  const quote = mapQuote(data);
  if (!quote) throw new ApiRequestError(502, 'Unexpected quote response from the server.');
  return quote;
}

export const quoteApiV1 = {
  async remove(id: string): Promise<void> {
    try {
      const data = await apiRequest<{ _id?: unknown }>(`${QUOTE_PATH}/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (data?._id !== id) throw new ApiRequestError(502, 'Invalid delete response. Please refresh your quotes.');
    } catch (error) {
      if (!(error instanceof ApiRequestError && error.status === 404)) throw error;
    }
  },
  /** POST /quote */
  async create(payload: CreateQuotePayload): Promise<QuoteItem> {
    return toQuote(await apiRequest(QUOTE_PATH, { method: 'POST', body: payload }));
  },

  /** PATCH /quote/:id */
  async update(id: string, payload: UpdateQuotePayload): Promise<QuoteItem> {
    return toQuote(await apiRequest(`${QUOTE_PATH}/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }));
  },

  /** GET /quote/:id */
  async getById(id: string, signal?: AbortSignal): Promise<QuoteItem> {
    return toQuote(await apiRequest(`${QUOTE_PATH}/${encodeURIComponent(id)}`, { signal, authenticated: 'optional' }));
  },

  /** POST /quote with isRequote. Empty `commentary` = "requote to profile". */
  async requote(parentQuoteId: string, commentary?: string): Promise<QuoteItem> {
    return toQuote(
      await apiRequest(QUOTE_PATH, {
        method: 'POST',
        body: { isRequote: true, parentQuoteId, text: commentary?.trim() ?? '' },
      }),
    );
  },

};
