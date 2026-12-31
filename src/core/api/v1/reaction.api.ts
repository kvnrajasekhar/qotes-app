import { normalizeReactionType, type ReactionType } from '../../../shared/constants/reactions';
import type { ReactionUser, ReactionUsersPage } from '../../../features/reactions/types/reaction.types';
import { ApiRequestError, apiRequest } from '../client';
import { record } from '../response.contract';

export type ReactionAction = 'add' | 'remove' | 'update';

type Raw = Record<string, unknown>;
const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

function mapReactionUser(raw: unknown, index: number): ReactionUser | null {
  if (!isRecord(raw)) return null;
  const type = normalizeReactionType(raw.type);
  if (!type) return null;

  // qotes-server returns flat { _id: userId, username, avatarUrl, type, reactedAt }; also accept nested `user`.
  const user = isRecord(raw.user) ? raw.user : raw;
  const userId = str(user._id ?? raw.userId);
  const username = str(user.username);
  if (!userId || !username) return null;

  const avatarUrl = str(user.avatarUrl ?? user.avatar);
  return {
    id: str(raw._id) || `${userId}-${index}`,
    userId,
    username,
    ...(avatarUrl ? { avatarUrl } : {}),
    type,
    createdAt: str(raw.reactedAt ?? raw.createdAt),
  };
}

export const reactionApiV1 = {
  /** POST /reaction/:quoteId/toggle. The server decides add / remove / update from its own state. */
  async toggle(quoteId: string, payload: { type: ReactionType; action: ReactionAction }): Promise<void> {
    await apiRequest(`/reaction/${encodeURIComponent(quoteId)}/toggle`, { method: 'POST', body: payload });
  },

  /** GET /reaction/:quoteId/users?type&cursor&limit: who reacted, optionally filtered by emotion. */
  async getUsers(
    quoteId: string,
    opts: { type?: ReactionType; cursor?: string; limit?: number; signal?: AbortSignal } = {},
  ): Promise<ReactionUsersPage> {
    try {
      const query = new URLSearchParams();
      if (opts.type !== undefined) query.set('type', opts.type);
      if (opts.cursor !== undefined) query.set('cursor', opts.cursor);
      query.set('limit', String(opts.limit ?? 20));
      const queryString = query.toString();
      const data = await apiRequest<unknown>(
        `/reaction/${encodeURIComponent(quoteId)}/users${queryString ? `?${queryString}` : ''}`,
        {
          signal: opts.signal,
          authenticated: 'optional',
        },
      );
      const src = record(data);
      if (!Array.isArray(src.users)) {
        throw new Error('The server returned an invalid reaction user list.');
      }
      const pagination = isRecord(src.pagination) ? src.pagination : {};
      const cursor = str(pagination.nextCursor ?? pagination.cursor) || null;
      return {
        users: src.users.map(mapReactionUser).filter((u): u is ReactionUser => u !== null),
        pagination: { cursor, hasMore: pagination.hasMore === true && cursor !== null },
      };
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 404) {
        return { users: [], pagination: { cursor: null, hasMore: false } };
      }
      throw err;
    }
  },
};
