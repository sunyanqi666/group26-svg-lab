import type { Command } from '../commands/Command.js';
import type { AttributeHandler } from '../model/AttributeHandler.js';
import type { ShapeProvider } from '../model/ShapeProvider.js';
import type { SvgDocument } from '../model/SvgDocument.js';
import type { TreeDecorator } from '../model/TreeDecorator.js';

export type Category = 'shapes' | 'commands' | 'decorators' | 'attributes';

export interface PluginManifest {
  readonly name: string;
  readonly contributes?: Partial<Record<Category, readonly string[]>>;
}

export interface PluginContext {
  /** Returns a detached document and uses the CLI's normal no-document error. */
  document(): SvgDocument;
  registerShape(provider: ShapeProvider): void;
  registerCommand(command: Command): void;
  registerDecorator(decorator: TreeDecorator): void;
  registerAttribute(handler: AttributeHandler): void;
}

export interface Plugin {
  readonly manifest?: PluginManifest;
  activate(context: PluginContext, options: unknown): void | Promise<void>;
}
