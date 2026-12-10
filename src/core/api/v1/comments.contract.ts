import {
  record,
  requiredString,
  publicPerson,
  pageCursor,
  type PageCursor,
  type PublicPerson,
} from '../response.contract';

export interface CommentItem {
  _id: string;
  quote: string;
  author: PublicPerson;
  text: string | null;
  parentComment: string | null;
  repliesCount: number;
  createdAt: string;
  isEdited: boolean;
  isDeleted: boolean;
}
export interface CommentPage {
  comments: CommentItem[];
  pagination: PageCursor;
}

export function parseComment(value: unknown): CommentItem {
  const row = record(value);
  const deleted = row.isDeleted === true;
  if (
    (!deleted && typeof row.text !== 'string') ||
    (row.parentComment != null && typeof row.parentComment !== 'string') ||
    typeof row.repliesCount !== 'number' ||
    !Number.isInteger(row.repliesCount) ||
    row.repliesCount < 0 ||
    typeof row.createdAt !== 'string' ||
    Number.isNaN(Date.parse(row.createdAt))
  ) {
    throw new Error('The server returned an invalid comment. Please try again.');
  }
  return {
    _id: requiredString(row._id),
    quote: requiredString(row.quote),
    author: publicPerson(row.author),
    text: deleted ? null : (row.text as string),
    parentComment: (row.parentComment as string | null) ?? null,
    repliesCount: row.repliesCount,
    createdAt: row.createdAt,
    isEdited: row.isEdited === true,
    isDeleted: deleted,
  };
}
export function parseComments(value: unknown): CommentPage {
  const row = record(value);
  if (!Array.isArray(row.comments)) throw new Error('The server returned an invalid comment list.');
  return {
    comments: row.comments.map(parseComment),
    pagination: pageCursor(row.pagination),
  };
}

export interface CommentIntent {
  text: string;
  key: string;
}
export function commentIntent(previous: CommentIntent | null, text: string): CommentIntent {
  if (previous?.text === text) return previous;
  return {
    text,
    key:
      Date.now().toString(36) +
      '-' +
      Math.random().toString(36).slice(2) +
      '-' +
      Math.random().toString(36).slice(2),
  };
}
