import type { TreeDecorator } from '../model/TreeDecorator.js';
import type { Command } from './Command.js';
import { CommandArguments } from './CommandArguments.js';
import type { CommandContext } from './CommandContext.js';
import { TreeRenderer } from './TreeRenderer.js';

export class TreeCommand implements Command {
  readonly name = 'tree';
  readonly syntax = 'tree [id]';
  private readonly renderer: TreeRenderer;

  constructor(private readonly context: CommandContext, decorators: readonly TreeDecorator[] = []) {
    this.renderer = new TreeRenderer(decorators);
  }

  execute(parameters: readonly string[]): string {
    const document = this.context.document;
    CommandArguments.count(parameters, 0, 1, this.syntax);
    return this.renderer.render(document, parameters[0], this.context.savedDocument);
  }
}
