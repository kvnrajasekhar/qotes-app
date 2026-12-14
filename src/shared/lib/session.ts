export interface SessionIdentity {
  userId: string;
  username: string;
}

export const SESSION_IDENTITY_KEY = ['session', 'identity'] as const;

/** Client identity hints only; API authorization still belongs to the server. */
export function readSessionIdentity(token: string): SessionIdentity | null {
  try {
    const segment = token.split('.')[1];
    if (!segment) return null;
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const value: unknown = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')));
    if (typeof value !== 'object' || value === null || !('userId' in value) || typeof value.userId !== 'string'
      || !value.userId || !('username' in value) || typeof value.username !== 'string' || !value.username) return null;
    return { userId: value.userId, username: value.username };
  } catch { return null; }
}
