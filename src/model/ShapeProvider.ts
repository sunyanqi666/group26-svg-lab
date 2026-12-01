import type { Shape } from './Shape.js';
import type { ShapeInput } from './ShapeInput.js';

/** A CLI type and the SVG tag it uses for round trips. */
export interface ShapeProvider {
  readonly name: string;
  readonly syntax: string;
  readonly svgTag: string;
  create(id: string, input: ShapeInput): Shape;
  read(id: string, input: ShapeInput, children: readonly Shape[]): Shape;
}
