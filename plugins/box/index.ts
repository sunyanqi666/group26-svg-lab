import type { Plugin } from '../../src/application/PluginContext.js';
import { BoxAttributes } from './BoxAttributes.js';
import { BoxProvider } from './BoxProvider.js';
import { BoxTypeLabel } from './BoxTypeLabel.js';
import manifest from './package.json' with { type: 'json' };

export default {
  manifest,
  activate(context) {
    context.registerShape(new BoxProvider());
    context.registerAttribute(new BoxAttributes());
    context.registerDecorator(new BoxTypeLabel());
  },
} satisfies Plugin;
