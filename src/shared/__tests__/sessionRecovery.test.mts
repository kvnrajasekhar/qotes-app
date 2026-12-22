import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './loadSource.mts';
import { hookHarness } from './hookHarness.mts';
import React from 'react';

function storage() {
  const disk = new Map<string, string>();
  let failing = false;
  const recovery = loadSource('src/shared/lib/sessionRecovery.ts', { './storage': { feedStorage: {
    getString: (key: string) => disk.get(key),
    set: (key: string, value: string) => { if (failing) throw new Error('Disk full'); disk.set(key, value); },
    delete: (key: string) => { if (failing) throw new Error('Disk full'); disk.delete(key); },
  } } });
  return { disk, recovery, fail(value: boolean) { failing = value; } };
}

test('session checkpoint saves the latest form text, restores only its account, and clears deliberately', () => {
  const { disk, recovery } = storage();
  const first = hookHarness();
  const source = loadSource('src/shared/hooks/useSessionTextDraft.ts', {
    react: first.react, '../lib/sessionRecovery': recovery,
    '../stores/global-error-toast.store': { showGlobalErrorToast() {}, showGlobalNotice() {} },
  });
  let owner: string | undefined = 'alice', restored = '';
  let text = 'First version';
  const render = () => first.render(() => source.useSessionTextDraft(owner, 'quote-edit-123', true, true,
    { text }, (fields: Record<string, string>) => { restored = fields.text; }));
  render(); text = 'Latest text\n智慧 🌱'; render();
  assert.equal(recovery.checkpointSessionWork(), true);
  owner = undefined; render(); first.unmount();
  assert.equal(disk.size, 1);
  const second = hookHarness();
  const next = loadSource('src/shared/hooks/useSessionTextDraft.ts', {
    react: second.react, '../lib/sessionRecovery': recovery,
    '../stores/global-error-toast.store': { showGlobalErrorToast() {}, showGlobalNotice() {} },
  });
  const restore = (user: string) => second.render(() => next.useSessionTextDraft(user, 'quote-edit-123', true, false,
    { text: '' }, (fields: Record<string, string>) => { restored = fields.text; }));
  restore('bob'); assert.equal(restored, '');
  const draft = restore('alice'); assert.equal(restored, text);
  assert.equal(draft.clear(), true); assert.equal(disk.size, 0);
  second.unmount();
});

test('failed disk writes retain recoverable text in memory and retry after the editor unmounts', () => {
  const s = storage(); s.fail(true);
  const unregister = s.recovery.registerSessionCheckpoint(() => {
    s.recovery.writeRecoverableValue('qotes-recovery-alice-comment', 'latest draft'); return true;
  });
  assert.equal(s.recovery.checkpointSessionWork(), false);
  unregister();
  assert.equal(s.recovery.readRecoverableValue('qotes-recovery-alice-comment'), 'latest draft');
  s.fail(false);
  assert.equal(s.recovery.checkpointSessionWork(), true);
  assert.equal(s.disk.get('qotes-recovery-alice-comment'), 'latest draft');
  s.fail(true); try { s.recovery.writeRecoverableValue('private', 'not persisted'); } catch {}
  s.recovery.clearRecoveryMemory();
  assert.equal(s.recovery.readRecoverableValue('private'), undefined);
});

test('stored text drafts reject expired and malformed data and ignore unrequested fields', () => {
  const { recovery } = storage();
  const save = (value: unknown) => recovery.writeRecoverableValue('draft', JSON.stringify(value));
  save({ savedAt: 100, fields: { text: 'Words', extra: 'not part of this form' } });
  assert.deepEqual(Object.keys(recovery.readTextDraft('draft', ['text'], 101)), ['text']);
  for (const value of [{ savedAt: 100, fields: { text: 123 } }, { savedAt: 100, fields: {} },
    { savedAt: 102, fields: { text: 'Future' } }, { savedAt: 100 - 8 * 86400000, fields: { text: 'Old' } }]) {
    save(value); assert.equal(recovery.readTextDraft('draft', ['text'], 101), null);
  }
});

test('concurrent expiry callbacks cannot overwrite saved work after identity has cleared', () => {
  const { disk, recovery } = storage(); let dirty = true;
  recovery.registerSessionCheckpoint(() => {
    recovery.writeRecoverableValue('draft', dirty ? 'latest text' : null); return true;
  });
  assert.equal(recovery.checkpointSessionWork(), true);
  recovery.setSessionRecovering(true); dirty = false;
  assert.equal(recovery.checkpointSessionWork(), true); assert.equal(disk.get('draft'), 'latest text');
  recovery.clearRecoveryMemory(); disk.clear(); recovery.checkpointSessionWork(); assert.equal(disk.size, 0);
});

test('late identity hydration never replaces text already entered on the current screen', () => {
  const { recovery } = storage();
  recovery.writeRecoverableValue('qotes-recovery-alice-form', JSON.stringify({ savedAt: Date.now(), fields: { text: 'Older draft' } }));
  const h = hookHarness(); let user: string | undefined, restored = '';
  const { useSessionTextDraft } = loadSource('src/shared/hooks/useSessionTextDraft.ts', {
    react: h.react, '../lib/sessionRecovery': recovery,
    '../stores/global-error-toast.store': { showGlobalErrorToast() {}, showGlobalNotice() {} },
  });
  const render = () => h.render(() => useSessionTextDraft(user, 'form', true, true, { text: 'Newer edits' },
    (fields: Record<string, string>) => { restored = fields.text; }));
  render(); user = 'alice'; render(); assert.equal(restored, ''); h.unmount();
});

