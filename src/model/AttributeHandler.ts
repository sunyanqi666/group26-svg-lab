import type { Shape } from './Shape.js';
import type { SvgDocument } from './SvgDocument.js';

export interface AttributeHandler {
  readonly name: string;
  /** A detached target. Use this predicate only to select the handler. */
  handles(target: Shape, attribute: string): boolean;
  /** Runs on a private document candidate. Returning a message commits one edit. */
  apply(document: SvgDocument, target: Shape, attribute: string, value: string): string;
}
