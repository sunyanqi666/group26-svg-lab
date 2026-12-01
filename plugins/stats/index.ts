import type { Plugin } from '../../src/application/PluginContext.js';
import { StatsCommand } from './StatsCommand.js';
import manifest from './package.json' with { type: 'json' };

export default {
  manifest,
  activate(context) { context.registerCommand(new StatsCommand(() => context.document())); },
} satisfies Plugin;
