export type PageCursor = { cursor: string | null; hasMore: boolean };

export function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new Error('Unexpected server response. Please try again.');
  return value as Record<string, unknown>;
}

export function requiredString(value: unknown): string {
  if (typeof value !== 'string' || !value) throw new Error('The server returned an incomplete result.');
  return value;
}

export function pageCursor(value: unknown): PageCursor {
  const row = record(value);
  if (
    typeof row.hasMore !== 'boolean' ||
    (row.cursor !== null && typeof row.cursor !== 'string') ||
    (row.hasMore && !row.cursor)
  ) {
    throw new Error('The server returned invalid pagination. Please try again.');
  }
  return { cursor: row.cursor as string | null, hasMore: row.hasMore };
}

export interface PublicPerson {
  _id: string;
  username: string;
  avatarUrl?: string;
  bio?: string;
}
export function publicPerson(value: unknown): PublicPerson {
  const row = record(value);
  return {
    _id: requiredString(row._id),
    username: requiredString(row.username),
    ...(typeof row.avatarUrl === 'string' && { avatarUrl: row.avatarUrl }),
    ...(typeof row.bio === 'string' && { bio: row.bio }),
  };
}
