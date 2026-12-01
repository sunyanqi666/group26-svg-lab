import type { ShapeProvider } from '../model/ShapeProvider.js';
import type { Command } from './Command.js';

export class HelpCommand implements Command {
  readonly name = 'help';
  readonly syntax = 'help';

  constructor(private readonly shapes: readonly ShapeProvider[] = [], private readonly extensions: readonly Command[] = []) {}

  execute(parameters: readonly string[]): string {
    if (parameters.length !== 0) {
      throw new Error('usage: help');
    }
    return [
      'SVG editor — Lab1 Phase 1',
      'Available now:',
      '  help',
      '  init [w] [h]',
      '  canvas [w] [h]',
      '  save [file.svg]',
      '  create <type> <id> [params...] [in <containerId>]',
      ...this.shapes.map(shape => '    ' + shape.syntax.replace(/^create /u, '')),
      '  tree [id]',
      '  show <id>',
      '  undo',
      '  redo',
      '  delete <id>',
      '  move <id> <dx> <dy>',
      '  scale <id> <factor>',
      '  set <id> <attr> <value>',
      '  group <newGid> <id1> <id2>...',
      '  ungroup <gid>',
      '  addto <gid> <id>',
      '  front <id>',
      '  back <id>',
      '  read <file.svg>',
      ...this.extensions.map(command => '  ' + command.syntax),
      'Preview: save drawing.svg, then open drawing.svg in a browser.',
      '实时看图：普通终端运行 npm start，或 npm run cli -- --preview。',
      '快捷键：↑/↓ 历史、Tab 补全命令；退出前请 save。',
      'Send EOF to exit (Ctrl+Z then Enter on Windows).',
    ].join('\n');
  }
}
