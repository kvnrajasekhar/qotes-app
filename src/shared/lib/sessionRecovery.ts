import { feedStorage } from './storage';

const checkpoints = new Set<() => boolean>();
const pendingWrites = new Map<string, string | null>();
let recovering = false;
let generation = 0;

export function registerSessionCheckpoint(save: () => boolean): () => void {
  checkpoints.add(save);
  return () => { checkpoints.delete(save); };
}

export function readRecoverableValue(key: string): string | null | undefined {
  return pendingWrites.has(key) ? pendingWrites.get(key) : feedStorage.getString(key);
}

export function writeRecoverableValue(key: string, value: string | null): void {
  // Retain failed writes in memory so login navigation cannot destroy the only copy.
  pendingWrites.set(key, value);
  if (value === null) feedStorage.delete(key); else feedStorage.set(key, value);
  pendingWrites.delete(key);
}

export function checkpointSessionWork(): boolean {
  let saved = true;
  if (!recovering) for (const checkpoint of checkpoints) {
    try { if (!checkpoint()) saved = false; } catch { saved = false; }
  }
  for (const [key, value] of pendingWrites) {
    try { writeRecoverableValue(key, value); } catch { saved = false; }
  }
  return saved && pendingWrites.size === 0;
}

export function setSessionRecovering(value: boolean): void { recovering = value; }
export function isSessionRecovering(): boolean { return recovering; }
export function recoveryGeneration(): number { return generation; }

export function clearRecoveryMemory(): void {
  generation++;
  checkpoints.clear();
  pendingWrites.clear();
  recovering = false;
}

const MAX_AGE = 7 * 24 * 60 * 60 * 1000;
export function readTextDraft(key: string, names: readonly string[], now = Date.now(), optionalDefaults: Readonly<Record<string, string>> = {}): Record<string, string> | null {
  const raw = readRecoverableValue(key);
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null || !('savedAt' in value) || typeof value.savedAt !== 'number'
      || !Number.isFinite(value.savedAt) || value.savedAt > now || now - value.savedAt > MAX_AGE
      || !('fields' in value) || typeof value.fields !== 'object' || value.fields === null) return null;
    const fields = value.fields;
    const result: Record<string, string> = {};
    for (const name of names) {
      if (!(name in fields)) { if (Object.hasOwn(optionalDefaults, name)) { result[name] = optionalDefaults[name]; continue; } return null; }
      const field: unknown = Reflect.get(fields, name);
      if (typeof field !== 'string') return null;
      result[name] = field;
    }
    return result;
  } catch { return null; }
}