test('create drafts checkpoint synchronously without waiting for debounce or retaining a live identity', () => {
  const { disk, recovery } = storage();
  const h = hookHarness();
  const draftCodec = loadSource('src/features/compose/draft.ts', {});
  const timers = new Set<() => void>();
  const source = loadSource('src/features/compose/hooks/useCreateDraft.ts', {
    react: h.react, '../../../shared/lib/sessionRecovery': recovery, '../draft': draftCodec,
    '../../../shared/stores/global-error-toast.store': { showGlobalErrorToast() {}, showGlobalNotice() {} },
  }, { setTimeout: (fn: () => void) => { timers.add(fn); return fn; }, clearTimeout: (fn: () => void) => timers.delete(fn) });
  let user: string | undefined = 'alice';
  let value = { text: '', author: '', category: null, tags: [] };
  const render = () => h.render(() => source.useCreateDraft(user, true, value, (next: typeof value) => { value = next; }));
  render(); render(); value = { ...value, text: 'Typed immediately before expiry' }; render();
  assert.equal(disk.size, 0);
  assert.equal(recovery.checkpointSessionWork(), true);
  user = undefined; render(); h.unmount();
  assert.equal(draftCodec.decodeDraft(disk.get('qotes-create-draft-alice')).text, value.text);
});

test('comment recovery retains a submitted retry key and clears it after confirmed success', async () => {
  const { disk, recovery } = storage();
  const contract = loadSource('src/core/api/v1/comments.contract.ts', { '../response.contract': {} });
  const calls: Array<{ key: string; text: string }> = [];
  let fail = true;
  function mount() {
    const h = hookHarness();
    const notices = { showGlobalErrorToast() {}, showGlobalNotice() {} };
    const drafts = loadSource('src/shared/hooks/useSessionTextDraft.ts', {
      react: h.react, '../lib/sessionRecovery': recovery, '../stores/global-error-toast.store': notices,
    });
    const { CommentComposer } = loadSource('src/features/feed/components/CommentComposer.tsx', {
      '../../../shared/lib/formFeedback': loadSource('src/shared/lib/formFeedback.ts', {}),
      '../../../shared/stores/global-error-toast.store': notices,
      react: h.react, 'react-native': { ActivityIndicator: 'Spinner', Pressable: 'Pressable', View: 'View' },
      '../../../shared/components/Typography': { Text: 'Text', TextInput: 'TextInput' },
      'expo-router': { useRouter: () => ({}) }, '../../auth': { useAuth: () => ({ token: 'session' }) },
      '../../profile/public': { useCurrentIdentity: () => ({ identity: { userId: 'alice' } }) },
      '../../../core/api/v1/comments.contract': contract,
      '../../../shared/hooks/useTheme': { useThemeColors: () => ({ colors: {} }) },
      '../../../shared/hooks/useSessionTextDraft': drafts,
      '../hooks/useComments': { useCommentMutation: () => ({ isPending: false, reset() {},
        mutateAsync: async (value: { key: string; text: string }) => {
          calls.push(value);
          if (fail) { recovery.checkpointSessionWork(); throw new Error('Expired session'); }
        } }) },
    });
    const render = () => h.render(() => CommentComposer({ quoteId: 'quote-a' }));
    const input = (tree: any) => (React.Children.toArray(tree.props.children) as React.ReactElement<any>[])[0];
    const post = async (tree: any) => {
      const row = (React.Children.toArray(tree.props.children) as React.ReactElement<any>[]).at(-1)!;
      await (React.Children.toArray(row.props.children) as React.ReactElement<any>[]).at(-1)!.props.onPress();
    };
    return { h, render, input, post };
  }
  const first = mount();
  first.input(first.render()).props.onChangeText('Reply\n智慧 🌱');
  await first.post(first.render()); first.h.unmount(); assert.equal(disk.size, 1);
  const second = mount(); second.render();
  const restored = second.render(); assert.equal(second.input(restored).props.value, 'Reply\n智慧 🌱');
  fail = false; await second.post(restored);
  assert.equal(calls.length, 2); assert.equal(calls[0].key, calls[1].key);
  await Promise.resolve(); await Promise.resolve();
  assert.equal(disk.size, 0, JSON.stringify([...disk])); second.h.unmount();
});

test('queued create autosaves cannot overwrite a checkpoint or recreate private text after logout', () => {
  const { disk, recovery } = storage(); const h = hookHarness();
  const timers = new Set<() => void>();
  const source = loadSource('src/features/compose/hooks/useCreateDraft.ts', {
    react: h.react, '../../../shared/lib/sessionRecovery': recovery,
    '../draft': loadSource('src/features/compose/draft.ts', {}),
    '../../../shared/stores/global-error-toast.store': { showGlobalErrorToast() {}, showGlobalNotice() {} },
  }, { setTimeout: (fn: () => void) => { timers.add(fn); return fn; }, clearTimeout: (fn: () => void) => timers.delete(fn) });
  let value = { text: '', author: '', category: null, tags: [] };
  const render = () => h.render(() => source.useCreateDraft('alice', true, value, (next: typeof value) => { value = next; }));
  render(); render(); value = { ...value, text: 'Private words' }; render();
  recovery.checkpointSessionWork(); recovery.setSessionRecovering(true);
  recovery.writeRecoverableValue('qotes-create-draft-alice', 'checkpoint must survive');
  for (const timer of timers) timer();
  assert.equal(disk.get('qotes-create-draft-alice'), 'checkpoint must survive');
  recovery.clearRecoveryMemory(); disk.clear();
  for (const timer of timers) timer();
  assert.equal(disk.size, 0); h.unmount();
});
