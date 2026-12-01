import type { Shape } from '../../src/model/Shape.js';
import type { SvgDocument } from '../../src/model/SvgDocument.js';
import type { TreeDecorator } from '../../src/model/TreeDecorator.js';

export class ModifiedStar implements TreeDecorator {
  readonly name = 'modified-star';

  suffix(shape: Shape | undefined, current: SvgDocument, saved: SvgDocument | undefined): string | undefined {
    if (saved === undefined) { return '*'; }
    if (shape === undefined) { return current.equals(saved) ? undefined : '*'; }
    return saved.has(shape.id) && shape.equals(saved.shape(shape.id)) ? undefined : '*';
  }
}
