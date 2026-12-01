import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { DirCommand } from '../plugins/dir/DirCommand.js';
import { NodeDirectoryAccess } from '../plugins/dir/NodeDirectoryAccess.js';
import { StatsCommand } from '../plugins/stats/StatsCommand.js';
import { EditorSession } from '../src/application/EditorSession.js';
import { SetCommand } from '../src/commands/SetCommand.js';
import { SvgDocument } from '../src/model/SvgDocument.js';
import { standardCreate, standardStorage } from './StandardAssembly.js';

test('dir uses a test double, filters dot entries, sorts consistently and reports failure', () => {
  const mixed = [
    { name: 'page.svg', directory: false }, { name: 'z-dir', directory: true },
    { name: '.', directory: true }, { name: '..', directory: true },
    { name: '.config', directory: false }, { name: 'first', directory: true },
  ];
  let listing = mixed;
  const command = new DirCommand({
    list(path) { assert.equal(path, '/work'); return listing; },
  }, () => '/work');
  const expected = '[DIR]  first\n[DIR]  z-dir\n[FILE]  .config\n[FILE]  page.svg';
  assert.equal(command.execute([]), expected);
  listing = [...mixed].reverse();
  assert.equal(command.execute([]), expected);
  listing = [];
  assert.equal(command.execute([]), '(empty directory)');
  assert.throws(() => command.execute(['ignored']), /usage: dir/u);
  const unavailable = new DirCommand({ list() { throw new Error('unavailable'); } }, () => '/work');
  assert.throws(() => unavailable.execute([]), /cannot read directory: \/work/u);
});

test('real dir adapter lists process-style cwd regardless of document and preserves both history stacks', t => {
  const directory = mkdtempSync(join(tmpdir(), 'svg-dir-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  mkdirSync(join(directory, 'A'));
  mkdirSync(join(directory, 'B'));
  writeFileSync(join(directory, '.hidden'), '');
  if (process.platform !== 'win32') { symlinkSync('B', join(directory, 'linked')); }
  const dir = new DirCommand(new NodeDirectoryAccess(), () => directory);
  const bad = new DirCommand(new NodeDirectoryAccess(), () => join(directory, 'missing'));
  assert.equal(dir.execute([]), '[DIR]  A\n[DIR]  B\n[FILE]  .hidden' + (process.platform === 'win32' ? '' : '\n[FILE]  linked'));
  const session = new EditorSession(standardStorage());
  session.initialize(new SvgDocument());
  standardCreate(session).execute(['rect', 'r', '0', '0', '20', '30']);
  session.save(join(directory, 'A', 'saved.svg'));
  new SetCommand(session).execute(['r', 'fill', 'purple']);
  new SetCommand(session).execute(['r', 'stroke', 'black']);
  session.undo();
  const before = session.document.clone();
  assert.match(dir.execute([]), /^\[DIR\]  A/mu);
  assert.throws(() => bad.execute([]), /cannot read directory/u);
  assert.ok(session.document.equals(before));
  assert.equal(session.hasUnsavedChanges, true);
  session.undo();
  assert.equal(session.hasUnsavedChanges, false);
  session.redo();
  session.redo();
  assert.equal(session.document.shape('r').styles.get('stroke'), 'black');
});

test('stats handles empty documents, container-only groups and DFS first appearance', () => {
  const session = new EditorSession();
  const stats = new StatsCommand(() => session.document.clone());
  assert.throws(() => stats.execute([]), /no document/u);
  session.initialize(new SvgDocument());
  assert.equal(stats.execute([]), '(total 0, containers 0)');
  const create = standardCreate(session);
  create.execute(['g', 'g1']);
  create.execute(['g', 'empty', 'in', 'g1']);
  create.execute(['text', 't', '0', '0', 'text', 'in', 'g1']);
  create.execute(['rect', 'r', '0', '0', '5', '5']);
  create.execute(['text', 't2', '0', '0', 'text']);
  assert.equal(stats.execute([]), 'text: 2  rect: 1  (total 3, containers 2)');
  assert.match(session.undo(), /t2/u);
  assert.equal(stats.execute([]), 'text: 1  rect: 1  (total 2, containers 2)');
  assert.throws(() => stats.execute(['ignored']), /usage: stats/u);
});
