import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import ts from 'typescript';
import { loadSource } from './loadSource.mts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

test('app runtime imports have no require cycles (type-only imports are erased)', () => {
  const config = ts.readConfigFile(join(root, 'tsconfig.json'), ts.sys.readFile);
  const { options } = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
  const graph = new Map<string, Set<string>>();
  function load(file: string) {
    file = resolve(file);
    if (graph.has(file) || !/\.[jt]sx?$/.test(file) || file.endsWith('.d.ts')) return;
    const imports = new Set<string>();
    graph.set(file, imports);
    const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: { ...options, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    });
    const source = ts.createSourceFile(file + '.js', outputText, ts.ScriptTarget.Latest, true);
    function walk(node: ts.Node) {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'require'
        && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) {
        const name = node.arguments[0].text;
        if (name.startsWith('.') || name.startsWith('@/')) {
          const target = ts.resolveModuleName(name, file, options, ts.sys).resolvedModule?.resolvedFileName;
          if (target && !target.includes('node_modules') && !target.endsWith('.d.ts')) {
            imports.add(resolve(target));
            load(target);
          }
        }
      }
      ts.forEachChild(node, walk);
    }
    walk(source);
  }
  function scan(dir: string) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = join(dir, entry.name);
      if (entry.isDirectory()) { if (entry.name !== '__tests__') scan(file); }
      else load(file);
    }
  }
  scan(join(root, 'src'));
  scan(join(root, 'app'));
  const visited = new Set<string>();
  const active: string[] = [];
  function check(file: string) {
    const index = active.indexOf(file);
    assert.equal(index, -1, 'Require cycle: ' + [...active.slice(index), file].map(f => relative(root, f)).join(' → '));
    if (visited.has(file)) return;
    active.push(file);
    for (const dependency of graph.get(file) ?? []) check(dependency);
    active.pop();
    visited.add(file);
  }
  for (const file of graph.keys()) check(file);
  assert.ok(graph.size > 0);
});

test('Expo Linking resolves qotes without an ambiguous scheme warning on Android and iOS', () => {
  const { expo } = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8'));
  assert.equal(expo.scheme, 'qotes');
  for (const platform of ['android', 'ios']) {
    const warnings: string[] = [];
    const { resolveScheme } = loadSource('node_modules/expo-linking/src/Schemes.ts', {
      'expo-constants': { __esModule: true, default: { expoConfig: expo, executionEnvironment: 'standalone' },
        ExecutionEnvironment: { Standalone: 'standalone', Bare: 'bare', StoreClient: 'storeClient' } },
      'expo-modules-core': { Platform: { select: (values: Record<string, unknown>) => values[platform] } },
    }, { __DEV__: true, console: { warn: (message: string) => warnings.push(message) } });
    assert.equal(resolveScheme({}), 'qotes');
    assert.deepEqual(warnings, []);
  }
});
