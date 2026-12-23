import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { ApiRequestError } from '../../core/api/httpClient.ts';
import { loadSource } from './loadSource.mts';
import { hookHarness } from './hookHarness.mts';

const feedback = loadSource('src/shared/lib/formFeedback.ts', {});
const validation = loadSource('src/features/auth/lib/validation.ts', {});
const auth = loadSource('src/features/auth/lib/serverFeedback.ts', {
  '../../../shared/lib/formFeedback': feedback, './validation': validation,
});
const composeTypes = { MAX_TAGS: 5, TAG_MAX_LENGTH: 24 };
const tags = loadSource('src/features/compose/lib/tagValidation.ts', { '../types/compose.types': composeTypes });
const categories = { FEED_CATEGORIES: ['All', 'Philosophy', 'Literature', 'Stoicism', 'Poetry', 'Science', 'Art'] };
const suggestions = loadSource('src/features/feed/utils/searchSuggestions.ts', { '../types/feed.types': categories });

function nodes(element: any): any[] {
  return element && typeof element === 'object' ? [element, ...React.Children.toArray(element.props?.children).flatMap(nodes)] : [];
}
function text(element: any): string {
  return nodes(element).flatMap((node) => React.Children.toArray(node.props.children).filter((value) => typeof value === 'string')).join(' ');
}

test('signup conflicts identify only an explicitly reported field and retain ambiguous messages', () => {
  assert.equal(auth.authFeedback({ status: 409, message: 'Email already registered' }, 'signup').errors.email.includes('Sign in'), true);
  assert.equal(auth.authFeedback({ status: 409, message: 'Username already taken' }, 'signup').errors.username.includes('Choose another'), true);
  const ambiguous = auth.authFeedback({ status: 409, message: 'Username or email already registered' }, 'signup');
  assert.equal(Object.keys(ambiguous.errors).length, 0);
  assert.match(ambiguous.message, /Username or email/);
  const explicit = auth.authFeedback({ status: 422, message: 'Invalid form', fieldErrors: [{ field: 'email', message: 'Use a valid email.' }] }, 'signup');
  assert.equal(explicit.errors.email, 'Use a valid email.');
  assert.equal(explicit.message, undefined);
  assert.equal(auth.authFeedback({ status: 400, message: 'Invalid', fieldErrors: [{ field: 'identifier', message: 'Enter a username or email.' }] }, 'signin').errors.username, 'Enter a username or email.');
});

test('unmatched server validation stays visible and inherited alias properties cannot select a field', () => {
  const result = feedback.formFeedback({ message: 'Invalid', fieldErrors: [{ field: 'firstName', message: 'Fix your name.' }, { field: 'toString', message: 'Other issue.' }] }, ['firstName']);
  assert.equal(result.errors.firstName, 'Fix your name.');
  assert.equal(Object.keys(result.errors).length, 1);
  assert.equal(result.message, 'Other issue.');
});

test('auth API conversion retains validated field metadata', async () => {
  const { signin, ApiError } = loadSource('src/features/auth/api/authApi.ts', {
    '../../../core/api/client': { ApiRequestError, apiClient: { post: async () => { throw new ApiRequestError(422, 'Invalid', undefined, undefined, [{ field: 'identifier', message: 'Check your email.' }]); } } },
  });
  await assert.rejects(signin({ identifier: 'reader', password: 'test-password' }), (error: any) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.fieldErrors[0].field, 'identifier'); return true;
  });
});

test('search suggestions are bounded local proposals and never guess usernames', () => {
  for (const query of ['Philosphy', 'Philosophey', 'Philospohy']) assert.equal(suggestions.suggestedSearch(query), 'Philosophy');
  assert.equal(suggestions.suggestedSearch('#scince'), 'Science');
  for (const query of ['@scince', 'a', 'unknown words', 'Philosophy', 'a completely unrelated query']) assert.equal(suggestions.suggestedSearch(query), undefined);
});

test('no-results recovery changes a query or result type only after the selected action', () => {
  const calls: unknown[] = [];
  const { SearchEmptyState } = loadSource('src/features/feed/components/SearchEmptyState.tsx', {
    'react-native': { View: 'View', Pressable: 'Pressable' }, '../../../shared/components/Typography': { Text: 'Text' }, '../utils/searchSuggestions': suggestions,
  });
  const tree = SearchEmptyState({ query: 'Philospohy', type: 'quotes', onSearch: (...args: unknown[]) => calls.push(args) });
  assert.equal(calls.length, 0);
  nodes(tree).find((node) => node.type === 'Pressable' && /Did you mean/.test(text(node))).props.onPress();
  nodes(tree).find((node) => node.type === 'Pressable' && text(node) === 'Search People').props.onPress();
  assert.equal(JSON.stringify(calls), JSON.stringify([['Philosophy', 'quotes'], ['Philospohy', 'users']]));
});

