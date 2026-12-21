import { usePreventRemove } from 'expo-router';
import { useRef, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { isSessionRecovering } from '../lib/sessionRecovery';

/** The same confirmation handles Cancel, native back, and browser navigation. */
export function useDiscardChanges(dirty: boolean, busy: boolean, onDiscard?: () => boolean | void, saveDraft?: () => boolean) {
  const [pending, setPending] = useState<(() => void) | null>(null);
  const [allowed, setAllowed] = useState(false);
  const allowRef = useRef(false);
  const disable = usePreventRemove((dirty || busy) && !allowed, ({ repeat }) => {
    if (isSessionRecovering()) { allowRef.current = true; setAllowed(true); repeat(); return; }
    if (!busy) setPending(() => repeat);
  });
  const finish = (action: () => void) => {
    allowRef.current = true;
    setAllowed(true);
    disable();
    action();
  };
  return {
    finish,
    cancel: (action: () => void) => {
      if (busy) return;
      if (!dirty || allowRef.current) finish(action);
      else setPending(() => action);
    },
    dialog: <ConfirmDialog visible={pending !== null} title="Discard changes?"
      message="Your unsaved changes will be lost." confirmLabel="Discard" cancelLabel="Keep editing" destructive
      alternativeLabel={saveDraft ? 'Save draft' : undefined}
      onAlternative={saveDraft ? () => {
        if (!pending || busy || !saveDraft()) return;
        const action = pending;
        setPending(null);
        finish(action);
      } : undefined}
      onCancel={() => setPending(null)} onConfirm={() => {
        if (!pending || busy) return;
        if (onDiscard?.() === false) return;
        const action = pending;
        setPending(null);
        finish(action);
      }} />,
  };
}
