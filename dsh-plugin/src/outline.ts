import { SaxesParser, type SaxesTagNS } from 'saxes'
import { ToolArgsError } from '@deepseek-ai/dsh-tools'

export const maxSourceLength = 262_144

interface OutlineRow {
  tag: string
  depth: number
  id?: string
}

export class SvgOutline {
  private readonly rows: OutlineRow[] = []
  private depth = 0

  static read(svg: string): OutlineRow[] {
    if (svg.length > maxSourceLength) {
      throw new ToolArgsError([`svg exceeds ${maxSourceLength} UTF-16 code units`])
    }

    const outline = new SvgOutline()
    const parser = new SaxesParser({ xmlns: true })
    parser.on('error', error => { throw new ToolArgsError([error.message]) })
    parser.on('opentag', tag => outline.open(tag))
    parser.on('closetag', () => { outline.depth-- })
    parser.write(svg).close()
    return outline.rows
  }

  private open(tag: SaxesTagNS): void {
    if (this.depth === 0 && (tag.local !== 'svg' || (tag.uri !== '' && tag.uri !== 'http://www.w3.org/2000/svg'))) {
      throw new ToolArgsError(['expected an SVG document root'])
    }
    const row: OutlineRow = { tag: tag.name, depth: this.depth }
    if (tag.attributes.id) row.id = tag.attributes.id.value
    this.rows.push(row)
    this.depth++
  }
}
