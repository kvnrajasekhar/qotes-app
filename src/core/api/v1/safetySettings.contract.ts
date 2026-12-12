import { pageCursor, publicPerson, record, requiredString, type PageCursor } from '../response.contract';
export interface SafetyEntry {
  id: string;
  targetId: string;
  label: string;
}
export function parseSafetyPage(
  value: unknown,
  kind: 'blocks' | 'preferences',
): { items: SafetyEntry[]; pagination: PageCursor } {
  const row = record(value);
  const rows = row[kind];
  if (!Array.isArray(rows)) throw new Error('Invalid safety settings response.');
  const items = rows.map((value) => {
    const entry = record(value);
    if (kind === 'blocks') {
      const user = publicPerson(entry.user);
      return { id: requiredString(entry._id), targetId: user._id, label: '@' + user.username };
    }
    const type = requiredString(entry.type);
    if (!['QUOTE', 'AUTHOR', 'TAG'].includes(type)) throw new Error('Invalid preference type.');
    const targetId = requiredString(entry.targetId);
    return {
      id: requiredString(entry._id),
      targetId,
      label:
        typeof entry.label === 'string'
          ? entry.label
          : type === 'TAG'
            ? '#' + targetId.replace(/^#/, '')
            : type === 'AUTHOR'
              ? 'Hidden writer'
              : 'Hidden quote',
    };
  });
  return { items, pagination: pageCursor(row.pagination) };
}
