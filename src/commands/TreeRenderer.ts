import type { TreeDecorator } from '../model/TreeDecorator.js';
import type { Shape } from '../model/Shape.js';
import type { SvgDocument } from '../model/SvgDocument.js';

export class TreeRenderer {
  constructor(private readonly decorators: readonly TreeDecorator[] = []) {}

  render(document: SvgDocument, id?: string, saved?: SvgDocument): string {
    const current = this.decorators.length === 0 ? document : document.clone();
    const titleFor = (title: string, node: Shape | undefined): string => (
      [title, ...this.decorators.map(decorator => decorator.suffix(node, current, saved)).filter(Boolean)].join(' ')
    );
    const shape = id === undefined ? undefined : document.shape(id);
    const title = shape?.summary ?? `svg (${document.width}x${document.height})`;
    const children = shape === undefined ? document.children : shape.children;
    const lines = [titleFor(title, shape)];
    this.appendChildren(children, '', lines, titleFor);
    return lines.join('\n');
  }

  private appendChildren(children: readonly Shape[], prefix: string, lines: string[], titleFor: (title: string, shape: Shape) => string): void {
    children.forEach((child, index) => {
      const last = index === children.length - 1;
      lines.push(`${prefix}${last ? '└── ' : '├── '}${titleFor(child.summary, child)}`);
      this.appendChildren(child.children, `${prefix}${last ? '    ' : '│   '}`, lines, titleFor);
    });
  }
}
