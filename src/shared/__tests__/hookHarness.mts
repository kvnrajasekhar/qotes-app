import React from 'react';

/** Minimal React boundary for exercising production hooks and their effect cleanups. */
export function hookHarness() {
  const values: any[] = [];
  const effects: Array<() => void> = [];
  const cleanups: Array<(() => void) | void> = [];
  let cursor = 0;
  const effect = (fn: () => (() => void) | void, deps: unknown[] = []) => {
    const index = cursor++;
    if (!values[index] || deps.some((value, i) => !Object.is(value, values[index][i]))) {
      values[index] = deps;
      effects.push(() => { cleanups[index]?.(); cleanups[index] = fn(); });
    }
  };
  return {
    react: { ...React,
      useState: (initial: unknown) => {
        const index = cursor++;
        if (!(index in values)) values[index] = typeof initial === 'function' ? initial() : initial;
        return [values[index], (next: any) => { values[index] = typeof next === 'function' ? next(values[index]) : next; }];
      },
      useRef: (initial: unknown) => { const index = cursor++; return values[index] ??= { current: initial }; },
      useEffect: effect, useLayoutEffect: effect,
      useCallback: (fn: unknown, deps: unknown[]) => { effect(() => {}, deps); return fn; },
      useMemo: (fn: () => unknown, _deps: unknown[]) => fn(),
    },
    render<T>(fn: () => T): T { cursor = 0; const result = fn(); effects.splice(0).forEach((run) => run()); return result; },
    unmount() { cleanups.forEach((cleanup) => cleanup?.()); },
  };
}
