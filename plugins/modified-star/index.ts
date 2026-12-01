import type { Plugin } from '../../src/application/PluginContext.js';
import { ModifiedStar } from './ModifiedStar.js';
import manifest from './package.json' with { type: 'json' };

export default {
  manifest,
  activate(context) { context.registerDecorator(new ModifiedStar()); },
} satisfies Plugin;
