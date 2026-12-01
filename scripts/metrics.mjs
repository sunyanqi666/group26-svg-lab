import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import ts from 'typescript-metrics';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
const output = 'docs/metrics';
const categories = ['内核', '装配处', '插件'];
const classify = file => file.startsWith('plugins/') ? '插件'
  : /^(src\/(main\.ts|host\/|cli\/|io\/)|scripts\/copy-plugin-manifests\.mjs)/u.test(file) ? '装配处' : '内核';

function complexity(file, source) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  let total = 0;
  const operators = new Set([ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken]);
  function visit(node) {
    if ((ts.isFunctionLike(node) && node.body) || ts.isIfStatement(node) || ts.isIterationStatement(node, false)
      || ts.isCaseClause(node) || ts.isConditionalExpression(node) || ts.isCatchClause(node)
      || (ts.isBinaryExpression(node) && operators.has(node.operatorToken.kind))) {
      total += 1;
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return total;
}

function collect(revision) {
  const staged = revision === '--index';
  const paths = (staged ? git('ls-files', '-z') : git('ls-tree', '-rz', '--name-only', revision)).split('\0');
  return paths.filter(path => /^(src\/|plugins\/).*\.ts$|^scripts\/copy-plugin-manifests\.mjs$/u.test(path))
    .map(path => {
      const content = git('show', `${staged ? '' : revision}:${path}`);
      return { path, category: classify(path), loc: content.split(/\r?\n/u).filter(line => line.trim()).length, cc: complexity(path, content) };
    });
}

const before = collect(process.argv[2] ?? 'final');
// The upstream Phase 1 tree is also an ancestor of the integrated release.
const upstream = collect('ce6650bfb750ee435a175ba92799d6802c46e7d6');
const after = collect(process.argv[3] ?? 'p2');
const sum = (rows, category, key) => rows.filter(row => row.category === category).reduce((total, row) => total + row[key], 0);
const summaries = (baseline) => categories.map(category => {
  const baseLoc = sum(baseline, category, 'loc');
  const nextLoc = sum(after, category, 'loc');
  const baseCc = sum(baseline, category, 'cc');
  const nextCc = sum(after, category, 'cc');
  return `| ${category} | ${baseLoc} | ${nextLoc} | ${nextLoc - baseLoc} | ${baseCc} | ${nextCc} | ${nextCc - baseCc} |`;
});

function table(rows) {
  return ['| 归属 | 文件 | 非空行 | 圈复杂度 |', '| --- | --- | ---: | ---: |',
    ...rows.map(row => `| ${row.category} | \`${row.path}\` | ${row.loc} | ${row.cc} |`)].join('\n');
}

mkdirSync(output, { recursive: true });
writeFileSync(output + '/README.md', [
  '# CLI 重构指标', '',
  '运行 `node scripts/metrics.mjs final p2` 从 Git 生成本页。指标覆盖 CLI 的运行源码，排除测试、开发依赖和构建产物。同标签下的 VS Code 扩展（`vscode-extension/`）和 dsh 插件（`dsh-plugin/`）单独交付，不计入 CLI 指标。', '',
  '行数按非空行计算。圈复杂度使用 TypeScript AST，每个有函数体的函数从 1 起算，每处 if、循环、case、三元表达式、catch、&&、||、?? 加 1。', '',
  '## 交付仓库 final 到 p2', '',
  '| 归属 | 基线行数 | 当前行数 | 行数增量 | 基线复杂度 | 当前复杂度 | 复杂度增量 |',
  '| --- | ---: | ---: | ---: | ---: | ---: | ---: |', ...summaries(before), '',
  '## 指定 CLI 基线 cli-final 到 p2', '',
  '| 归属 | 基线行数 | 当前行数 | 行数增量 | 基线复杂度 | 当前复杂度 | 复杂度增量 |',
  '| --- | ---: | ---: | ---: | ---: | ---: | ---: |', ...summaries(upstream), '',
  '内核负责命令分发、模型和历史，装配处负责启动、配置加载、终端和 SVG I/O，插件负责具体扩展实现。逐文件结果如下。', '',
  '## 交付仓库 Phase 1', '', table(before), '', '## 指定 CLI Phase 1', '', table(upstream), '', '## Phase 2', '', table(after), '',
].join('\n'));
