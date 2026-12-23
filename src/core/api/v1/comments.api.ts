import { apiRequest } from '../client';
import { parseComment, parseComments } from './comments.contract';
export type { CommentItem, CommentPage } from './comments.contract';

export const commentsApi = {
  async byUser(userId: string, opts: { cursor?: string; signal?: AbortSignal } = {}) {
    const query = new URLSearchParams({ limit: '20' });
    if (opts.cursor) query.set('cursor', opts.cursor);
    return parseComments(await apiRequest(`/comments/by-user/${encodeURIComponent(userId)}?${query}`, {
      signal: opts.signal,
      authenticated: 'optional',
    }));
  },
  async list(quoteId: string, opts: { parentId?: string; cursor?: string; signal?: AbortSignal } = {}) {
    const path = opts.parentId
      ? '/comments/' + encodeURIComponent(opts.parentId) + '/replies'
      : '/quotes/' + encodeURIComponent(quoteId) + '/comments';
    const query = new URLSearchParams({ limit: '20' });
    if (opts.cursor) query.set('cursor', opts.cursor);
    return parseComments(
      await apiRequest(path + '?' + query.toString(), {
        signal: opts.signal,
        authenticated: 'optional',
      }),
    );
  },
  async create(quoteId: string, text: string, key: string, parentCommentId?: string) {
    return parseComment(
      await apiRequest('/quotes/' + encodeURIComponent(quoteId) + '/comments', {
        method: 'POST',
        body: { text, ...(parentCommentId && { parentCommentId }) },
        idempotencyKey: key,
      }),
    );
  },
  async edit(id: string, text: string) {
    return parseComment(
      await apiRequest('/comments/' + encodeURIComponent(id), {
        method: 'PATCH',
        body: { text },
      }),
    );
  },
  async remove(id: string) {
    await apiRequest('/comments/' + encodeURIComponent(id), {
      method: 'DELETE',
    });
  },
};
