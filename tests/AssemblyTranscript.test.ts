import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const main = resolve('dist/src/main.js');
const config = resolve('plugins.config.json');
const transcript = (name: string) => readFileSync(join('doc/transcript', name));
const run = (cwd: string, input: Buffer | string, args: string[] = []) => {
  const result = spawnSync(process.execPath, [main, ...args], { cwd, input, timeout: 15_000 });
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stderr.toString());
  return { out: result.stdout, error: result.stderr };
};

test('A and B yield identical transcripts and saved SVG bytes on complete lab inputs', t => {
  const work = mkdtempSync(join(tmpdir(), 'svg-transcripts-'));
  t.after(() => rmSync(work, { recursive: true, force: true }));
  copyFileSync('doc/transcript/other.svg', join(work, 'other.svg'));
  mkdirSync(join(work, 'docs'));
  mkdirSync(join(work, 'plugins'));
  writeFileSync(join(work, '.fixture'), '');
  writeFileSync(join(work, 'sample.svg'), '<svg/>');

  for (const [name, saved] of [['cli-1', 'demo.svg'], ['box', 'flowchart-box.svg'], ['commands', 'sample.svg']] as const) {
    const input = transcript(name + '.txt');
    const fromCode = run(work, input);
    assert.equal(fromCode.error.length, 0);
    const svg = readFileSync(join(work, saved));
    const fromConfig = run(work, input, ['--config', config]);
    assert.deepEqual(fromConfig, fromCode, name);
    assert.deepEqual(readFileSync(join(work, saved)), svg, saved);
    if (name !== 'cli-1') {
      assert.deepEqual(fromCode.out, transcript(name + '.expected.txt'));
      assert.deepEqual(svg, transcript(name + '.expected.svg'));
    }
    rmSync(join(work, saved));
    if (name === 'commands') {
      assert.match(fromCode.out.toString(), /g#b \(box\) \*/u);
      assert.match(fromCode.out.toString(), /rect: 1  text: 1  \(total 2, containers 2\)/u);
    }
  }
});

test('Phase 1 base and help match final, and each optional command can be disabled', t => {
  const work = mkdtempSync(join(tmpdir(), 'svg-base-'));
  t.after(() => rmSync(work, { recursive: true, force: true }));
  copyFileSync('doc/transcript/other.svg', join(work, 'other.svg'));
  assert.deepEqual(run(work, transcript('cli-1.txt'), ['--builtin-only']).out, transcript('cli-1.expected.txt'));
  assert.deepEqual(run(work, 'help\n', ['--builtin-only']).out, transcript('help.expected.txt'));
  assert.match(run(work, 'stats\ndir\n', ['--builtin-only']).out.toString(), /error: unknown command: stats\nerror: unknown command: dir/u);

  const custom = join(work, 'config.json');
  const installed = (plugin: string) => resolve('dist/plugins', plugin);
  for (const [yes, no] of [['dir', 'stats'], ['stats', 'dir']] as const) {
    writeFileSync(custom, JSON.stringify({ plugins: [
      { module: installed(yes) }, { module: installed(no), enabled: false },
    ] }));
    const output = run(work, `help\ninit\n${yes}\n${no}\n`, ['--config', custom]).out.toString();
    assert.match(output, new RegExp('^  ' + yes + '$', 'mu'));
    assert.doesNotMatch(output, new RegExp('^  ' + no + '$', 'mu'));
    assert.ok(output.includes('error: unknown command: ' + no));
  }

  writeFileSync(custom, 'invalid json');
  const invalid = run(work, 'help\n', ['--config', custom]);
  assert.equal(invalid.error.toString(), 'error: invalid plugin config\n');
  assert.deepEqual(invalid.out, transcript('help.expected.txt'));
});
