import type { ImagePickerAsset } from 'expo-image-picker';
import { Platform } from 'react-native';

import { mapPage } from './feed.api';
import type { FeedPage } from '../../../features/feed/types/feed.types';
import type {
  FollowListKind,
  FollowListPage,
  FollowListUser,
  SuggestedWriter,
  UserProfile,
} from '../../../features/profile/types/profile.types';
import { ApiRequestError, apiRequest } from '../client';

/** Collections has no controller routes yet; see SERVER_PATCHES.md. */
export const SAVED_QUOTES_PATH = '/collections/default/items';

/* ------------------------------ mappers ------------------------------ */

type Raw = Record<string, unknown>;
const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

function withQuery(path: string, query: Record<string, string | number | undefined>): string {
  const params = Object.entries(query)
    .filter((entry): entry is [string, string | number] => entry[1] !== undefined)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  return params.length ? `${path}?${params.join('&')}` : path;
}

function displayNameOf(first: string, last: string, username: string): string {
  return `${first} ${last}`.trim() || username;
}

export function mapProfile(raw: unknown): UserProfile {
  if (!isRecord(raw) || !str(raw._id) || !str(raw.username)) {
    throw new ApiRequestError(502, 'Unexpected profile response from the server.');
  }
  const stats = isRecord(raw.stats) ? raw.stats : {};
  const firstName = str(raw.firstName);
  const lastName = str(raw.lastName);
  const username = str(raw.username);
  const avatarUrl = str(raw.avatarUrl);

  return {
    _id: str(raw._id),
    username,
    firstName,
    lastName,
    displayName: displayNameOf(firstName, lastName, username),
    bio: str(raw.bio),
    ...(avatarUrl ? { avatarUrl } : {}),
    stats: {
      quoteCount: count(stats.quoteCount),
      followerCount: count(stats.followerCount),
      followingCount: count(stats.followingCount),
    },
    joinedAt: str(raw.createdAt) || undefined,
    isFollowing: raw.isFollowing === true,
    followsYou: raw.followsYou === true,
    isBlocked: raw.isBlocked === true,
  };
}

export interface CollectionSummary {
  _id: string;
  name: string;
  isDefault: boolean;
  itemCount: number;
}

function mapFollowUser(raw: unknown, kind: FollowListKind, isOwnList: boolean): FollowListUser | null {
  if (!isRecord(raw) || !str(raw._id) || !str(raw.username)) return null;
  const username = str(raw.username);
  const avatarUrl = str(raw.avatarUrl);
  return {
    _id: str(raw._id),
    username,
    displayName: displayNameOf(str(raw.firstName), str(raw.lastName), username),
    bio: str(raw.bio),
    ...(avatarUrl ? { avatarUrl } : {}),
    // The server only reports one direction per list; the other is implied when it's the viewer's own list.
    isFollowing: kind === 'following' && isOwnList ? true : raw.isFollowing === true,
    followsYou: kind === 'followers' && isOwnList ? true : raw.followsYou === true,
  };
}

function mapFollowPage(data: unknown, kind: FollowListKind, isOwnList: boolean): FollowListPage {
  const src = isRecord(data) ? data : {};
  // Followers come back as `users`, following as `following`.
  const rows = Array.isArray(src.users) ? src.users : Array.isArray(src.following) ? src.following : [];
  const pagination = isRecord(src.pagination) ? src.pagination : {};
  const cursor = str(pagination.nextCursor ?? pagination.cursor) || null;
  return {
    users: rows.map((r) => mapFollowUser(r, kind, isOwnList)).filter((u): u is FollowListUser => u !== null),
    pagination: { cursor, hasMore: pagination.hasMore === true && cursor !== null },
  };
}

function mapSuggestedWriter(raw: unknown): SuggestedWriter | null {
  if (!isRecord(raw) || !str(raw._id) || !str(raw.username)) return null;
  const stats = isRecord(raw.stats) ? raw.stats : {};
  const username = str(raw.username);
  const avatarUrl = str(raw.avatarUrl ?? raw.avatar);
  return {
    _id: str(raw._id),
    username,
    displayName: displayNameOf(str(raw.firstName), str(raw.lastName), username),
    ...(avatarUrl ? { avatarUrl } : {}),
    followerCount: count(stats.followerCount),
    isFollowing: false,
  };
}

/* ------------------------------ uploads ------------------------------ */

async function buildAvatarForm(asset: ImagePickerAsset): Promise<FormData> {
  const form = new FormData();
  const mime = asset.mimeType ?? 'image/jpeg';
  let name = asset.fileName ?? `avatar-${Date.now()}`;
  // The server derives the stored extension from the original name.
  if (!/\.[a-z0-9]+$/i.test(name)) name += `.${mime.split('/')[1] ?? 'jpg'}`;

  if (Platform.OS === 'web') {
    const blob = await (await fetch(asset.uri)).blob();
    form.append('avatar', blob, name);
  } else {
    form.append('avatar', { uri: asset.uri, name, type: mime } as unknown as Blob);
  }
  return form;
}

/* -------------------------------- API -------------------------------- */

