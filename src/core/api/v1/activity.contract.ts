import { pageCursor, publicPerson, record, requiredString, type PublicPerson } from '../response.contract';
export interface ActivityItem {
  _id: string;
  type: string;
  message: string;
  sender: PublicPerson | null;
  referenceId?: string;
  referenceType?: string;
  quoteId?: string;
  isRead: boolean;
  createdAt: string;
}
export function parseActivity(value: unknown): ActivityItem {
  const row = record(value);
  if (typeof row.isRead !== 'boolean') throw new Error('Invalid notification read state.');
  const createdAt = requiredString(row.createdAt);
  if (Number.isNaN(Date.parse(createdAt))) throw new Error('Invalid notification date.');
  const metadata = row.metadata == null ? {} : record(row.metadata);
  return {
    _id: requiredString(row._id),
    type: requiredString(row.type),
    message: row.type === 'REQUOTE_QUOTE'
      ? requiredString(row.message).replace(/\bechoed your quote\b/g, 'requoted your quote')
      : requiredString(row.message),
    sender: row.sender == null ? null : publicPerson(row.sender),
    isRead: row.isRead,
    createdAt,
    referenceId: typeof row.referenceId === 'string' ? row.referenceId : undefined,
    referenceType: typeof row.referenceType === 'string' ? row.referenceType : undefined,
    quoteId: typeof metadata.quoteId === 'string' ? metadata.quoteId : undefined,
  };
}
export function activityDestination(item: ActivityItem): string | null {
  if (item.referenceType === 'User' && item.sender) return '/u/' + encodeURIComponent(item.sender.username);
  const quoteId = item.referenceType === 'Quote' ? item.referenceId : item.quoteId;
  return quoteId ? '/quote/' + encodeURIComponent(quoteId) : null;
}
export function parseActivityPage(value: unknown) {
  const row = record(value);
  if (!Array.isArray(row.notifications)) throw new Error('Invalid Activity response.');
  return { items: row.notifications.map(parseActivity), pagination: pageCursor(row.pagination) };
}
