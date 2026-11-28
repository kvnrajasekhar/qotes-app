import { REACTION_TYPES, type ReactionType } from '../../../shared/constants/reactions';

export { REACTION_TYPES, type ReactionType };
export type ReactionFilter = 'all' | ReactionType;

export interface ReactionUser {
  id: string;
  userId: string;
  username: string;
  avatarUrl?: string;
  type: ReactionType;
  createdAt: string;
}

export interface ReactionUsersPage {
  users: ReactionUser[];
  pagination: {
    cursor: string | null;
    hasMore: boolean;
  };
}