import { CliShapeInput } from './CliShapeInput.js';
import type { Shape } from './Shape.js';
import type { ShapeProvider } from './ShapeProvider.js';
import { SvgShapeInput } from './SvgShapeInput.js';

export class ShapeFactory {
  constructor(private readonly providers: readonly ShapeProvider[]) {}

  create(type: string, id: string, parameters: readonly string[]): Shape {
    return this.provider(type).create(id, new CliShapeInput(parameters));
  }

  supportsMarker(tag: string, marker: string): boolean {
    return this.providers.find(provider => provider.name === marker)?.svgTag === tag;
  }

  fromSvg(
    tag: string, id: string, attributes: ReadonlyMap<string, string>, text: string, children: readonly Shape[] = [],
  ): Shape {
    const marker = attributes.get('data-kind');
    const type = marker !== undefined && this.supportsMarker(tag, marker) ? marker : tag;
    let shape = this.provider(type).read(id, new SvgShapeInput(attributes, text), children);
    for (const name of ['fill', 'stroke', 'stroke-width']) {
      const value = attributes.get(name);
      if (value !== undefined) { shape = shape.withAttribute(name, name === 'stroke-width' ? value.trim().replace(/px$/u, '') : value); }
    }
    return shape;
  }

  private provider(name: string): ShapeProvider {
    const provider = this.providers.find(provider => provider.name === name);
    if (provider === undefined) { throw new Error(`unknown shape type: ${name} (is the plugin loaded?)`); }
    return provider;
  }
}
