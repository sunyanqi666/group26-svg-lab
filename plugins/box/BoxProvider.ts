import { Rect } from '../../src/model/Rect.js';
import type { Shape } from '../../src/model/Shape.js';
import type { ShapeInput } from '../../src/model/ShapeInput.js';
import type { ShapeProvider } from '../../src/model/ShapeProvider.js';
import { Text } from '../../src/model/Text.js';
import { BoxShape } from './BoxShape.js';

export class BoxProvider implements ShapeProvider {
  readonly name = 'box';
  readonly syntax = 'create box <id> <x> <y> <w> <h> "<标题>"';
  readonly svgTag = 'g';

  create(id: string, input: ShapeInput): Shape {
    input.count(5, 5, this.syntax);
    const x = input.number(0, 'x');
    const y = input.number(1, 'y');
    const width = input.number(2, 'width');
    const height = input.number(3, 'height');
    return new BoxShape(id, [
      new Rect(id + '-rect', x, y, width, height, '#4a90d9'),
      new Text(id + '-label', x + 20, y + height / 2 + 5, input.content(4)),
    ]);
  }

  read(id: string, _input: ShapeInput, children: readonly Shape[]): Shape {
    return new BoxShape(id, children);
  }
}
