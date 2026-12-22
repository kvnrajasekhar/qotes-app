import { MAX_TAGS, TAG_MAX_LENGTH } from '../types/compose.types';

export function validateTag(raw: string, tags: readonly string[]): { tag?: string; error?: string } {
  const tag = raw.trim().replace(/^#/, '');
  if (!raw.trim()) return {};
  if (!tag || !/^[A-Za-z0-9]+$/.test(tag)) return { error: 'Use letters and numbers only, with an optional leading #.' };
  if (tag.length > TAG_MAX_LENGTH) return { error: `Use ${TAG_MAX_LENGTH} characters or fewer for each tag.` };
  if (tags.some((value) => value.replace(/^#/, '').toLowerCase() === tag.toLowerCase())) return { error: 'That tag is already added. Choose another or clear this input.' };
  if (tags.length >= MAX_TAGS) return { error: `Maximum ${MAX_TAGS} tags. Remove one before adding another.` };
  return { tag };
}
