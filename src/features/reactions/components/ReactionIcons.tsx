import { Lightbulb, Zap, Waves, Feather, Sparkles } from 'lucide-react-native';
import { useThemeColors } from '../../../shared/hooks/useTheme';
import type { ReactionType } from '../types/reaction.types';

export interface ReactionIconProps { size?: number; color?: string; strokeWidth?: number; active?: boolean }
const glyphs = { insightful: Lightbulb, empowering: Zap, resonant: Waves, artistic: Feather, clap: Sparkles };

export function ReactionIcon({ type, size = 20, color, strokeWidth = 1.75, active = false }: ReactionIconProps & { type: ReactionType }) {
  const { colors } = useThemeColors('app');
  const Icon = glyphs[type];
  return <Icon size={size} color={color ?? colors.textMuted} strokeWidth={active ? strokeWidth + 0.3 : strokeWidth} />;
}
export function InsightfulIcon(props: ReactionIconProps) { return <ReactionIcon type="insightful" {...props} />; }
export function EmpoweringIcon(props: ReactionIconProps) { return <ReactionIcon type="empowering" {...props} />; }
export function ResonantIcon(props: ReactionIconProps) { return <ReactionIcon type="resonant" {...props} />; }
export function ArtisticIcon(props: ReactionIconProps) { return <ReactionIcon type="artistic" {...props} />; }
export function ClapIcon(props: ReactionIconProps) { return <ReactionIcon type="clap" {...props} />; }
export const REACTION_ICONS = { insightful: InsightfulIcon, empowering: EmpoweringIcon, resonant: ResonantIcon, artistic: ArtisticIcon, clap: ClapIcon };
