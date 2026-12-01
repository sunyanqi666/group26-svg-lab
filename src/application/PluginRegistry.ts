import type { Command } from '../commands/Command.js';
import type { AttributeHandler } from '../model/AttributeHandler.js';
import type { ShapeProvider } from '../model/ShapeProvider.js';
import type { SvgDocument } from '../model/SvgDocument.js';
import type { TreeDecorator } from '../model/TreeDecorator.js';
import type { Category, Plugin, PluginManifest } from './PluginContext.js';

export class PluginRegistry {
  private static readonly categories = ['shapes', 'commands', 'decorators', 'attributes'] as const;
  private readonly entries = {
    shapes: [] as ShapeProvider[], commands: [] as Command[], decorators: [] as TreeDecorator[], attributes: [] as AttributeHandler[],
  };
  private readonly names = {
    shapes: new Set<string>(), commands: new Set<string>(), decorators: new Set<string>(), attributes: new Set<string>(),
  };

  constructor(private readonly snapshot: () => SvgDocument) {}

  get shapes(): readonly ShapeProvider[] { return this.entries.shapes; }
  get commands(): readonly Command[] { return this.entries.commands; }
  get decorators(): readonly TreeDecorator[] { return this.entries.decorators; }
  get attributes(): readonly AttributeHandler[] { return this.entries.attributes; }

  reserveCommands(commands: readonly Command[]): void {
    for (const command of commands) { this.names.commands.add(command.name); }
  }

  async activate(plugin: Plugin, manifest: PluginManifest, options?: unknown): Promise<void> {
    const staged = {
      shapes: [] as ShapeProvider[], commands: [] as Command[], decorators: [] as TreeDecorator[], attributes: [] as AttributeHandler[],
    };
    const pending = new Map<Category, Set<string>>(PluginRegistry.categories.map(category => [category, new Set()]));
    let closed = false;
    let duplicate: string | undefined;
    let invalid: string | undefined;
    const register = <T extends { readonly name: string }>(
      category: Category, destination: T[], entry: T, methods: readonly string[], fields: readonly string[] = [],
    ): void => {
      if (closed) { throw new Error('plugin registration is closed'); }
      const name = entry?.name;
      const members = entry as unknown as Record<string, unknown>;
      if (typeof name !== 'string' || !name.trim()
          || methods.some(method => typeof members[method] !== 'function')
          || fields.some(field => typeof members[field] !== 'string')) {
        invalid = `invalid registration: ${category}/${String(name)}`;
        throw new Error(invalid);
      }
      const names = pending.get(category)!;
      if (names.has(name) || this.names[category].has(name)) {
        duplicate = `duplicate registration: ${category}/${name}`;
        throw new Error(duplicate);
      }
      names.add(name);
      destination.push(entry);
    };

    try {
      await plugin.activate({
        document: this.snapshot,
        registerShape: item => register('shapes', staged.shapes, item, ['create', 'read'], ['svgTag', 'syntax']),
        registerCommand: item => register('commands', staged.commands, item, ['execute'], ['syntax']),
        registerDecorator: item => register('decorators', staged.decorators, item, ['suffix']),
        registerAttribute: item => register('attributes', staged.attributes, item, ['handles', 'apply']),
      }, options);
    } catch (error) {
      if (duplicate !== undefined) { throw new Error(duplicate); }
      throw new Error(`plugin failed to activate: ${manifest.name} (${PluginRegistry.reason(error)})`);
    } finally {
      closed = true;
    }
    if (duplicate !== undefined) { throw new Error(duplicate); }
    if (invalid !== undefined) { throw new Error(`plugin failed to activate: ${manifest.name} (${invalid})`); }

    const declared = PluginRegistry.canonical(category => manifest.contributes?.[category] ?? []);
    const registered = PluginRegistry.canonical(category => [...pending.get(category)!]);
    if (declared !== registered) {
      throw new Error(`plugin manifest mismatch: ${manifest.name} (declared: ${declared}, registered: ${registered})`);
    }

    // Recheck committed names because an asynchronous activation may have overlapped another.
    for (const category of PluginRegistry.categories) {
      for (const name of pending.get(category)!) {
        if (this.names[category].has(name)) { throw new Error(`duplicate registration: ${category}/${name}`); }
      }
    }
    for (const category of PluginRegistry.categories) {
      for (const name of pending.get(category)!) { this.names[category].add(name); }
    }
    this.entries.shapes.push(...staged.shapes);
    this.entries.commands.push(...staged.commands);
    this.entries.decorators.push(...staged.decorators);
    this.entries.attributes.push(...staged.attributes);
  }

  static reason(error: unknown): string {
    return (error instanceof Error ? error.message : String(error)).replace(/[\r\n]+/gu, ' ');
  }

  private static canonical(names: (category: Category) => readonly string[]): string {
    return JSON.stringify(Object.fromEntries(PluginRegistry.categories.map(category => [category, [...new Set(names(category))].sort()])));
  }
}
