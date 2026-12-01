import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { BoxAttributes } from '../plugins/box/BoxAttributes.js';
import { BoxProvider } from '../plugins/box/BoxProvider.js';
import { BoxShape } from '../plugins/box/BoxShape.js';
import { BoxTypeLabel } from '../plugins/box/BoxTypeLabel.js';
import plugin from '../plugins/box/index.js';
import { EditorSession } from '../src/application/EditorSession.js';
import { PluginRegistry } from '../src/application/PluginRegistry.js';
import { AddToCommand } from '../src/commands/AddToCommand.js';
import { CreateCommand } from '../src/commands/CreateCommand.js';
import { DeleteCommand } from '../src/commands/DeleteCommand.js';
import { MoveCommand } from '../src/commands/MoveCommand.js';
import { SetCommand } from '../src/commands/SetCommand.js';
import { UngroupCommand } from '../src/commands/UngroupCommand.js';
import { FileDocumentStorage } from '../src/io/FileDocumentStorage.js';
import { SvgReader } from '../src/io/SvgReader.js';
import type { AttributeHandler } from '../src/model/AttributeHandler.js';
import { ShapeFactory } from '../src/model/ShapeFactory.js';
import { SvgDocument } from '../src/model/SvgDocument.js';
import { standardFactory, standardReader } from './StandardAssembly.js';

test('box provides and registers three extensions independently of other plugin packages', async () => {
  const registry = new PluginRegistry(() => new SvgDocument());
  await registry.activate(plugin, plugin.manifest);
  const shape = new ShapeFactory(registry.shapes).create('box', 'n', ['120', '100', '160', '60', '开始']);
  assert.ok(shape instanceof BoxShape);
  assert.deepEqual(shape.children.map(child => child.id), ['n-rect', 'n-label']);
  assert.equal(shape.children[1]!.summary, 'text#n-label (140,135) "开始"');
  assert.equal(registry.decorators[0]?.suffix(shape, new SvgDocument(), undefined), '(box)');
  assert.equal(registry.attributes[0]?.handles(shape, 'fill'), true);
  assert.equal(new BoxTypeLabel().suffix(undefined), undefined);
});

test('box fill and label each undo and redo; normal attributes fall back and handler failures roll back', () => {
  const session = new EditorSession();
  session.initialize(new SvgDocument());
  const create = new CreateCommand(session, standardFactory([new BoxProvider()]));
  create.execute(['box', 'n', '120', '100', '160', '60', '开始']);
  create.execute(['rect', 'r', '0', '0', '10', '10']);
  const attributes = new BoxAttributes();
  const set = new SetCommand(session, [attributes]);
  set.execute(['n', 'fill', '#f5a623']);
  set.execute(['n', 'label', '处理数据 v2']);
  const value = () => [session.document.shape('n-rect').styles.get('fill'), session.document.shape('n-label').text];
  assert.deepEqual(value(), ['#f5a623', '处理数据 v2']);
  session.undo();
  assert.deepEqual(value(), ['#f5a623', '开始']);
  session.undo();
  assert.deepEqual(value(), ['#4a90d9', '开始']);
  session.redo();
  assert.deepEqual(value(), ['#f5a623', '开始']);
  const before = session.document.clone();

  const fail: AttributeHandler = {
    name: 'fails', handles: (_shape, attr) => attr === 'fill',
    apply(document) {
      const rect = document.shape('n-rect');
      const label = document.shape('n-label');
      document.replace(rect.id, rect.withAttribute('fill', 'red'));
      document.replace(label.id, label.withAttribute('text', 'uncommitted'));
      throw new Error('transaction aborted');
    },
  };
  assert.throws(() => new SetCommand(session, [fail]).execute(['n', 'fill', 'red']), /transaction aborted/u);
  assert.throws(() => new SetCommand(session, [attributes, fail]).execute(['n', 'fill', 'red']),
    /conflicting attribute handlers: fill \(box-attributes, fails\)/u);
  assert.ok(session.document.equals(before));
  session.undo();
  assert.deepEqual(value(), ['#4a90d9', '开始']);
  session.redo();
  session.redo();
  assert.deepEqual(value(), ['#f5a623', '处理数据 v2']);
  set.execute(['r', 'fill', 'green']);
  assert.equal(session.document.shape('r').styles.get('fill'), 'green');
  assert.throws(() => set.execute(['r', 'label', 'invalid']), /unknown attribute: label/u);
});

test('compound boxes nest, transform, cannot be ungrouped, and protect direct required children', () => {
  const session = new EditorSession();
  session.initialize(new SvgDocument());
  const create = new CreateCommand(session, standardFactory([new BoxProvider()]));
  create.execute(['g', 'outer']);
  create.execute(['box', 'n', '120', '100', '160', '60', '开始', 'in', 'outer']);
  create.execute(['box', 'inner', '121', '101', '10', '10', 'nested', 'in', 'n']);
  new MoveCommand(session).execute(['n', '30', '5']);
  assert.equal(session.document.shape('inner-rect').geometry.get('x'), 151);
  assert.equal(session.document.shape('n-label').geometry.get('y'), 140);
  const before = session.document.clone();
  assert.throws(() => new UngroupCommand(session).execute(['n']), /cannot ungroup composite shape: n/u);
  assert.throws(() => new AddToCommand(session).execute(['outer', 'n-rect']), /cannot remove required box child: n-rect/u);
  assert.throws(() => new DeleteCommand(session).execute(['n-label']), /cannot remove required box child: n-label/u);
  create.execute(['g', 'collision-label']);
  assert.throws(() => create.execute(['box', 'collision', '0', '0', '10', '10', 'bad']), /id already exists: collision-label/u);
  assert.equal(session.document.has('collision'), false);
  assert.equal(session.document.has('collision-rect'), false);
  session.undo();
  assert.ok(session.document.equals(before));
  new DeleteCommand(session).execute(['n']);
  session.undo();
  assert.ok(session.document.equals(before));
});

test('read/write restores box kind, falls back to g without plugin and rejects broken imports atomically', t => {
  const dir = mkdtempSync(join(tmpdir(), 'svg-box-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const valid = join(dir, 'valid.svg');
  const invalid = join(dir, 'invalid.svg');
  const factory = standardFactory([new BoxProvider()]);
  const reader = new SvgReader(factory);
  const session = new EditorSession(new FileDocumentStorage(reader));
  session.initialize(new SvgDocument());
  new CreateCommand(session, factory).execute(['box', 'n', '0', '0', '100', '60', '标题']);
  session.save(valid);
  const xml = readFileSync(valid, 'utf8');
  assert.match(xml, /<g id="n" data-kind="box">/u);
  assert.ok(reader.read(xml).document.shape('n') instanceof BoxShape);
  const fallback = standardReader().read(xml);
  assert.equal(fallback.document.shape('n').kind, 'g');
  assert.match(fallback.warnings.join(), /loaded as ordinary g/u);
  assert.equal(fallback.document.size, 3);
  const before = session.document.clone();
  for (const malformed of [
    '<svg><g id="n" data-kind="box"><rect id="n-rect"/></g></svg>',
    '<svg><g id="n" data-kind="box"><rect id="n-rect"/><rect id="n-label"/></g></svg>',
    '<svg><g id="n" data-kind="box"><rect id="n-rect"/><text id="n-rect"/></g></svg>',
  ]) {
    writeFileSync(invalid, malformed);
    assert.throws(() => session.read(invalid), /invalid box|id already exists/u);
    assert.ok(session.document.equals(before));
  }
  assert.equal(session.associatedPath, valid);
});