test('tag validation rejects invalid, duplicate and excessive tags without modifying the input', () => {
  assert.equal(tags.validateTag('#Wisdom', []).tag, 'Wisdom');
  for (const value of ['two words', 'bad!', '#', 'with_underscore', 'x'.repeat(25)]) assert.ok(tags.validateTag(value, []).error);
  assert.match(tags.validateTag('WISDOM', ['wisdom']).error, /already added/);
  assert.match(tags.validateTag('sixth', ['a', 'b', 'c', 'd', 'e']).error, /Maximum 5/);
});

test('TagInput retains rejected text and commits a valid tag once', () => {
  let draft = 'bad!', values = ['old'];
  const { TagInput } = loadSource('src/features/compose/components/TagInput.tsx', {
    'react-native': { View: 'View', Pressable: 'Pressable' }, 'lucide-react-native': { X: 'Icon' },
    '../../../shared/components/Typography': { Text: 'Text', TextInput: 'TextInput' },
    '../../../shared/hooks/useTheme': { useThemeColors: () => ({ colors: {} }) }, '../types/compose.types': composeTypes, '../lib/tagValidation': tags,
  });
  const render = () => TagInput({ tags: values, draft, onChange: (next: string[]) => { values = next; }, onDraftChange: (next: string) => { draft = next; } });
  const invalid = render(); assert.match(text(invalid), /letters and numbers/);
  nodes(invalid).find((node) => node.type === 'TextInput').props.onBlur();
  assert.equal(draft, 'bad!'); assert.equal(values.length, 1);
  nodes(render()).find((node) => node.type === 'TextInput').props.onChangeText('#NewTag ');
  assert.equal(draft, ''); assert.equal(values.join(','), 'old,NewTag');
});

test('avatar selection distinguishes cancellation, invalid files, denial and unrelated failures without requesting access', async () => {
  let result: unknown = { canceled: true, assets: null };
  let failure: unknown;
  let requests = 0;
  const { pickAvatar } = loadSource('src/features/profile/lib/pickAvatar.ts', { 'expo-image-picker': {
    launchImageLibraryAsync: async () => { if (failure) throw failure; return result; },
    requestMediaLibraryPermissionsAsync: () => requests++,
  } });
  assert.equal((await pickAvatar()).kind, 'cancelled');
  result = { canceled: false, assets: [{ uri: 'local', mimeType: 'image/gif' }] };
  assert.equal((await pickAvatar()).kind, 'invalid');
  result = { canceled: false, assets: [{ uri: 'local', mimeType: 'image/png', fileSize: 5 * 1024 * 1024 + 1 }] };
  assert.equal((await pickAvatar()).kind, 'invalid');
  result = { canceled: false, assets: [{ uri: 'local', mimeType: 'image/png' }] };
  assert.equal((await pickAvatar()).asset.uri, 'local');
  failure = { code: 'ERR_USER_REJECTED_PERMISSIONS' }; assert.equal((await pickAvatar()).kind, 'denied');
  failure = { code: 'ERR_PERMISSIONS_MODULE_NOT_FOUND' }; assert.equal((await pickAvatar()).kind, 'failed');
  assert.equal(requests, 0);
});

