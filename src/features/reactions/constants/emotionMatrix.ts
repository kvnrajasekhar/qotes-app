import type { ComponentType } from 'react';

import {
  ArtisticIcon,
  ClapIcon,
  EmpoweringIcon,
  InsightfulIcon,
  ResonantIcon,
  type ReactionIconProps,
} from '../components/ReactionIcons';
import type { ReactionType } from '../types/reaction.types';

export type { ReactionType } from '../types/reaction.types';

export interface AccentTokens {
  dark: string;
  light: string;
}

export interface EmotionMeta {
  type: ReactionType;
  label: string;
  hint: string;
  accent: AccentTokens;
  Icon: ComponentType<ReactionIconProps>;
}

/** Display order of the 5-emotion matrix. Accessible strong colors complement the monochrome foundation. */
export const EMOTION_MATRIX: readonly EmotionMeta[] = [
  { type: 'insightful', label: 'Insightful', hint: 'Made me think', accent: { dark: '#60A5FA', light: '#1D4ED8' }, Icon: InsightfulIcon },
  { type: 'empowering', label: 'Empowering', hint: 'Gave me strength', accent: { dark: '#34D399', light: '#047857' }, Icon: EmpoweringIcon },
  { type: 'resonant', label: 'Resonant', hint: 'Felt true to me', accent: { dark: '#FBBF24', light: '#B45309' }, Icon: ResonantIcon },
  { type: 'artistic', label: 'Artistic', hint: 'Beautifully said', accent: { dark: '#A78BFA', light: '#6D28D9' }, Icon: ArtisticIcon },
  { type: 'clap', label: 'Clap', hint: 'Well done', accent: { dark: '#F87171', light: '#B91C1C' }, Icon: ClapIcon },
];

export const EMOTION_BY_TYPE = Object.fromEntries(
  EMOTION_MATRIX.map((e) => [e.type, e]),
) as Record<ReactionType, EmotionMeta>;