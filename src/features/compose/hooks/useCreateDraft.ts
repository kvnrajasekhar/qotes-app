import { useEffect, useRef, useState } from 'react';
import { feedStorage } from '../../../shared/lib/storage';
import { showGlobalErrorToast, showGlobalNotice } from '../../../shared/stores/global-error-toast.store';
import { decodeDraft, encodeDraft } from '../draft';
import type { ComposeQuoteInput } from '../types/compose.types';

const EMPTY: ComposeQuoteInput = { text: '', author: '', category: null, tags: [] };
export function useCreateDraft(userId: string | undefined, enabled: boolean, value: ComposeQuoteInput,
  restore: (draft: ComposeQuoteInput) => void) {
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const active = useRef(true);
  const key = userId ? 'qotes-create-draft-' + userId : null;
  const restoreRef = useRef(restore);
  restoreRef.current = restore;
  useEffect(() => {
    if (!enabled || !key) return;
    active.current = true;
    let draft: ComposeQuoteInput | null = null;
    try {
      const raw = feedStorage.getString(key);
      draft = raw ? decodeDraft(raw) : null;
      if (raw && !draft) feedStorage.delete(key);
      if (draft) showGlobalNotice('Draft restored');
    } catch { showGlobalErrorToast('Could not restore your draft.'); }
    restoreRef.current(draft ?? EMPTY);
    setReadyKey(key);
  }, [key, enabled]);
  const save = () => {
    if (!key || !enabled || readyKey !== key) return false;
    try {
      const encoded = encodeDraft(value);
      if (encoded) feedStorage.set(key, encoded); else feedStorage.delete(key);
      return true;
    } catch { showGlobalErrorToast('Could not save your draft on this device.'); return false; }
  };
  useEffect(() => {
    if (!enabled || !key || readyKey !== key) return;
    const timer = setTimeout(() => { if (active.current) save(); }, 300);
    return () => clearTimeout(timer);
  }, [readyKey, enabled, key, value.text, value.author, value.category, value.tags]);
  return { save, clear: () => {
    try {
      if (key) feedStorage.delete(key);
      active.current = false;
      return true;
    } catch { showGlobalErrorToast('Could not clear your saved draft. Please retry.'); return false; }
  } };
}
