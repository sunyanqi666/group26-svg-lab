import type { Shape } from './Shape.js';
import type { SvgDocument } from './SvgDocument.js';

export interface TreeDecorator {
  readonly name: string;
  /** Undefined shape identifies the canvas row. Snapshots are for inspection only. */
  suffix(shape: Shape | undefined, current: SvgDocument, saved: SvgDocument | undefined): string | undefined;
}
