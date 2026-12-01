import type { Shape } from '../../src/model/Shape.js';
import type { TreeDecorator } from '../../src/model/TreeDecorator.js';

export class BoxTypeLabel implements TreeDecorator {
  readonly name = 'box-type-label';

  suffix(shape: Shape | undefined): string | undefined {
    return shape?.kind === 'box' ? '(box)' : undefined;
  }
}