export const userApiV1 = {
  /** GET /user/u/:username (public; a token is attached when available). */
  async getProfile(username: string, signal?: AbortSignal): Promise<UserProfile> {
    const data = await apiRequest(`/user/u/${encodeURIComponent(username)}`, { signal });
    return mapProfile(data);
  },

  /** The current server's /user/profile/me handler is broken; resolve the authenticated user's username via the profile route. */
  async getCurrentProfile(username: string, signal?: AbortSignal): Promise<UserProfile> {
    const data = await apiRequest(`/user/u/${encodeURIComponent(username)}`, { signal });
    return mapProfile(data);
  },

  /** PATCH /user/profile/me */
  async updateProfile(fields: { firstName: string; lastName: string; bio: string }): Promise<void> {
    await apiRequest('/user/profile/me', { method: 'PATCH', body: fields });
  },

  /** PUT /user/avatar (multipart, field "avatar") */
  async uploadAvatar(asset: ImagePickerAsset): Promise<{ avatarUrl: string }> {
    const form = await buildAvatarForm(asset);
    const data = await apiRequest<{ avatarUrl?: string }>('/user/avatar', {
      method: 'PUT',
      body: form,
    });
    if (!data?.avatarUrl || typeof data.avatarUrl !== 'string') throw new ApiRequestError(502, 'Invalid avatar response. Please refresh your profile.');
    return { avatarUrl: data.avatarUrl };
  },

  /** POST /user/follow/:id. Repeating the desired state is safe. */
  async setFollow(targetUserId: string, followed: boolean): Promise<{ followed: boolean }> {
    const data = await apiRequest<{ followed?: boolean }>(`/user/follow/${encodeURIComponent(targetUserId)}`, {
      method: 'POST',
      body: { followed },
    });
    if (typeof data?.followed !== 'boolean') throw new ApiRequestError(502, 'Invalid follow response');
    return { followed: data.followed };
  },

  /** GET /user/:userId/followers | /user/:userId/following */
  async getFollowList(
    userId: string,
    kind: FollowListKind,
    opts: { cursor?: string; limit?: number; viewerId?: string; signal?: AbortSignal } = {},
  ): Promise<FollowListPage> {
    const data = await apiRequest(withQuery(`/user/${encodeURIComponent(userId)}/${kind}`, {
      cursor: opts.cursor,
      limit: opts.limit ?? 20,
    }), {
      signal: opts.signal,
    });
    return mapFollowPage(data, kind, opts.viewerId === userId);
  },

  /** GET /feed/q/:userId: posts and requotes created by a user. */
  async getUserQuotes(
    userId: string,
    opts: { cursor?: string; limit?: number; signal?: AbortSignal } = {},
  ): Promise<FeedPage> {
    const data = await apiRequest(withQuery(`/feed/q/${encodeURIComponent(userId)}`, {
      cursor: opts.cursor,
      limit: opts.limit ?? 10,
    }), {
      signal: opts.signal,
      authenticated: 'optional',
    });
    return mapPage(data);
  },

  /** GET /collections: returns the user's default Bookmarks collection. */
  async getDefaultCollection(signal?: AbortSignal): Promise<CollectionSummary> {
    const data = await apiRequest<Raw>('/collections', { signal });
    const list = isRecord(data) && Array.isArray(data.collections) ? data.collections : [];
    const collections = list
      .filter((item): item is Raw => isRecord(item) && Boolean(str(item._id)))
      .map((item) => ({
        _id: str(item._id),
        name: str(item.name) || 'Bookmarks',
        isDefault: item.isDefault === true,
        itemCount: count(item.itemCount),
      }));
    const match = collections.find((c) => c.isDefault) ?? collections[0];
    if (!match) {
      throw new ApiRequestError(404, 'Default bookmarks collection not found.');
    }
    return match;
  },

  /** POST /collections/:id/items (409 means already saved — treated as idempotent success). */
  async addToBookmarks(collectionId: string, quoteId: string): Promise<void> {
    try {
      await apiRequest(`/collections/${encodeURIComponent(collectionId)}/items`, {
        method: 'POST',
        body: { quoteId },
      });
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 409) return;
      throw err;
    }
  },

  /** DELETE /collections/:id/items/:quoteId (404 means already removed — treated as idempotent success). */
  async removeFromBookmarks(collectionId: string, quoteId: string): Promise<void> {
    try {
      await apiRequest(`/collections/${encodeURIComponent(collectionId)}/items/${encodeURIComponent(quoteId)}`, {
        method: 'DELETE',
      });
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 404) return;
      throw err;
    }
  },

  /** GET /collections/default/items: saved quotes for the signed-in user. */
  async getSavedQuotes(opts: { cursor?: string; limit?: number; signal?: AbortSignal } = {}): Promise<FeedPage> {
    const data = await apiRequest<Raw>(withQuery(SAVED_QUOTES_PATH, {
      cursor: opts.cursor,
      limit: opts.limit ?? 10,
    }), {
      signal: opts.signal,
    });
    const rows = isRecord(data) ? (data.items ?? data.quotes) : undefined;
    const page = mapPage({ quotes: rows, pagination: isRecord(data) ? data.pagination : undefined });
    return { ...page, quotes: page.quotes.map((quote) => ({ ...quote, isSaved: true })) };
  },

  /** DELETE /user/profile/me */
  async deleteAccount(): Promise<void> {
    await apiRequest('/user/profile/me', { method: 'DELETE' });
  },

  /** GET /user/suggested/public: most-followed writers; used by the "Your feed is quiet" state. */
  async getSuggestedWriters(limit = 8, signal?: AbortSignal): Promise<SuggestedWriter[]> {
    const data = await apiRequest<unknown>(withQuery('/user/suggested/public', { limit }), { signal });
    return (Array.isArray(data) ? data : []).map(mapSuggestedWriter).filter((w): w is SuggestedWriter => w !== null);
  },

  /** POST /preferences/not-interested */
  async saveNotInterested(input: { type: string; targetId: string; reason?: string }): Promise<void> {
    await apiRequest('/preferences/not-interested', { method: 'POST', body: input });
  },
};
