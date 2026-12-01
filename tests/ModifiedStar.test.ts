import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ModifiedStar } from '../plugins/modified-star/ModifiedStar.js';
import { EditorSession } from '../src/application/EditorSession.js';
import { SetCommand } from '../src/commands/SetCommand.js';
import { TreeCommand } from '../src/commands/TreeCommand.js';
import { SvgDocument } from '../src/model/SvgDocument.js';
import { standardCreate } from './StandardAssembly.js';

test('star covers new nodes, save, edit, ancestor propagation, undo to save point and redo', () => {
  const session = new EditorSession({
    save() {}, read() { throw new Error('not used'); },
  });
  const create = standardCreate(session);
  const tree = new TreeCommand(session, [new ModifiedStar()]);
  session.initialize(new SvgDocument());
  create.execute(['g', 'outer']);
  create.execute(['g', 'sibling']);
  create.execute(['rect', 'r', '0', '0', '5', '5', 'in', 'outer']);
  assert.equal(tree.execute([]).split('\n').filter(row => row.endsWith('*')).length, 4);
  session.save('drawing.svg');
  const saved = tree.execute([]);
  assert.doesNotMatch(saved, /\*/u);
  new SetCommand(session).execute(['r', 'fill', 'red']);
  assert.match(tree.execute([]), /^svg \(800x600\) \*\n├── g#outer \*\n│   └── rect#r .* fill=red \*\n└── g#sibling$/u);
  assert.match(tree.execute(['outer']), /^g#outer \*/u);
  session.undo();
  assert.equal(tree.execute([]), saved);
  session.redo();
  assert.match(tree.execute(['r']), /fill=red \*/u);
  session.save();
  assert.doesNotMatch(tree.execute([]), /\*/u);
});
