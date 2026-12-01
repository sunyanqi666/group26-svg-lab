import type { AttributeHandler } from '../../src/model/AttributeHandler.js';
import type { Shape } from '../../src/model/Shape.js';
import type { SvgDocument } from '../../src/model/SvgDocument.js';
import { BoxShape } from './BoxShape.js';

export class BoxAttributes implements AttributeHandler {
  readonly name = 'box-attributes';

  handles(target: Shape, attribute: string): boolean {
    return target instanceof BoxShape && (attribute === 'fill' || attribute === 'label');
  }

  apply(document: SvgDocument, target: Shape, attribute: string, value: string): string {
    if (!(target instanceof BoxShape)) { throw new Error('box attribute target required'); }
    const fill = attribute === 'fill';
    const child = document.shape(fill ? target.frameId : target.titleId);
    document.replace(child.id, child.withAttribute(fill ? 'fill' : 'text', value));
    return fill ? `${target.editLabel} fill propagated to ${child.id}`
      : `${target.editLabel} label updated: ${JSON.stringify(value)}`;
  }
}
