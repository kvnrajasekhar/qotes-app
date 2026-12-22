import { useLayoutEffect, useRef } from 'react';
import { readTextDraft, registerSessionCheckpoint, writeRecoverableValue } from '../lib/sessionRecovery';
import { showGlobalErrorToast, showGlobalNotice } from '../stores/global-error-toast.store';

/** Only explicitly selected text fields are checkpointed; never pass credentials here. */
export function useSessionTextDraft(userId: string | undefined, form: string, ready: boolean, dirty: boolean,
  fields: Record<string, string>, restore: (fields: Record<string, string>) => void, optionalDefaults: Readonly<Record<string, string>> = {}) {
  const key = userId ? `qotes-recovery-${userId}-${form}` : null;
  const current = useRef({ fields, dirty, restore });
  current.current = { fields, dirty, restore };
  const restoredKey = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!key || !ready || restoredKey.current === key) return;
    restoredKey.current = key;
    try {
      const saved = readTextDraft(key, Object.keys(current.current.fields), Date.now(), optionalDefaults);
      if (saved && !current.current.dirty) { current.current.restore(saved); showGlobalNotice('Unsaved text restored'); }
    } catch { showGlobalErrorToast('Could not restore unsaved text from this device.'); }
  }, [key, ready]);
  useLayoutEffect(() => {
    if (!key || !ready) return;
    return registerSessionCheckpoint(() => {
      try {
        writeRecoverableValue(key, current.current.dirty
          ? JSON.stringify({ savedAt: Date.now(), fields: current.current.fields }) : null);
        return true;
      } catch { return false; }
    });
  }, [key, ready]);
  return { clear: () => {
    if (!key) return true;
    try { writeRecoverableValue(key, null); return true; }
    catch { showGlobalErrorToast('Could not clear the recovered draft on this device.'); return false; }
  } };
}
