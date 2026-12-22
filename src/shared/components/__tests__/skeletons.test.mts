import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../../../../', import.meta.url));
function harness({ width = 390, reduced = true, surface = '#F5F5F5' } = {}) {
  const effects: Array<(() => void) | undefined> = [];
  const animations = { starts: 0, stops: 0, values: [] as number[] };
  function View(props: Record<string, any>) {
    return React.createElement(
      'div',
      {
        className: props.className,
        style: Array.isArray(props.style) ? Object.assign({}, ...props.style) : props.style,
        role: props.accessibilityRole,
        'aria-label': props.accessibilityLabel,
        'aria-busy': props.accessibilityState?.busy,
        'aria-hidden': props.importantForAccessibility === 'no-hide-descendants' || undefined,
      },
      props.children,
    );
  }
  const native = {
    View,
    ScrollView: View,
    Text: View,
    Pressable: View,
    RefreshControl: () => null,
    Platform: { OS: 'web' },
    useWindowDimensions: () => ({ width }),
    Easing: { quad: () => {}, inOut: (value: unknown) => value },
    Animated: {
      View,
      Value: class {
        setValue(value: number) {
          animations.values.push(value);
        }
      },
      timing: () => ({}),
      sequence: () => ({}),
      loop: () => ({
        start() {
          animations.starts++;
        },
        stop() {
          animations.stops++;
        },
      }),
    },
    FlatList: (props: any) =>
      React.createElement(
        'div',
        null,
        props.ListHeaderComponent,
        props.data.length
          ? props.data.map((item: unknown, index: number) =>
              React.createElement(React.Fragment, { key: index }, props.renderItem({ item, index })),
            )
          : props.ListEmptyComponent,
        props.ListFooterComponent,
      ),
  };
  const cache = new Map<string, any>();
  function load(relative: string): any {
    const requested = resolve(root, relative);
    const path = existsSync(requested) ? requested : requested.replace(/\.tsx$/, '.ts');
    if (cache.has(path)) return cache.get(path);
    const exports = {};
    cache.set(path, exports);
    const source = readFileSync(path, 'utf8');
    const output = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2020,
      },
    }).outputText;
    runInNewContext(output, {
      exports,
      require(name: string) {
        if (name === 'react')
          return {
            ...React,
            useRef: (value: unknown) => ({ current: value }),
            useEffect: (effect: () => (() => void) | undefined) => effects.push(effect()),
            useState: () => [false, () => {}],
            useCallback: (fn: unknown) => fn,
          };
        if (name === 'react-native') return native;
        if (name.endsWith('/RequestState')) return { RequestState: ({ children, hasContent }: any) => hasContent ? null : children };
        if (name === 'expo-status-bar') return { StatusBar: () => null };
        if (name.endsWith('/useTheme')) return { useThemeColors: () => ({ colors: { surface } }) };
        if (name.endsWith('/ReducedMotion')) return { useReducedMotion: () => reduced };
        if (name.startsWith('.')) return load(resolve(dirname(path), name + '.tsx'));
        return require(name);
      },
    });
    return exports;
  }
  return { load, animations, cleanup: () => effects.forEach((cleanup) => cleanup?.()) };
}
const render = (Component: React.ElementType, props: Record<string, unknown> = {}) =>
  renderToStaticMarkup(React.createElement(Component, props));

test('quote and user skeletons match responsive row counts and expose one busy region', () => {
  for (const [width, count] of [
    [390, 4],
    [900, 3],
  ]) {
    const { load } = harness({ width });
    const { ListSkeleton } = load('src/shared/components/ListSkeleton.tsx');
    const html = render(ListSkeleton);
    assert.equal((html.match(/class="[^"]*border-b/g) ?? []).length, count);
    assert.match(html, /role="progressbar"/);
    assert.match(html, /aria-busy="true"/);
    assert.match(html, /aria-hidden="true"/);
  }
  const { load } = harness();
  assert.equal(
    (
      render(load('src/shared/components/ListSkeleton.tsx').ListSkeleton, {
        variant: 'user',
        count: 8,
      }).match(/class="[^"]*border-b/g) ?? []
    ).length,
    8,
  );
});

test('profile, form, quote detail and Activity skeletons expose their own layouts', () => {
  const { load } = harness();
  const profile = load('src/features/profile/components/ProfileSkeleton.tsx');
  const profileHtml = render(profile.ProfileSkeleton, {
    top: React.createElement('header', null, 'Profile navigation'),
  });
  assert.match(profileHtml, /Profile navigation/);
  assert.match(profileHtml, /Loading profile/);
  const form = render(profile.EditProfileSkeleton);
  assert.match(form, /Loading profile form/);
  assert.doesNotMatch(form, /Loading quotes/);
  assert.match(
    render(load('src/features/feed/components/QuoteDetailSkeleton.tsx').QuoteDetailSkeleton, {
      top: 'Back to feed',
    }),
    /Loading reaction breakdown/,
  );
  assert.match(
    render(load('src/features/notifications/components/ActivitySkeleton.tsx').ActivitySkeleton),
    /Loading activity/,
  );
});

test('skeleton pulse stops on cleanup, respects reduced motion, and uses the current theme surface', () => {
  const reduced = harness({ reduced: true, surface: '#121212' });
  const html = render(reduced.load('src/shared/components/Skeleton.tsx').SkeletonRegion, {
    children: 'decorative',
  });
  assert.match(html, /Loading content/);
  assert.equal(reduced.animations.starts, 0);
  const block = render(reduced.load('src/shared/components/Skeleton.tsx').SkeletonBlock);
  assert.match(block, /background-color:(#121212|rgb\(18, 18, 18\))/);
  const animated = harness({ reduced: false });
  render(animated.load('src/shared/components/Skeleton.tsx').SkeletonRegion, { children: 'decorative' });
  assert.equal(animated.animations.starts, 1);
  animated.cleanup();
  assert.equal(animated.animations.stops, 1);
  assert.equal(animated.animations.values.at(-1), 1);
});

test('paginated lists preserve the header and cached rows and allow screen-specific initial loading', () => {
  const { load } = harness();
  const { LazyFlatList } = load('src/shared/components/LazyFlatList.tsx');
  const props = {
    data: [],
    renderItem: () => React.createElement('span', null, 'Cached row'),
    keyExtractor: () => 'row',
    isLoading: true,
    hasNextPage: false,
    isFetchingNextPage: false,
    fetchNextPage: () => {},
    empty: 'Empty',
    header: React.createElement('header', null, 'Navigation'),
    loadingFallback: React.createElement('div', null, 'Custom profile loading'),
  };
  const initial = render(LazyFlatList, props);
  assert.match(initial, /Navigation/);
  assert.match(initial, /Custom profile loading/);
  const cached = render(LazyFlatList, { ...props, data: [{}] });
  assert.match(cached, /Cached row/);
  assert.doesNotMatch(cached, /Custom profile loading/);
  const next = render(LazyFlatList, {
    ...props,
    isLoading: false,
    data: [{}],
    isFetchingNextPage: true,
    skeletonVariant: 'user',
  });
  assert.match(next, /Cached row/);
  assert.equal((next.match(/class="[^"]*border-b/g) ?? []).length, 1);
});
