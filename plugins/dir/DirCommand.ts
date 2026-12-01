import type { Command } from '../../src/commands/Command.js';
import type { DirectoryAccess, DirectoryEntry } from './DirectoryAccess.js';

export class DirCommand implements Command {
  readonly name = 'dir';
  readonly syntax = 'dir';

  constructor(private readonly access: DirectoryAccess, private readonly cwd: () => string) {}

  execute(parameters: readonly string[]): string {
    if (parameters.length !== 0) { throw new Error(`usage: ${this.syntax}`); }
    const path = this.cwd();
    let entries: readonly DirectoryEntry[];
    try { entries = this.access.list(path); }
    catch { throw new Error(`cannot read directory: ${path}`); }

    const sorted = entries.filter(entry => entry.name !== '.' && entry.name !== '..')
      .sort((left, right) => Number(right.directory) - Number(left.directory)
        || (left.name < right.name ? -1 : Number(left.name > right.name)));
    if (sorted.length === 0) { return '(empty directory)'; }
    return sorted.map(entry => {
      const name = entry.name.replaceAll('\\', '\\\\').replaceAll('\r', '\\r').replaceAll('\n', '\\n');
      return `[${entry.directory ? 'DIR' : 'FILE'}]  ${name}`;
    }).join('\n');
  }
}