test('profile partial saves retain a photo-specific recovery error and only fully confirmed saves announce success', async () => {
  let options: any, stage = 'photo'; const notices: string[] = [];
  const { useUpdateProfile } = loadSource('src/features/profile/hooks/useUpdateProfile.ts', {
    '@tanstack/react-query': { useQueryClient: () => ({ setQueryData() {}, invalidateQueries() {} }), useMutation: (value: unknown) => { options = value; return value; } },
    '../../../core/api/client': { ApiRequestError },
    '../../../shared/stores/global-error-toast.store': { showGlobalNotice: (message: string) => notices.push(message) },
    '../../../core/api/v1/user.api': { userApiV1: {
      updateProfile: async () => {}, uploadAvatar: async () => { if (stage === 'photo') throw new ApiRequestError(400, 'Invalid photo'); },
      getProfile: async () => { if (stage === 'reload') throw new ApiRequestError(503, 'Unavailable'); return { _id: 'me', username: 'reader' }; },
    } }, '../hooks/profileKeys': {}, './profileKeys': { profileKeys: { user: () => [], current: () => [], followLists: [] } },
  });
  useUpdateProfile();
  const input = { username: 'reader', firstName: 'Reader', lastName: '', bio: '', avatar: { uri: 'local' } };
  await assert.rejects(options.mutationFn(input), (error: any) => { assert.equal(error.fieldErrors[0].field, 'avatar'); assert.match(error.fieldErrors[0].message, /text was saved/); return true; });
  assert.equal(notices.length, 0);
  stage = 'reload'; await assert.rejects(options.mutationFn(input), /changes were saved/);
  assert.equal(notices.length, 0);
  stage = 'success'; const saved = await options.mutationFn(input); options.onSuccess(saved);
  assert.equal(notices.length, 1); assert.match(notices[0], /Profile updated/);
});

test('create, edit and requote confirmation belongs to the successful mutation lifecycle', () => {
  for (const [file, hook] of [['useCreateQuote', 'useCreateQuote'], ['useUpdateQuote', 'useUpdateQuote'], ['useRequote', 'useRequote']]) {
    const notices: string[] = [];
    const exports = loadSource(`src/features/compose/hooks/${file}.ts`, {
      '@tanstack/react-query': { useQueryClient: () => ({ invalidateQueries() {} }), useMutation: (options: unknown) => options },
      '../../../shared/stores/global-error-toast.store': { showGlobalNotice: (message: string) => notices.push(message), showGlobalErrorToast() {} },
      '../../../core/api/v1/quote.api': { quoteApiV1: {} }, '../../profile/public': { adjustOwnQuoteCount() {} },
      '../../feed/public': { patchQuoteEverywhere() {} },
      '../../feed/public-data': {},
    });
    const mutation = exports[hook](); assert.equal(notices.length, 0);
    mutation.onSuccess({ text: 'Updated', tags: [] }, { quoteId: 'quote', commentary: 'My thoughts' });
    assert.equal(notices.length, 1);
  }
});

test('Post includes an unfinished valid tag even if blur commits in the same event sequence', () => {
  for (const blurFirst of [false, true]) {
    const h = hookHarness(); let submitted: any, callbacks: any, draft: any;
    const types = loadSource('src/features/compose/types/compose.types.ts', { '../../feed/public': categories });
    const { ComposeModalScreen } = loadSource('src/features/compose/screens/ComposeModalScreen.tsx', {
      react: h.react, 'react-native': { View: 'View', Pressable: 'Pressable', ScrollView: 'ScrollView', KeyboardAvoidingView: 'KeyboardAvoidingView', Platform: { OS: 'web' } },
      'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) },
      '../../../shared/components/Typography': { Text: 'Text', TextInput: 'TextInput' },
      '../../../shared/components/RequestState': { OfflineNotice: 'OfflineNotice', PendingWriteNotice: 'PendingWriteNotice', RequestState: 'RequestState' },
      '../../../shared/hooks/useTheme': { useThemeColors: () => ({ colors: {} }) }, '../../../shared/tokens/typography': { fonts: {} },
      '../../../shared/lib/formFeedback': feedback, '../lib/tagValidation': tags, '../types/compose.types': types,
      '../../../shared/hooks/useDiscardChanges': { useDiscardChanges: () => ({ dialog: null, finish() {}, cancel() {} }) },
      '../../../shared/hooks/useSessionTextDraft': { useSessionTextDraft: () => ({ clear() {} }) },
      '../hooks/useCreateDraft': { useCreateDraft: (_: unknown, _enabled: boolean, value: unknown) => { draft = value; return { clear() {}, save() {} }; } },
      '../hooks/useCreateQuote': { useCreateQuote: () => ({ isPending: false, mutate: (value: unknown, options: unknown) => { submitted = value; callbacks = options; } }) },
      '../hooks/useUpdateQuote': { useUpdateQuote: () => ({ isPending: false }) },
      '../../profile/public': { useCurrentIdentity: () => ({ identity: { userId: 'me', username: 'reader' } }), UserAvatar: 'Avatar' },
      '../../feed': { useQuote: () => ({}) }, '../components/ComposeSkeleton': { ComposeSkeleton: 'Skeleton' },
      '../components/CategoryChips': { CategoryChips: 'CategoryChips' }, '../components/TagInput': { TagInput: 'TagInput' }, '../components/TextBudgetCounter': { TextBudgetCounter: 'Counter' },
    }, { setTimeout: () => 1, clearTimeout() {} });
    const render = () => h.render(() => ComposeModalScreen({ onDone() {} }));
    nodes(render()).find((node) => node.type === 'TextInput' && node.props.accessibilityLabel === 'Quote text').props.onChangeText('Full quote\n智慧 🌱');
    nodes(render()).find((node) => node.type === 'TagInput').props.onDraftChange('Wisdom');
    const ready = render(); assert.equal(draft.tagDraft, 'Wisdom');
    if (blurFirst) {
      const input = nodes(ready).find((node) => node.type === 'TagInput'); input.props.onChange(['Wisdom']); input.props.onDraftChange('');
    }
    nodes(ready).find((node) => node.props.accessibilityLabel === 'Post quote').props.onPress();
    assert.equal(submitted.tags.join(','), 'Wisdom'); assert.equal(submitted.text, 'Full quote\n智慧 🌱');
    callbacks.onError({ message: 'Invalid', fieldErrors: [{ field: 'author', message: 'Use the attributed speaker.' }] });
    const failed = render(); assert.match(text(failed), /Use the attributed speaker/);
    assert.equal(nodes(failed).find((node) => node.props.accessibilityLabel === 'Quote text').props.value, 'Full quote\n智慧 🌱');
    h.unmount();
  }
});

