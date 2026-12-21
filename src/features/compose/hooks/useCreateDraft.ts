import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { isSessionRecovering, readRecoverableValue, recoveryGeneration, registerSessionCheckpoint, writeRecoverableValue } from '../../../shared/lib/sessionRecovery';
import { showGlobalErrorToast, showGlobalNotice } from '../../../shared/stores/global-error-toast.store';
import { decodeDraft, encodeDraft } from '../draft';
import type { ComposeQuoteInput } from '../types/compose.types';

const EMPTY: ComposeQuoteInput = { text: '', author: '', category: null, tags: [] };
export function useCreateDraft(userId: string | undefined, enabled: boolean, value: ComposeQuoteInput,
  restore: (draft: ComposeQuoteInput) => void) {
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const active = useRef(true);
  const key = userId ? 'qotes-create-draft-' + userId : null;
  const generation = useMemo(recoveryGeneration, [key]);
  const restoreRef = useRef(restore);
  const valueRef = useRef(value);
  valueRef.current = value;
  restoreRef.current = restore;
  useEffect(() => {
    if (!enabled || !key) return;
    active.current = true;
    let draft: ComposeQuoteInput | null = null;
    try {
      const raw = readRecoverableValue(key);
      draft = raw ? decodeDraft(raw) : null;
      if (raw && !draft) writeRecoverableValue(key, null);
      if (draft && !encodeDraft(valueRef.current)) showGlobalNotice('Draft restored');
    } catch { showGlobalErrorToast('Could not restore your draft.'); }
    // Identity can finish loading after typing starts; keep those newer edits.
    if (readyKey !== null || !encodeDraft(valueRef.current)) restoreRef.current(draft ?? EMPTY);
    setReadyKey(key);
  }, [key, enabled]);
  const save = () => {
    if (!key || !enabled || readyKey !== key || generation !== recoveryGeneration()) return false;
    try {
      const encoded = encodeDraft(value);
      writeRecoverableValue(key, encoded);
      return true;
    } catch { showGlobalErrorToast('Could not save your draft on this device.'); return false; }
  };
  const saveRef = useRef(save);
  saveRef.current = save;
  useLayoutEffect(() => {
    if (!enabled || !key || readyKey !== key) return;
    return registerSessionCheckpoint(() => !active.current || saveRef.current());
  }, [readyKey, enabled, key]);
  useEffect(() => {
    if (!enabled || !key || readyKey !== key) return;
    const timer = setTimeout(() => { if (active.current && !isSessionRecovering()) saveRef.current(); }, 300);
    return () => clearTimeout(timer);
  }, [readyKey, enabled, key, value.text, value.author, value.category, value.tags]);
  return { save, clear: () => {
    try {
      if (key) writeRecoverableValue(key, null);
      active.current = false;
      return true;
    } catch { showGlobalErrorToast('Could not clear your saved draft. Please retry.'); return false; }
  } };
}
