export const REACTION_TYPES = ['insightful', 'empowering', 'resonant', 'artistic', 'clap'] as const;

export type ReactionType = (typeof REACTION_TYPES)[number];

/**
 * Single wire-to-display/canonical reaction mapper.
 * Accepts canonical keys and any legacy server spellings.
 */
export const REACTION_WIRE_MAP: Record<string, ReactionType> = {
  insightful: 'insightful',
  enlightening: 'insightful',
  empowering: 'empowering',
  inspired: 'empowering',
  resonant: 'resonant',
  artistic: 'artistic',
  clap: 'clap',
  thoughtful: 'insightful',
  inspriring: 'empowering',
  realatable: 'resonant',
  'eye-opening': 'artistic',
  like: 'clap',
};

export function normalizeReactionType(raw: unknown): ReactionType | null {
  if (typeof raw !== 'string') return null;
  const key = raw.trim().toLowerCase();
  return REACTION_WIRE_MAP[key] ?? null;
}
