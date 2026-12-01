import { Rect } from '../../src/model/Rect.js';
import { Circle } from '../../src/model/Circle.js';
import { Ellipse } from '../../src/model/Ellipse.js';
import { Line } from '../../src/model/Line.js';
import { Text } from '../../src/model/Text.js';
import { Group } from '../../src/model/Group.js';
import type { Shape } from '../../src/model/Shape.js';
import type { ShapeInput } from '../../src/model/ShapeInput.js';
import type { ShapeProvider } from '../../src/model/ShapeProvider.js';
import type { Plugin } from '../../src/application/PluginContext.js';
import manifest from './package.json' with { type: 'json' };

class BuiltinProvider implements ShapeProvider {
  constructor(
    readonly name: string, readonly syntax: string,
    private readonly build: (id: string, input: ShapeInput) => Shape,
  ) {}

  get svgTag(): string { return this.name; }

  create(id: string, input: ShapeInput): Shape { return this.build(id, input); }

  read(id: string, input: ShapeInput, children: readonly Shape[]): Shape {
    const shape = this.create(id, input);
    if (children.length > 0) {
      const group = shape.asGroup();
      for (const child of children) { group.insert(child); }
    }
    return shape;
  }
}

const providers = [
  new BuiltinProvider('rect', 'create rect <id> <x> <y> <w> <h> [fill]', (id, input) => {
    input.count(4, 5, 'create rect <id> <x> <y> <w> <h> [fill]');
    return new Rect(id, input.number(0, 'x'), input.number(1, 'y'), input.number(2, 'width'), input.number(3, 'height'), input.optional(4, 'fill'));
  }),
  new BuiltinProvider('circle', 'create circle <id> <cx> <cy> <r> [fill]', (id, input) => {
    input.count(3, 4, 'create circle <id> <cx> <cy> <r> [fill]');
    return new Circle(id, input.number(0, 'cx'), input.number(1, 'cy'), input.number(2, 'r'), input.optional(3, 'fill'));
  }),
  new BuiltinProvider('ellipse', 'create ellipse <id> <cx> <cy> <rx> <ry> [fill]', (id, input) => {
    input.count(4, 5, 'create ellipse <id> <cx> <cy> <rx> <ry> [fill]');
    return new Ellipse(id, input.number(0, 'cx'), input.number(1, 'cy'), input.number(2, 'rx'), input.number(3, 'ry'), input.optional(4, 'fill'));
  }),
  new BuiltinProvider('line', 'create line <id> <x1> <y1> <x2> <y2> [stroke]', (id, input) => {
    input.count(4, 5, 'create line <id> <x1> <y1> <x2> <y2> [stroke]');
    return new Line(id, input.number(0, 'x1'), input.number(1, 'y1'), input.number(2, 'x2'), input.number(3, 'y2'), input.optional(4, 'stroke'));
  }),
  new BuiltinProvider('text', 'create text <id> <x> <y> "content"', (id, input) => {
    input.count(3, 3, 'create text <id> <x> <y> "content"');
    return new Text(id, input.number(0, 'x'), input.number(1, 'y'), input.content(2));
  }),
  new BuiltinProvider('g', 'create g <id>', (id, input) => {
    input.count(0, 0, 'create g <id>');
    return new Group(id);
  }),
];

export default {
  manifest,
  activate(context) {
    for (const provider of providers) { context.registerShape(provider); }
  },
} satisfies Plugin;
