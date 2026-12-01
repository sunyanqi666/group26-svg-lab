import type { Plugin } from '../../src/application/PluginContext.js';
import { DirCommand } from './DirCommand.js';
import { NodeDirectoryAccess } from './NodeDirectoryAccess.js';
import manifest from './package.json' with { type: 'json' };

export default {
  manifest,
  activate(context) { context.registerCommand(new DirCommand(new NodeDirectoryAccess(), () => process.cwd())); },
} satisfies Plugin;
