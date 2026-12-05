import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Plugin } from '../src/application/PluginContext.js';
import { PluginRegistry } from '../src/application/PluginRegistry.js';
import { PluginLoader } from '../src/host/PluginLoader.js';
import { SvgDocument } from '../src/model/SvgDocument.js';

const command = (name: string, text = name) => ({ name, syntax: name, execute: () => text });
const moduleCommand = (name: string) => `ctx.registerCommand({ name: "${name}", syntax: "${name}", execute() { return "${name}"; } });`;

test('config loader isolates all documented failures and preserves options, load order, and successful peers', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'svg-config-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const registry = new PluginRegistry(() => new SvgDocument());
  registry.reserveCommands([command('help')]);
  const reports: string[] = [];
  const loader = new PluginLoader(registry, message => reports.push(message));
  const writePlugin = (path: string, name: string, declared: string[], script: string) => {
    const folder = join(dir, path);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'package.json'), JSON.stringify({
      name, type: 'module', main: './index.js', contributes: { commands: declared },
    }));
    writeFileSync(join(folder, 'index.js'), script);
  };

  writePlugin('ok', 'ok', ['first'], `export default { activate(ctx) { ${moduleCommand('first')} } };`);
  writePlugin('no-default', 'no-default', [], 'export const named = {};');
  writePlugin('mismatch', 'mismatch', ['declared'], `export default { activate(ctx) { ${moduleCommand('mismatch-leak')} } };`);
  writePlugin('throwing', 'throwing', [], `export default { activate(ctx) { ${moduleCommand('throw-leak')} throw new Error("boom"); } };`);
  writePlugin('duplicate', 'duplicate', ['duplicate-leak'], `export default { activate(ctx) { ${moduleCommand('duplicate-leak')} try { ${moduleCommand('help')} } catch {} } };`);
  writePlugin('dep-failure', 'dep-failure', [], 'import "./absent.js"; export default {};');
  writePlugin('evaluation', 'evaluation', [], 'throw new Error("evaluation failed");');
  writePlugin('node_modules/named-package', 'named-package', ['last'], `export default {
    async activate(ctx, options) {
      await Promise.resolve();
      ctx.registerCommand({ name: "last", syntax: "last", execute() { return options.value; } });
    }
  };`);
  const config = join(dir, 'plugins.json');
  const plugins = [
    { module: './ok' }, { module: './disabled-not-present', enabled: false }, { module: './missing' },
    { module: './no-default' }, { module: './mismatch' }, { module: './throwing' },
    { module: './duplicate' }, { module: './dep-failure' }, { module: './evaluation' },
    { module: 'named-package', options: { value: 'passed through unchanged' } },
  ];
  writeFileSync(config, JSON.stringify({ plugins }));
  await loader.config(config);

  assert.deepEqual(registry.commands.map(entry => entry.name), ['first', 'last']);
  assert.equal(registry.commands.at(-1)?.execute([]), 'passed through unchanged');
  assert.equal(reports.length, 7);
  assert.deepEqual(reports.slice(0, 2), [
    'error: plugin not found: ./missing',
    'error: plugin has no default export: ./no-default',
  ]);
  assert.match(reports[2]!, /^error: plugin manifest mismatch: mismatch \(declared: .*declared.* registered: .*mismatch-leak/u);
  assert.equal(reports[3], 'error: plugin failed to activate: throwing (boom)');
  assert.equal(reports[4], 'error: duplicate registration: commands/help');
  assert.match(reports[5]!, /^error: plugin failed to activate: dep-failure \(.*absent\.js/u);
  assert.equal(reports[6], 'error: plugin failed to activate: evaluation (evaluation failed)');

  for (const invalid of ['{', '[]', '{"plugins":false}', '{"plugins":[{"module":""}]}', '{"plugins":[{"module":"./ok","enabled":0}]}']) {
    writeFileSync(config, invalid);
    await loader.config(config);
    assert.equal(reports.at(-1), 'error: invalid plugin config');
    assert.deepEqual(registry.commands.map(entry => entry.name), ['first', 'last']);
  }
});

test('installed packages resolve import-only, dual, and require-only exports from the config directory', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'svg-exports-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const registry = new PluginRegistry(() => new SvgDocument());
  const reports: string[] = [];
  const packages = [
    { name: 'modern', exports: { import: './entry.mjs' } },
    { name: 'dual', exports: { require: './unused.cjs', import: './entry.mjs' } },
    { name: 'legacy', exports: { require: './entry.cjs' } },
  ];
  for (const pkg of packages) {
    const folder = join(dir, 'node_modules', pkg.name);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ ...pkg, contributes: { commands: [pkg.name] } }));
    const body = `{ activate(ctx) { ${moduleCommand(pkg.name)} } }`;
    writeFileSync(join(folder, 'entry.mjs'), `export default ${body};`);
    writeFileSync(join(folder, 'entry.cjs'), `module.exports = ${body};`);
  }
  const config = join(dir, 'plugins.json');
  writeFileSync(config, JSON.stringify({ plugins: packages.map(pkg => ({ module: pkg.name })) }));
  await new PluginLoader(registry, message => reports.push(message)).config(config);
  assert.deepEqual(reports, []);
  assert.deepEqual(registry.commands.map(cmd => cmd.execute([])), ['modern', 'dual', 'legacy']);
});

test('code assembly shares commit/rollback, rejects category mismatch and does not reuse names from failed activation', async () => {
  const registry = new PluginRegistry(() => new SvgDocument());
  const reports: string[] = [];
  const loader = new PluginLoader(registry, message => reports.push(message));
  const mismatched: Plugin = {
    manifest: { name: 'wrong-category', contributes: { decorators: ['same'] } },
    activate(ctx) { ctx.registerCommand(command('same')); },
  };
  await loader.code(mismatched);
  assert.equal(registry.commands.length, 0);
  await loader.code({
    manifest: { name: 'good', contributes: { commands: ['same'] } },
    activate(ctx, options) { ctx.registerCommand(command('same', String(options))); },
  }, 17);
  assert.match(reports[0]!, /^error: plugin manifest mismatch: wrong-category/u);
  assert.equal(registry.commands[0]?.execute([]), '17');

  await loader.code({
    manifest: { name: 'late', contributes: { commands: ['bad'] } },
    activate(ctx) {
      ctx.registerCommand(command('bad'));
      throw new Error('late failure');
    },
  });
  assert.equal(reports[1], 'error: plugin failed to activate: late (late failure)');
  assert.deepEqual(registry.commands.map(entry => entry.name), ['same']);
});
