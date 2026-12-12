import { apiRequest } from '../client';
import { record } from '../response.contract';
import { parseActivityPage } from './activity.contract';
export const activityApi = {
  async list(cursor?: string, signal?: AbortSignal) {
    return parseActivityPage(
      await apiRequest('/notification?limit=20' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''), {
        signal,
      }),
    );
  },
  async unread(signal?: AbortSignal): Promise<number> {
    const row = record(await apiRequest('/notification/unread-count', { signal }));
    if (typeof row.unreadCount !== 'number' || !Number.isInteger(row.unreadCount) || row.unreadCount < 0)
      throw new Error('Invalid unread count.');
    return row.unreadCount;
  },
  async read(id: string) {
    await apiRequest('/notification/' + encodeURIComponent(id) + '/read', { method: 'PATCH' });
  },
  async readAll() {
    await apiRequest('/notification/read-all', { method: 'POST' });
  },
  async remove(id: string) {
    await apiRequest('/notification/' + encodeURIComponent(id), { method: 'DELETE' });
  },
};
