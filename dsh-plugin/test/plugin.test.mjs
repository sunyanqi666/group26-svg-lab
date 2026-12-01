import assert from 'node:assert/strict'
import test from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import { SystemPrompt } from '@deepseek-ai/dsh-system-prompt'
import { ToolsService } from '@deepseek-ai/dsh-tools'
import * as native from '@deepseek-ai/dsh-tool-executor-native'
import * as plugin from '../dist/index.js'

function registeredTool() {
  const tools = []
  plugin.apply({ tools: { register: tool => tools.push(tool) } })
  assert.equal(tools.length, 1)
  return tools[0]
}

const tool = registeredTool()
const execution = { signal: new AbortController().signal }
const run = svg => tool.execute({ svg }, execution)

test('declares the Cordis service and the model-facing tool schema', () => {
  assert.equal(plugin.name, 'dsh-svg-outline')
  assert.deepEqual(plugin.inject, ['tools'])
  assert.equal(tool.name, 'svg_outline')
  assert.deepEqual(tool.parameters.required, ['svg'])
})

test('returns a source-ordered tree including anonymous nodes and decoded IDs', async () => {
  const svg = '<svg><g id="流程"><rect id="a&amp;b"/><text>hi</text></g><path/></svg>'
  const expected = [
    { tag: 'svg', depth: 0 }, { tag: 'g', depth: 1, id: '流程' },
    { tag: 'rect', depth: 2, id: 'a&b' }, { tag: 'text', depth: 2 }, { tag: 'path', depth: 1 },
  ]
  const result = await run(svg)
  assert.deepEqual(result, expected)
  assert.deepEqual(JSON.parse(tool.output.render({ svg }, result)[0].text), expected)
})

test('reads prefixed SVG roots, ignoring pseudo-markup in comments and CDATA', async () => {
  const result = await run('<s:svg xmlns:s="http://www.w3.org/2000/svg"><!-- <line/> --><s:text><![CDATA[<g/>]]></s:text></s:svg>')
  assert.deepEqual(result, [{ tag: 's:svg', depth: 0 }, { tag: 's:text', depth: 1 }])
})

test('rejects malformed XML, non-SVG roots, incorrect namespaces, and missing input', async () => {
  for (const svg of ['', '<svg><g></svg>', '<html/>', '<svg xmlns="urn:other"/>', '<svg/><svg/>', '<svg>&missing;</svg>']) {
    await assert.rejects(run(svg), { code: 'INVALID_ARGS' })
  }
  await assert.rejects(tool.execute({}, execution), { code: 'INVALID_ARGS' })
  await assert.rejects(run(42), { code: 'INVALID_ARGS' })
  assert.deepEqual(await run('<svg/>'), [{ tag: 'svg', depth: 0 }])
})

test('enforces the documented source length boundary and honors cancellation', async () => {
  const limit = 262_144
  const exact = '<svg>' + ' '.repeat(limit - '<svg></svg>'.length) + '</svg>'
  assert.deepEqual(await run(exact), [{ tag: 'svg', depth: 0 }])
  await assert.rejects(run(exact + ' '), { code: 'INVALID_ARGS' })
  await assert.rejects(tool.execute({ svg: '<svg/>' }, { signal: AbortSignal.abort() }), { name: 'AbortError' })
})

test('Cordis mounts and disposes the tool, and the native dsh executor settles both outcomes', async t => {
  const root = new Context()
  t.after(() => root.fiber.dispose())
  await root.plugin(SystemPrompt, {})
  await root.plugin(ToolsService, {})
  await root.plugin(native)
  const fiber = root.plugin(plugin)
  await fiber

  const batch = await root.tools.execute({
    calls: ['<svg><rect id="box"/></svg>', '<svg>'].map((svg, index) => ({
      type: 'tool-call', id: String(index), name: 'svg_outline', arguments: JSON.stringify({ svg }),
    })),
    signal: new AbortController().signal,
  })
  const [success, failure] = batch.results.map(call => call.result)
  assert.equal(success.isError, false)
  assert.deepEqual(success.value, [{ tag: 'svg', depth: 0 }, { tag: 'rect', depth: 1, id: 'box' }])
  assert.deepEqual(JSON.parse(success.content[0].text), success.value)
  assert.equal(failure.isError, true)
  assert.equal(failure.error.info.code, 'INVALID_ARGS')

  await fiber.dispose()
  assert.equal(root.tools.get('svg_outline'), undefined)
})
