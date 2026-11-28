import { apiRequest } from '../client';

export type ReportTargetType = 'quote' | 'user';

export interface ReportContentInput {
  targetType: ReportTargetType;
  targetId: string;
  reason?: string;
}

export const safetyApiV1 = {
  /** POST /safety/block/:userId */
  async blockUser(userId: string): Promise<void> {
    await apiRequest(`/safety/block/${encodeURIComponent(userId)}`, { method: 'POST' });
  },

  /** DELETE /safety/block/:userId */
  async unblockUser(userId: string): Promise<void> {
    await apiRequest(`/safety/block/${encodeURIComponent(userId)}`, { method: 'DELETE' });
  },

  /** POST /safety/report */
  async reportContent(input: ReportContentInput): Promise<void> {
    await apiRequest('/safety/report', { method: 'POST', body: input, authenticated: 'optional' });
  },

  /** POST /safety/report (legacy username payload helper) */
  async reportUser(input: { username: string; reason?: string }): Promise<void> {
    await apiRequest('/safety/report', { method: 'POST', body: input, authenticated: 'optional' });
  },
};
