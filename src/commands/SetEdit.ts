import type { AttributeHandler } from '../model/AttributeHandler.js';
import type { SvgDocument } from '../model/SvgDocument.js';
import { SnapshotEdit } from './SnapshotEdit.js';

export class SetEdit extends SnapshotEdit {
  constructor(document: SvgDocument, private readonly id: string, private readonly attribute: string, private readonly value: string,
    private readonly handlers: readonly AttributeHandler[] = [],
  ) {
    super(document);
  }

  protected apply(document: SvgDocument): string {
    const shape = document.shape(this.id);
    const handlers = this.handlers.filter(handler => handler.handles(shape.clone(), this.attribute));
    if (handlers.length > 1) {
      throw new Error(`conflicting attribute handlers: ${this.attribute} (${handlers.map(handler => handler.name).join(', ')})`);
    }
    if (handlers[0] !== undefined) { return handlers[0].apply(document, shape, this.attribute, this.value); }
    document.replace(this.id, shape.withAttribute(this.attribute, this.value));
    return `${shape.editLabel} updated: ${this.attribute}=${JSON.stringify(this.value)}`;
  }
}
