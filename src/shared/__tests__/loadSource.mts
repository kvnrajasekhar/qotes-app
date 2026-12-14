import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

/** Execute production source with only the native/runtime boundary replaced. */
export function loadSource(relative: string, mocks: Record<string, unknown>, globals: Record<string, unknown> = {}): any {
  const url = new URL('../../../' + relative, import.meta.url);
  const require = createRequire(url);
  const exports = {};
  const js = ts.transpileModule(readFileSync(fileURLToPath(url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  runInNewContext(js, { exports, console, setTimeout, clearTimeout, ...globals,
    require: (name: string) => name in mocks ? mocks[name] : require(name) });
  return exports;
}