test('avatar recovery offers native Settings, preserves edited text, and permits keeping the existing avatar', async () => {
  for (const os of ['android', 'web']) {
    const h = hookHarness();
    const { EditProfileScreen } = loadSource('src/features/profile/screens/EditProfileScreen.tsx', {
      react: h.react, 'react-native': { View: 'View', Pressable: 'Pressable', ScrollView: 'ScrollView', KeyboardAvoidingView: 'KeyboardAvoidingView', Platform: { OS: os }, Linking: { openSettings: async () => { throw new Error('Unavailable'); } } },
      'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) },
      '../../../shared/components/Typography': { Text: 'Text' }, '../../../shared/components/RequestState': { OfflineNotice: 'OfflineNotice', PendingWriteNotice: 'PendingWriteNotice', RequestState: 'RequestState' },
      '../../../shared/hooks/useTheme': { useTheme: () => ({ colors: {} }) }, '../../../shared/lib/formFeedback': feedback,
      '../../../shared/hooks/useDiscardChanges': { useDiscardChanges: () => ({ dialog: null }) }, '../../../shared/hooks/useSessionTextDraft': { useSessionTextDraft: () => ({ clear() {} }) },
      '../../auth': { Field: 'Field' }, '../../../shared/components/MonogramAvatar': { MonogramAvatar: 'Avatar' },
      '../components/ProfileSkeleton': { EditProfileSkeleton: 'Skeleton' }, '../types/profile.types': { NAME_MAX_LENGTH: 50, BIO_MAX_LENGTH: 200 },
      '../hooks/useUserProfile': { useCurrentUserProfile: () => ({ profile: { _id: 'me', username: 'reader', firstName: 'Reader', lastName: '', bio: '', avatarUrl: 'existing-avatar' } }) },
      '../hooks/useUpdateProfile': { useUpdateProfile: () => ({ isPending: false }) },
      '../lib/pickAvatar': { pickAvatar: async () => ({ kind: 'denied', message: 'Photo access denied. Your avatar is optional.' }) },
    });
    const render = () => h.render(() => EditProfileScreen({ onDone() {} }));
    render(); const loaded = render();
    nodes(loaded).find((node) => node.type === 'Field' && node.props.label === 'First name').props.onChangeText('Unsaved name');
    nodes(render()).find((node) => node.props.accessibilityLabel === 'Change profile photo').props.onPress();
    await new Promise((done) => setTimeout(done, 0));
    const denied = render();
    const settings = nodes(denied).find((node) => node.type === 'Pressable' && text(node) === 'Open Settings');
    assert.equal(Boolean(settings), os !== 'web');
    if (settings) { settings.props.onPress(); await new Promise((done) => setTimeout(done, 0)); assert.match(text(render()), /Open device Settings manually/); }
    nodes(render()).find((node) => node.type === 'Pressable' && text(node) === 'Keep current avatar').props.onPress();
    const kept = render(); assert.doesNotMatch(text(kept), /Photo access denied/);
    assert.equal(nodes(kept).find((node) => node.type === 'Field' && node.props.label === 'First name').props.value, 'Unsaved name');
    assert.equal(nodes(kept).find((node) => node.type === 'Avatar').props.avatarUrl, 'existing-avatar'); h.unmount();
  }
});

