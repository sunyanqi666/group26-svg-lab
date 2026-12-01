import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { SvgOutline } from './outline.js'

export const name = 'dsh-svg-outline'
export const inject = ['tools']

export function apply(ctx: Context): void {
  ctx.tools.register(defineTool({
    name: 'svg_outline',
    description: 'Inspect SVG XML in source order. Returns each element’s tag, optional id and nesting depth (the root is depth 0).',
    parameters: {
      svg: { type: 'string', required: true, description: 'Complete SVG XML source text, up to 262144 UTF-16 code units.' },
    },
    output: {
      schema: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            tag: { type: 'string', required: true },
            depth: { type: 'integer', required: true },
            id: { type: 'string' },
          },
        },
      },
      render: (_args, rows) => [{ type: 'text', text: JSON.stringify(rows) }],
    },
    isConcurrencySafe: () => true,
    async execute({ svg }, execution) {
      execution.signal.throwIfAborted()
      return SvgOutline.read(svg)
    },
  }))
}
