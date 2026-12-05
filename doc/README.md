# 第 26 组 · Phase 2 实验报告

## Phase 2 · CLI 插件式重构

CLI 使用 [SharkerSwag/lab1-svg-editor 的 Phase 1 版本](https://github.com/SharkerSwag/lab1-svg-editor/tree/ce6650bfb750ee435a175ba92799d6802c46e7d6)作为重构基线，交付仓库中对应 `cli-final` 标签。命令分发、组合树和快照撤销沿用 Phase 1 的实现。内核通过四个扩展点接收插件。新增 `stats`、`dir`、`box` 和树行标签，原有六种图形由内置提供器注册。[重构前后模块依赖图](phase2.puml) · [Git 指标](../docs/metrics/README.md)

### 启动与装配

需要 Node.js 24 及 npm。在仓库根目录执行：

```sh
npm ci
npm run build
node dist/src/main.js                                      # A，代码装配
node dist/src/main.js --config plugins.config.json          # B，配置装配
node dist/src/main.js --builtin-only                        # 仅使用 Phase 1 内置能力
npm test
```

`npm run cli` 仍可直接运行源码。方式 A 在 [src/main.ts](../src/main.ts) 的 `optionalPlugins` 数组按顺序传入插件对象，可将参数作为 `PluginLoader.code(plugin, options)` 的第二个实参。方式 B 读取 [plugins.config.json](../plugins.config.json) 的 `plugins` 数组。每项有非空字符串 `module`，可选布尔值 `enabled`，以及可选的 JSON 值 `options`，它作为 `activate` 的第二个参数传入。路径相对于配置文件所在目录，包名由从该目录创建的 Node 模块解析器处理。`enabled: false` 的项跳过解析。仓库自带的配置指向 `dist/plugins`，构建脚本将每个插件的包清单复制到对应目录。

插件包默认导出含 `activate(context, options)` 的对象。包清单的 `contributes` 支持 `shapes`、`commands`、`decorators`、`attributes` 四组注册名，省略的组视为空。代码装配直接导入这份包清单，配置装配从解析到的入口向上查找包清单。配置失败消息写到标准错误，一条插件失败后仍会处理后面的条目。相同类别的重名会拒绝整个插件。独立安装的插件可以使用 Node 可解析的包入口，仓库内插件使用同一套构建规则。

### 扩展点清单

按包名加载时，宿主的 `PluginLoader` 使用 `import-meta-resolve` 从配置文件所在位置查找 ESM 入口。包同时提供两种入口时选用 `import`，只提供 `require` 的包仍可加载。本地相对目录沿用原来的解析方式。

| 接口 | 职责和内核调用位置 | 已有类 | 关闭可选插件后的行为及契约错误 |
| --- | --- | --- | --- |
| `ShapeProvider` | 根据注册名构造图形。由 `ShapeFactory.create` 和 `ShapeFactory.fromSvg` 调用；导入扩展类型还要匹配 SVG 标签 | `BuiltinProvider` 提供六种内置类型，`BoxProvider` 提供 box | 六种图形可用。`create box` 报 `unknown shape type`，带标记的 box 降级为普通 g。创建参数错误报 `usage`，读入中违反结构要求时整个 read 失败。 |
| `Command` | 声明命令名、帮助和参数规则。由 `CommandRegistry.execute` 分发 | 19 个原有命令、`StatsCommand`、`DirCommand` | 原命令及帮助保持基线输出。未注册命令报 `unknown command`，参数不符报 `usage`。 |
| `TreeDecorator` | 给画布行或图形行返回后缀。由 `TreeRenderer.render` 按注册顺序调用 | `BoxTypeLabel`、`ModifiedStar` | 原树输出不加后缀。`suffix` 抛错时本次 tree 报错，文档和历史不变。 |
| `AttributeHandler` | 声明匹配条件并处理属性。由 `SetEdit.apply` 调用 | `BoxAttributes` | 回退到 Phase 1 属性处理。未定义属性报 `unknown attribute`，多匹配报 `conflicting attribute handlers`，抛错则回滚。 |

所有类别共同遵循同类重名、缺少必要方法及清单不匹配的校验。存储和命令显示的错误分别由 `FileDocumentStorage` 和 `Cli` 添加上下文。注册约定由 `PluginRegistry.activate` 实现，文件读取和模块解析错误由 `PluginLoader.config` 转成启动诊断。

### 目录适配器

`DirCommand` 是调用方，`DirectoryAccess.list(path)` 是目标接口，`NodeDirectoryAccess` 是适配器，Node 的 `readdirSync(..., { withFileTypes: true })` 是被适配者。适配器把 `Dirent` 映射成名称和目录标识，命令负责过滤点目录、排序和输出格式。目录优先，同组按名称的 UTF-16 顺序升序排序。隐藏项保留，符号链接及其他特殊项按 `[FILE]` 显示，无需遍历链接目标。名称中的反斜杠、换行和回车用转义形式显示。当前工作目录由 `process.cwd()` 提供，读取或保存 SVG 不影响它。

### 架构决策记录

**ADR 1 · 属性扩展以原子编辑为单位。** 匹配函数收到脱离活动文档的目标副本。命中一个处理器时，传给它的是 `SnapshotEdit` 创建的候选文档，处理器通过 `shape` 和 `replace` 操作子部件。命中多个处理器时按注册顺序列出冲突并拒绝。处理器抛错时不尝试默认逻辑，候选文档被丢弃，History 不提交编辑也不清理 redo。成功后保存前后快照，因此修改多个部件仍只占一个 undo/redo 单元。

**ADR 2 · 复合图形由提供器读回和维护。** `box` 序列化为带 `data-kind="box"` 的 SVG `g`。提供器存在时仅接受带内部 `<id>-rect` 和 `<id>-label` 且类型正确的 box。缺少提供器时以普通 g 读取并提示降级。无效 box 或任何全局 id 冲突都拒绝整次读取。创建先验证整个子树 id。直接删除、转移、拆组时移走或重排必需子部件都会被其容器拒绝，保留 id 与类型的更新仍可进行。用户可以嵌套 box、移动或删除整个容器。

**ADR 3 · dirty 以保存基准的内容比较。** `modified-star` 比较本行对应的子树与保存快照，画布行比较整份文档。新建节点立即标记，子节点内容或层级变化也会标记受影响的祖先。纯重排通过父容器或画布反映。成功 save 或 read 建立新快照，undo 回到保存点时清除星号。标签按注册顺序拼接，默认在同一行先显示 `(box)`，再显示 `*`。插件不维护独立的可变状态，直接使用会话中的比较基准。

**ADR 4 · 激活后验证清单，一次提交全部注册。** 代码与配置入口都调用 `PluginRegistry.activate`。激活阶段只有暂存注册可写。激活完成后按类别比较名称集合，重名、清单不符或激活失败均丢弃暂存数据。解析入口和执行模块分开，顶层模块不存在走 `plugin not found`，模块求值或依赖失败走 `plugin failed to activate`。异步激活提交前再检查已注册名称。

### 提交对照与验收

| 过程节点 | 对应提交 |
| --- | --- |
| 扩展点、基线和首次指标 | `454eafb` |
| 两条命令插件及文件系统适配器 | `51ade55` |
| Box 方式 A | `137997f` |
| Box 方式 B 独立演示分支 `codex/phase2-box-config` | `a220153` |
| 树标签组合 | `992d707` |

A 只改动已有运行入口 `src/main.ts`，并新增 box 包、回放输入及测试。共享测试装配的改动只用于独立验证。B 的提交只新增同一 box 包并修改配置。两者均没有为新增 box 修改加载器、内核或既有插件。可用以下命令复核：

```sh
git diff --name-status 137997f^ 137997f
git diff --name-status a220153^ a220153
git ls-tree -d 137997f^ src/application src/cli src/commands src/host src/io src/model plugins/builtin-shapes plugins/dir plugins/stats
git diff 137997f^ 137997f -- src/application src/cli src/commands src/host src/io src/model plugins ':(exclude)plugins/box'
git diff a220153^ a220153 -- src plugins ':(exclude)plugins/box'
```

[回放目录](transcript/) 保存 Phase 1 §6、§6.1 版本 B，以及包含 `stats` 和 `dir` 的会话输入。预期输出及 SVG 单独存放。测试在同一临时目录、同一插件集合和顺序下运行两种装配，比较进程输出与 SVG 字节。基础会话和 help 在关闭可选插件后与从 `cli-final` 构建的原 CLI 输出对比。Box 示例沿用本仓库的 `undone:` 回执格式，并显示当前选用的树标签。全量测试另覆盖坏配置、模块缺失、无默认导出、清单不符、求值及激活失败、重复注册、属性失败回滚、缺少必需子件和保存后撤销状态。

`node scripts/metrics.mjs final p2` 重算 CLI 文件清单、行数与圈复杂度。交付仓库的原有 `final` 和指定 CLI 的 `cli-final` 来自两条开发历史；指标页同时给出两组对照。

运行 `sh scripts/check-phase1.sh final` 可按作业指定的标签独立验收。脚本取出该标签的源码，按它自己的锁文件构建旧版，逐字节比较旧版和新版关闭可选插件后的帮助、基础会话输出及保存的 SVG。输出中的提交号可用来核对实际使用的基线。

## VS Code 扩展实践

在资源管理器中，SVG 文件右侧显示 `[]`。用文本编辑器打开 SVG 后，原生大纲按源码顺序列出根元素、容器和叶子。有 `id` 的节点显示为 `标签#id`，匿名节点使用标签名。点击大纲条目可定位源码。

在 VS Code 1.105.1 的内置 TypeScript 大纲中打开一个含 `Drawing.render` 的文件作为对照。展开类并点击方法后，编辑器定位到第 2 行第 3 列，面包屑显示 `Drawing › render`。SVG 扩展沿用这套原生交互。

### 从源码运行

在仓库根目录执行下列命令。最后一条用 VS Code 的 `code` 命令打开扩展开发宿主，示例目录将作为工作区。

```sh
npm --prefix vscode-extension ci
npm --prefix vscode-extension run build
code --new-window --extensionDevelopmentPath="$PWD/vscode-extension" "$PWD/vscode-extension/demo"
```

1. 在 Explorer 中对照 `example.svg`、`notes.txt` 和目录 `folder.svg`。其中只有 `example.svg` 右侧应出现 `[]`。若标记被隐藏，可在设置中启用 `explorer.decorations.badges`。
2. 打开 `example.svg`。示例工作区已将 SVG 的默认编辑器设为文本编辑器。在其他工作区，可使用 **Reopen Editor With… → Configure default editor for '*.svg' → Text Editor**。展开 Explorer 下方的 **Outline**，依次展开根和分组，点击叶子查看编辑器跳转位置。
3. 修改一个元素的 id，观察大纲更新。临时删去闭合标签的右尖括号，再补回。XML 恢复完整后应重新显示大纲。

### 运行截图与测试

资源管理器中 `example.svg` 右侧显示 `[]`，同级的普通文件 `notes.txt` 和目录 `folder.svg` 均无标记。

![扩展开发宿主中的 SVG 文件标记](../docs/images/vscode-svg-badge.jpg)

在原生大纲中点击 `rect#start`，光标定位到示例第 3 行第 6 列的标签名。展开 `g#caption` 可看到没有 id 的 `text` 元素。

![点击 rect#start 后的大纲、面包屑和源码位置](../docs/images/vscode-svg-outline.jpg)

在同一窗口将开始标签 `rect` 临时改为 `xrect`，未保存的编辑立即反映为大纲中的 `xrect#start`。撤销后删除矩形自闭合标签的斜杠，宿主显示 “No symbols found in document 'example.svg'”。再次撤销后，六个节点全部恢复。

单元测试从仓库根目录运行 `npm --prefix vscode-extension test`。扩展宿主测试使用 VS Code 自带的符号命令检查嵌套、点击目标范围、未保存的编辑和异常 XML 恢复。

```sh
code --new-window --wait --disable-extensions --user-data-dir "$(mktemp -d)" \
  --extensionDevelopmentPath="$PWD/vscode-extension" \
  --extensionTestsPath="$PWD/vscode-extension/test/host.cjs" "$PWD/vscode-extension/demo"
```

### 宿主与扩展的调用关系

VS Code 管理文件列表、活动文档、编辑事件、大纲视图和光标。扩展在 `activate` 中注册两个 provider，注册返回的对象由扩展上下文管理，停用时释放。之后由宿主在需要展示数据时调用 provider。[VS Code 扩展 API](https://code.visualstudio.com/api/references/vscode-api)

| 触发时机 | 扩展提供的数据 | 宿主的动作 |
| --- | --- | --- |
| Explorer 请求某个 URI 的装饰 | 判断扩展名和文件类型，给 SVG 文件返回带 `[]` 的 `FileDecoration` | 在资源行绘制标记 |
| 打开或编辑 SVG 文本 | 读取当前编辑缓冲区，构造带父子关系的 `DocumentSymbol`，记录元素范围和点击定位范围 | 刷新大纲，点击时揭示相应源码 |

**Decorator。** 文件名和装饰数据由不同对象提供，宿主在渲染时将二者组合，达到为已有资源叠加显示信息的效果。经典 Decorator 通常与被包装对象实现同一接口，持有该对象并转发调用。本扩展实现的是 `FileDecorationProvider` 接口，通过 URI 返回附加信息，文件对象没有经过一条包装器调用链。

**Adapter。** 大纲 provider 接受宿主传入的 `TextDocument`，把 XML 元素的嵌套与源码位置转换成宿主要求的 `DocumentSymbol` 和 `Range`。文件装饰 provider 则把 URI 和文件类型转换成 `FileDecoration`。这两处都体现了接口适配。装饰效果描述用户看到了什么，适配关系解释数据如何进入宿主接口。

### Phase 1 的复用评估

| 既有模块 | 在本扩展中的取舍 |
| --- | --- |
| [SvgReader.read](../src/io/SvgReader.ts) 和 [ShapeFactory](../src/model/ShapeFactory.ts) | CLI 导入时会为匿名元素分配 id、把变换应用到几何参数，并按照六种模型构造对象。大纲需要保留匿名元素、任意 SVG 标签及每次编辑后的源码位置，因此从当前文本解析。 |
| [Group](../src/model/Group.ts) 和 [SvgDocument](../src/model/SvgDocument.ts) | 组合树适合执行移动、分组和撤销。大纲只需要元素的标签、id、范围和子节点，直接使用语法层级可避免创建编辑会话。 |
| [TreeRenderer.render](../src/commands/TreeRenderer.ts) | 沿用按子节点顺序深度优先展示的思路。CLI 输出带线条与几何描述的字符串，VS Code 消费带位置的符号树，两者各自构造所需输出。 |

## DeepSeek Harness 插件实践

第三部分自选 SVG 结构检查工具。安装步骤、工具输入、示例和验证方式见[插件说明](../dsh-plugin/README.md)。

在官方 dsh `0.2.2-rc.5` 的独立 `svg-lab` 配置中安装本地插件，用 `--dump-config` 确认加载条目，然后启动宿主，从工具注册表调用 `svg_outline`。输入包含分组、具名矩形和匿名文字的 SVG，返回顺序为 `svg → g#sample → rect#a → text`，深度分别为 `0, 1, 2, 2`。截断的 `<svg>` 返回 `INVALID_ARGS`。这些调用直接验证了宿主和插件，无需模型密钥。

### AI 协作中的检查与修正

VS Code 扩展宿主测试最初把“不完整的 XML 没有符号”写成必须收到空数组。真实宿主的 `vscode.executeDocumentSymbolProvider` 在这个场景也可能返回 `undefined`。修正断言后，测试同时检查清空大纲和修复文本后恢复节点。dsh 验证从包的安装入口开始，检查插件清单、加载配置和注册后的实际调用，避免只用模拟注册表验证导出函数。

## Phase 1 · 原项目报告

仓库地址：[https://github.com/SharkerSwag/lab1-svg-editor](https://github.com/SharkerSwag/lab1-svg-editor)

提交版本：[`final`](https://github.com/SharkerSwag/lab1-svg-editor/tree/final)　整理日期：2026-10-24

本实验按照 Lab1 Phase 1 要求，用 TypeScript 实现了 SVG 命令行编辑器，并使用 Codex 协作开发。已实现本阶段要求的全部十九条命令，以及 rect、circle、ellipse、line、text、g 六种图形。另加了只读浏览器预览，方便查看编辑结果。题目第 3 节和第 4.4 节明确将 box 与插件化列为后续阶段内容，不属于本次提交范围。

## 运行方法

安装 Node.js 24 或更新版本，在工程目录执行：

```powershell
npm ci
npm run cli
```

启动后输入 `init` 新建画布，`help` 查看语法。需要实时看图时运行 `npm start`，Windows 也可以双击 start-editor.cmd。该方式打开示例的工作副本，使用 `save "我的图.svg"` 保存自己的文件。

以下是程序实际运行的界面：

![实时预览](https://raw.githubusercontent.com/SharkerSwag/lab1-svg-editor/final/doc/live-preview.png)

## 架构方案

### 模块划分

| 目录 | 职责 |
| --- | --- |
| src/cli | 按行读取命令，处理引号、提示符、启动参数和键盘操作 |
| src/application | 注册和调度命令，维护当前文档、保存路径及会话状态 |
| src/commands | 实现十九条命令、可撤销编辑对象和历史栈 |
| src/model | 图形类、容器、画布、id 索引和结构编辑规则 |
| src/io | 读写 SVG、解析 XML、读取命令文件，以及只读预览 |
| src/main.ts | 创建对象并注入依赖，作为程序入口 |
| tests | 功能、边界、命令回放和架构检查 |

组件图由 PlantUML 生成，源码也在仓库中：

![架构组件图](https://raw.githubusercontent.com/SharkerSwag/lab1-svg-editor/final/doc/architecture.png)

[PlantUML 源码](https://github.com/SharkerSwag/lab1-svg-editor/blob/final/doc/architecture.puml) · [SVG 图](https://github.com/SharkerSwag/lab1-svg-editor/blob/final/doc/architecture.svg)

### 设计模式

**Command** 用于命令执行和撤销重做。命令入口与每次编辑的数据分开：例如 CreateCommand 解析参数，每执行一次就新建一个 CreateShapeEdit，避免后一次输入覆盖前一次的撤销信息。History 只在编辑成功后压栈，新编辑成功后清空 redo。group、delete 等多节点操作也只占一个撤销单元。

创建命令保存图形副本及父 id，其他编辑采用 SnapshotEdit 保存修改前后的文档快照，也就是 Memento 的做法。编辑先在候选文档上完成，全部成功后才替换当前内容。这样即使容器后面的子节点计算溢出，前面的节点也不会留下部分修改。代价是历史占用较多内存，本实验的小图规模可以接受。

**Composite** 用于统一叶子与容器。Rect、Circle 等具体图形和 Group 都继承 Shape，命令调用相同的 moved、scaled、withAttribute 接口。Group 在内部递归处理孩子，因此 move/scale 不需要知道目标是矩形还是分组。图形的几何和样式由类封装，修改方法返回新对象。

**集中式工厂** 负责根据类型创建图形。CLI 的位置参数和 SVG 的命名属性分别适配成 ShapeInput，两条输入路径共用 ShapeFactory，没有在读取器里再写一套 switch(tag)。

按作业要求，按名字分派只保留在 CommandRegistry 和 ShapeFactory 两处，并列为待重构点。后续增加插件时，再将类型工厂改为提供者注册机制。

### 依赖方向

- cli → application：输入层提交命令，不直接编辑图形或写文件。
- application → commands/model：会话协调命令、历史和存储接口，不导入 io 的具体实现。
- commands → model：命令操作领域对象，不依赖终端或文件系统。
- io → model：负责格式转换与读写，不控制编辑历史。
- model 不依赖上述其他模块；main 负责组合各模块。

CommandContext 放在 commands，由 EditorSession 实现，避免命令反向依赖 application。DocumentStorage 和 DocumentView 放在 model，分别作为存储和展示接口；main 注入具体实现。预览拿到的是独立文档副本，不能直接改写会话。CLI 通过入口注入的回调通知预览更新，不需要导入 HTTP 服务。

### 变化点假设

| 可能的变化 | 当前处理 |
| --- | --- |
| 新增命令 | 添加命令类，在 CommandRegistry 注册，历史逻辑继续复用 |
| 新增图形或 box 插件 | 保留 Shape 接口与集中工厂，本阶段不做动态加载 |
| 新增文件格式 | 通过 DocumentStorage 接口接入，不把格式判断写进命令 |
| 增加其他交互界面 | 复用应用层与模型；本次预览已通过只读接口接入 |
| 图形变大，快照占用过多内存 | 再考虑增量撤销；本次先保证树结构和撤销结果正确 |

### 几个实现约定

题目没有完全规定跨父容器分组的落点。本实现按原文档前序保持图形相对顺序，将新组插入最低公共父容器的最早相关分支前；原来的空容器保留。重组不改几何坐标，普通 g 的样式按 SVG 规则继承，因此换父容器可能改变继承外观。

read 绑定默认保存路径，显式 save 到另一文件只导出副本，不改这个路径。init 或打开工作副本后，第一次成功 save 建立默认路径。成功 init/read/save/画布修改会设置历史屏障；失败命令保持原文档、路径和历史。

导入支持 UTF-8 XML、六种基本元素、嵌套容器、公共样式、数字/px 长度、文字与 CDATA。缺失 id 先避开所有显式 id，再按标签加序号补全并警告。title/desc/metadata 不作为图形；保留字号、字体、对齐等显示属性。根尺寸可取匹配的 viewBox 或默认值；viewBox 限于 0 0 width height。支持展平 translate，其他变换、CSS style/class、未支持的元素或属性、DTD 和非 UTF-8 输入会报错。未知 data-kind 会警告并降为普通类型。

## 过程记录

开发使用 Codex 协作，代码按功能逐步提交。下面保留几次对结果影响较大的讨论和修改。

### 10 月 19 日：先弄清命令行如何变成图片

最开始只有终端文字，不容易理解 SVG 编辑器在做什么。讨论后先实现 save，用浏览器打开程序导出的 SVG，再继续实现移动、缩放和分组。这样可以直接看到图形模型与图片之间的关系。后来增加的实时预览也沿用同一个序列化器。

实现 Command 时，将可重复使用的命令入口和每次编辑的数据拆开。否则一个 CreateCommand 被多次压入历史后，后面的参数可能覆盖前面的撤销数据。创建、结构编辑和失败后 redo 的测试都围绕这个问题补齐。

模型还做了所有权隔离：文档接收图形时复制，对外查询也返回副本。这样外部拿到 Group 后再加孩子，不会绕过文档的全局 id 索引。

### 10 月 19 日：复核发现的问题

第一次功能测试通过后曾过早打过 final。继续对照原文检查，发现 `read A → save B → save` 会错误地把默认路径改成 B；作业要求应写回读入的 A。修复后增加了回归测试。

这次还发现，引号解析会压缩 Windows UNC 路径的反斜杠，XML 库会接受部分非法数字字符引用。前者改为只转义双引号，后者补了输入和解析后的字符检查。编码声明复核时，又补上了对非 UTF-8 声明的拒绝。这些问题都先用测试复现，再修复。

架构检查最初想用 TypeScript 编译器 API，但安装版本的入口没有提供预期接口。最后采用有限的源码静态扫描，并人工检查关键依赖，没有把它当成完整 AST 分析。

### 10 月 21 日：把预览和保存分开

实时预览需要直接显示内存里的文档，不能通过每次自动 save 来刷新，否则会清掉撤销历史。最终用 DocumentView、SvgSerializer 和 SSE 同步画面，命令执行与历史仍走原有逻辑。

保存状态比较实际文档内容。执行编辑后再 undo 回已保存的图，提示也会恢复为已保存。Ctrl+C 第一次提醒保存，第二次才放弃退出；EOF 仍直接结束，没有加入自动恢复文件。

浏览器下载副本曾做过尝试，但实际 Edge 测试没有完成下载，因此删除了这个功能。预览页只负责复制保存命令，文件写入继续走 CLI 的原子保存逻辑。终端测试还发现 TERM=dumb 会使 Node 关闭补全和历史编辑，于是按终端能力显示提示，并在支持 VT 的终端重新检查快捷键。

### 10 月 24 日：提交整理

提交前重新核对课程截图和附件，整理了 README，保留仓库地址、架构图、实现取舍及实际修正记录。最终代码以 final 标签定位，课程平台上传本文件即可。

## 一致性自查

**目录与方案是否一致？** cli、application、commands、model、io 均与方案一致。后加的 ShapeInput 适配器、SnapshotEdit、StructureEditor 及预览接口也放在相应职责的目录中。快照策略和预览的接入方式已记录在上文。

**依赖方向是否符合方案？** 架构测试扫描生产代码的 import，检查包级依赖、一类一文件，以及类型 switch 的位置；另抽查了 EditorSession、CommandContext、DocumentStorage、DocumentView 和 main 的组合关系，未发现违反上述规则的依赖。静态扫描不是完整的语义分析，所以仍保留人工检查。

## 质量保证手段

在工程目录执行：

```powershell
npm run typecheck
npm test
npm run demo:full
```

共有 95 项自动测试，覆盖参数解析、六种图形、id 与父子索引、十九条命令、undo/redo、失败后状态不变、文件读写、预览及启动参数。其中四组固定种子共执行 1,200 步混合命令，每一步检查树与索引，并做 SVG 往返比较。

题目第 6 节会话、案例 A 和中文动手指南都通过实际 CLI 进程回放，再读取保存文件核对结果。完整会话中的祖孙冲突、保存后 undo 是预期错误。

代码已在独立干净检出目录重新安装、构建和测试。Windows 启动文件实际执行过启动、编辑、保存和退出；Edge 检查过图片、中文、缩放、状态变化、复制命令、重连和窄窗口显示。

功能按本阶段的六种图形和十九条命令验收，SVG 导入约定见前文。性能与界面检查使用实验规模的小图及 Windows/Edge 环境，其他桌面平台尚未实测。相关记录和示例在仓库中：

- [测试与运行记录](https://github.com/SharkerSwag/lab1-svg-editor/blob/final/doc/verification.md)
- [动手验收](https://github.com/SharkerSwag/lab1-svg-editor/blob/final/doc/%E5%8A%A8%E6%89%8B%E9%AA%8C%E6%94%B6.md)
- [提交检查清单](https://github.com/SharkerSwag/lab1-svg-editor/blob/final/doc/%E9%AA%8C%E6%94%B6%E6%B8%85%E5%8D%95.md)