test('old edit checkpoints receive only the new optional tag default; malformed saved tags still fail', () => {
  let raw = JSON.stringify({ savedAt: 1000, fields: { text: 'Keep me' } });
  const recovery = loadSource('src/shared/lib/sessionRecovery.ts', { './storage': { feedStorage: { getString: () => raw } } });
  const restored = recovery.readTextDraft('key', ['text', 'tagDraft'], 1000, { tagDraft: '' });
  assert.equal(restored.text, 'Keep me'); assert.equal(restored.tagDraft, '');
  assert.equal(recovery.readTextDraft('key', ['text', 'required'], 1000), null);
  raw = JSON.stringify({ savedAt: 1000, fields: { text: 'Keep me', tagDraft: 123 } });
  assert.equal(recovery.readTextDraft('key', ['text', 'tagDraft'], 1000, { tagDraft: '' }), null);
});

test('signup keeps web error focus after pending inputs re-enable and preserves native drag behavior', async () => {
  for (const os of ['web', 'android']) {
    const h = hookHarness(); let reject: (error: unknown) => void = () => {}; const focused: string[] = [];
    class ApiError extends Error { status = 409; fieldErrors = [{ field: 'email', message: 'Use another email.' }]; }
    const { default: AuthScreen } = loadSource('src/features/auth/components/AuthScreen.tsx', {
      react: h.react, 'react-native': { View: 'View', Pressable: 'Pressable', ScrollView: 'ScrollView', KeyboardAvoidingView: 'KeyboardAvoidingView', ActivityIndicator: 'Spinner', Platform: { OS: os }, Keyboard: { dismiss() {} }, useWindowDimensions: () => ({ width: 320 }) },
      'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }, 'expo-router': { useRouter: () => ({}) },
      '../../../shared/components/Typography': { Text: 'Text' }, '../../../shared/components/RequestState': { OfflineNotice: 'OfflineNotice', PendingWriteNotice: 'PendingWriteNotice' },
      '../../../shared/tokens/typography': { fonts: {} }, '../../../shared/hooks/useTheme': { useThemeColors: () => ({ colors: {} }) },
      '../../../shared/stores/global-error-toast.store': { showGlobalNotice() {} },
      '../api/authApi': { ApiError, signup: () => new Promise((_, fail) => { reject = fail; }) }, '../auth/AuthProvider': { useAuth: () => ({}) },
      '../config': { APP_NAME: 'Qotes' }, '../lib/returnTo': {}, '../lib/validation': validation, '../lib/serverFeedback': auth,
      './auth/Field': { Field: 'Field' }, './auth/NoticeCard': { NoticeCard: 'NoticeCard' }, './auth/ProfilePreview': { ProfilePreview: 'Preview' }, './auth/SegmentedControl': { SegmentedControl: 'Segments' },
    }, { setTimeout: () => 1, clearTimeout() {} });
    const render = () => h.render(() => AuthScreen({ initialMode: 'signup' }));
    assert.equal(nodes(render()).find((node) => node.type === 'ScrollView').props.keyboardDismissMode, os === 'web' ? 'none' : 'on-drag');
    for (const [label, value] of [['First name', 'Reader'], ['Last name', 'Review'], ['Username', 'phase4reader'], ['Email', 'phase4@example.test'], ['Password', 'ReviewReader42!']]) {
      nodes(render()).find((node) => node.type === 'Field' && node.props.label === label).props.onChangeText(value);
    }
    const ready = render();
    nodes(ready).find((node) => node.type === 'Field' && node.props.label === 'Email').props.ref({ focus: () => focused.push('email') });
    const request = nodes(ready).find((node) => node.props.accessibilityLabel === 'Create account').props.onPress();
    assert.equal(nodes(render()).find((node) => node.type === 'Field' && node.props.label === 'Email').props.editable, false);
    assert.equal(focused.length, 0);
    reject(new ApiError('Email conflict')); await request;
    const failed = render();
    const email = nodes(failed).find((node) => node.type === 'Field' && node.props.label === 'Email');
    assert.equal(email.props.editable, true); assert.equal(email.props.error, 'Use another email.');
    assert.equal(focused.join(','), 'email'); h.unmount();
  }
});
