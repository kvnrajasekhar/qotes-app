import { apiRequest } from '../client';
import { parseSafetyPage } from './safetySettings.contract';
export type { SafetyEntry } from './safetySettings.contract';
export const safetySettingsApi = {
  async list(kind: 'blocks' | 'preferences', cursor?: string, signal?: AbortSignal) {
    const path = kind === 'blocks' ? '/safety/blocks' : '/preferences/not-interested';
    return parseSafetyPage(
      await apiRequest(path + (cursor ? '?cursor=' + encodeURIComponent(cursor) : ''), { signal }),
      kind,
    );
  },
  async removePreference(id: string) {
    await apiRequest('/preferences/not-interested/' + encodeURIComponent(id), { method: 'DELETE' });
  },
};
