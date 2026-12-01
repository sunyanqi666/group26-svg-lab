import type { Command } from '../../src/commands/Command.js';
import type { SvgDocument } from '../../src/model/SvgDocument.js';

export class StatsCommand implements Command {
  readonly name = 'stats';
  readonly syntax = 'stats';

  constructor(private readonly document: () => SvgDocument) {}

  execute(parameters: readonly string[]): string {
    if (parameters.length !== 0) { throw new Error(`usage: ${this.syntax}`); }
    const stack = [...this.document().children].reverse();
    const counts = new Map<string, number>();
    let containers = 0;
    let leaves = 0;

    while (stack.length > 0) {
      const shape = stack.pop()!;
      if (shape.isContainer) {
        containers += 1;
        stack.push(...[...shape.children].reverse());
      } else {
        leaves += 1;
        counts.set(shape.kind, (counts.get(shape.kind) ?? 0) + 1);
      }
    }

    return [...Array.from(counts, ([kind, count]) => `${kind}: ${count}`),
      `(total ${leaves}, containers ${containers})`].join('  ');
  }
}
