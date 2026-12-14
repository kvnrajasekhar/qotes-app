import { ApiRequestError, apiClient } from '../client';
import { normalizeReactionType } from '../../../shared/constants/reactions';
import {
  REACTION_TYPES,
  type FeedCategory,
  type FeedPage,
  type FeedType,
  type QuoteCreator,
  type QuoteItem,
  type ReactionCounts,
  type ReactionType,
} from '../../../features/feed/types/feed.types';

/** The server serves the global feed at its controller root (`GET /feed`). */
export const FEED_PATHS: Record<FeedType, string> = {
  global: '/feed',
  following: '/feed/following',
  discover: '/feed/discover',
};
export const FEED_GLOBAL_PATH = FEED_PATHS.global;

export class FeedApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'FeedApiError';
    this.status = status;
  }
}

/* ------------------------------------------------------------------ */
/* Defensive mapping: accept the documented contract AND the shape the */
/* server emits today (hashtags / saves / requotes / nextCursor).      */
/* ------------------------------------------------------------------ */

type Raw = Record<string, unknown>;
const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const asString = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const asCount = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

function mapReactions(v: unknown): ReactionCounts {
  const src = isRecord(v) ? v : {};
  const counts = REACTION_TYPES.reduce((acc, type) => {
    acc[type] = 0;
    return acc;
  }, {} as ReactionCounts);

  for (const [key, value] of Object.entries(src)) {
    const normalized = normalizeReactionType(key);
    if (normalized) {
      counts[normalized] += asCount(value);
    }
  }
  return counts;
}

function mapUserReaction(v: unknown): ReactionType | null {
  return normalizeReactionType(v);
}

function mapCreator(v: unknown): QuoteCreator {
  if (isRecord(v)) {
    const avatarUrl = asString(v.avatarUrl);
    return {
      _id: asString(v._id),
      username: asString(v.username, 'unknown'),
      ...(avatarUrl ? { avatarUrl } : {}),
    };
  }
  return { _id: asString(v), username: 'unknown' };
}

function mapTags(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((t): t is string => typeof t === 'string')
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => (t.startsWith('#') ? t : `#${t}`));
}

function mapQuoteAt(raw: unknown, depth: number): QuoteItem | null {
  if (!isRecord(raw)) return null;
  const _id = asString(raw._id);
  const text = asString(raw.text);
  const isRequote = raw.isRequote === true;
  // A plain requote ("requote to profile") carries no text of its own.
  if (!_id || (!text && !isRequote)) return null;

  const parentRaw = raw.parentQuote ?? raw.parent;
  const parent = depth === 0 && isRecord(parentRaw) ? mapQuoteAt(parentRaw, 1) : null;
  const viewer = isRecord(raw.viewer) ? raw.viewer : null;
  const viewerEchoId = viewer ? asString(viewer.echoId) : '';

  return {
    _id,
    text,
    author: asString(raw.author).trim() || 'Anonymous',
    creator: mapCreator(raw.creator),
    category: asString(raw.category),
    tags: mapTags(raw.tags ?? raw.hashtags),
    reactions: mapReactions(raw.reactions),
    userReaction: mapUserReaction(viewer?.reaction ?? raw.userReaction),
    savesCount: asCount(raw.savesCount ?? raw.saves),
    repostsCount: asCount(raw.repostsCount ?? raw.requotes),
    isSaved: (viewer?.isSaved ?? raw.isSaved) === true,
    createdAt: asString(raw.createdAt),
    isRequote,
    parentQuoteId: asString(raw.parentQuoteId) || parent?._id || undefined,
    parent: parent ?? undefined,
    viewerRequoted: raw.viewerRequoted === true || Boolean(viewerEchoId),
  };
}

export function mapQuote(raw: unknown): QuoteItem | null {
  return mapQuoteAt(raw, 0);
}

export function mapPage(data: unknown): FeedPage {
  if (!isRecord(data) || !Array.isArray(data.quotes) || !isRecord(data.pagination)) {
    throw new ApiRequestError(502, 'Invalid quote list response. Please try again.');
  }
  const pagination = data.pagination;
  const rawCursor = pagination.cursor ?? pagination.nextCursor;
  if ((rawCursor !== undefined && rawCursor !== null && typeof rawCursor !== 'string') || typeof pagination.hasMore !== 'boolean' ||
    (pagination.hasMore && typeof (pagination.cursor ?? pagination.nextCursor) !== 'string')) {
    throw new ApiRequestError(502, 'Invalid quote pagination. Please try again.');
  }
  const quotes = data.quotes.map((raw) => {
    const quote = mapQuote(raw);
    if (!quote) throw new ApiRequestError(502, 'Invalid quote in list. Please try again.');
    return quote;
  });
  const cursor = asString(pagination.cursor ?? pagination.nextCursor) || null;
  if (pagination.hasMore && !cursor) throw new ApiRequestError(502, 'Missing quote cursor.');
  return { quotes, pagination: { cursor, hasMore: pagination.hasMore === true && cursor !== null } };
}

/* ------------------------------------------------------------------ */

export interface FetchFeedParams {
  type?: FeedType;
  cursor?: string;
  limit: number;
  category?: FeedCategory;
  signal?: AbortSignal;
}

export async function fetchFeed({ type = 'global', cursor, limit, category, signal }: FetchFeedParams): Promise<FeedPage> {
  const query = new URLSearchParams({ limit: String(limit) });
  if (cursor) query.set('cursor', cursor);
  if (category && category !== 'All') query.set('category', category);

  try {
    const data = await apiClient.get<unknown>(
      `${FEED_PATHS[type]}?${query.toString()}`,
      signal,
      'optional',
    );
    return mapPage(data);
  } catch (error) {
    if (error instanceof ApiRequestError) {
      throw new FeedApiError(error.status, error.message);
    }
    throw error;
  }
}
