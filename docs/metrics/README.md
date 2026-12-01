# CLI 重构指标

运行 `node scripts/metrics.mjs final p2` 从 Git 生成本页。指标覆盖 CLI 的运行源码，排除测试、开发依赖和构建产物。同标签下的 VS Code 扩展（`vscode-extension/`）和 dsh 插件（`dsh-plugin/`）单独交付，不计入 CLI 指标。

行数按非空行计算。圈复杂度使用 TypeScript AST，每个有函数体的函数从 1 起算，每处 if、循环、case、三元表达式、catch、&&、||、?? 加 1。

## 交付仓库 final 到 p2

| 归属 | 基线行数 | 当前行数 | 行数增量 | 基线复杂度 | 当前复杂度 | 复杂度增量 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 内核 | 451 | 1422 | 971 | 209 | 417 | 208 |
| 装配处 | 345 | 950 | 605 | 188 | 307 | 119 |
| 插件 | 0 | 253 | 253 | 0 | 78 | 78 |

## 指定 CLI 基线 cli-final 到 p2

| 归属 | 基线行数 | 当前行数 | 行数增量 | 基线复杂度 | 当前复杂度 | 复杂度增量 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 内核 | 1258 | 1422 | 164 | 344 | 417 | 73 |
| 装配处 | 822 | 950 | 128 | 253 | 307 | 54 |
| 插件 | 0 | 253 | 253 | 0 | 78 | 78 |

内核负责命令分发、模型和历史，装配处负责启动、配置加载、终端和 SVG I/O，插件负责具体扩展实现。逐文件结果如下。

## 交付仓库 Phase 1

| 归属 | 文件 | 非空行 | 圈复杂度 |
| --- | --- | ---: | ---: |
| 装配处 | `src/cli/CommandRoute.ts` | 14 | 7 |
| 装配处 | `src/cli/CommandRouter.ts` | 83 | 38 |
| 装配处 | `src/cli/Presenter.ts` | 26 | 12 |
| 装配处 | `src/cli/Tokenizer.ts` | 30 | 19 |
| 装配处 | `src/cli/main.ts` | 12 | 6 |
| 内核 | `src/commands/AddToCommand.ts` | 10 | 2 |
| 内核 | `src/commands/CreateCommand.ts` | 14 | 3 |
| 内核 | `src/commands/DeleteCommand.ts` | 9 | 2 |
| 内核 | `src/commands/EditCommand.ts` | 23 | 6 |
| 内核 | `src/commands/GroupCommand.ts` | 23 | 11 |
| 内核 | `src/commands/History.ts` | 21 | 8 |
| 内核 | `src/commands/MoveCommand.ts` | 10 | 4 |
| 内核 | `src/commands/ReorderCommand.ts` | 10 | 4 |
| 内核 | `src/commands/ScaleCommand.ts` | 9 | 2 |
| 内核 | `src/commands/Session.ts` | 27 | 9 |
| 内核 | `src/commands/SetCommand.ts` | 9 | 2 |
| 内核 | `src/commands/UngroupCommand.ts` | 18 | 7 |
| 装配处 | `src/io/SvgCodec.ts` | 116 | 78 |
| 装配处 | `src/io/SvgFileStore.ts` | 31 | 10 |
| 装配处 | `src/io/SvgTransform.ts` | 33 | 18 |
| 内核 | `src/model/Circle.ts` | 10 | 5 |
| 内核 | `src/model/Document.ts` | 49 | 28 |
| 内核 | `src/model/Ellipse.ts` | 10 | 5 |
| 内核 | `src/model/Group.ts` | 53 | 27 |
| 内核 | `src/model/Line.ts` | 10 | 5 |
| 内核 | `src/model/Rect.ts` | 10 | 5 |
| 内核 | `src/model/Shape.ts` | 69 | 42 |
| 内核 | `src/model/ShapeFactory.ts` | 42 | 24 |
| 内核 | `src/model/Text.ts` | 15 | 8 |

## 指定 CLI Phase 1

| 归属 | 文件 | 非空行 | 圈复杂度 |
| --- | --- | ---: | ---: |
| 内核 | `src/application/CommandRegistry.ts` | 24 | 8 |
| 内核 | `src/application/EditorApplication.ts` | 12 | 4 |
| 内核 | `src/application/EditorSession.ts` | 67 | 19 |
| 装配处 | `src/cli/Cli.ts` | 64 | 26 |
| 装配处 | `src/cli/CliOptions.ts` | 44 | 11 |
| 装配处 | `src/cli/CommandParser.ts` | 44 | 12 |
| 内核 | `src/commands/AddToCommand.ts` | 14 | 2 |
| 内核 | `src/commands/AddToEdit.ts` | 11 | 2 |
| 内核 | `src/commands/BackCommand.ts` | 14 | 2 |
| 内核 | `src/commands/CanvasCommand.ts` | 19 | 4 |
| 内核 | `src/commands/Command.ts` | 6 | 0 |
| 内核 | `src/commands/CommandArguments.ts` | 7 | 3 |
| 内核 | `src/commands/CommandContext.ts` | 13 | 0 |
| 内核 | `src/commands/CreateCommand.ts` | 22 | 3 |
| 内核 | `src/commands/CreateShapeEdit.ts` | 18 | 4 |
| 内核 | `src/commands/DeleteCommand.ts` | 14 | 2 |
| 内核 | `src/commands/DeleteEdit.ts` | 10 | 2 |
| 内核 | `src/commands/FrontCommand.ts` | 14 | 2 |
| 内核 | `src/commands/GroupCommand.ts` | 14 | 2 |
| 内核 | `src/commands/GroupEdit.ts` | 10 | 2 |
| 内核 | `src/commands/HelpCommand.ts` | 43 | 2 |
| 内核 | `src/commands/History.ts` | 39 | 8 |
| 内核 | `src/commands/InitCommand.ts` | 18 | 4 |
| 内核 | `src/commands/MoveCommand.ts` | 15 | 2 |
| 内核 | `src/commands/MoveEdit.ts` | 12 | 2 |
| 内核 | `src/commands/ReadCommand.ts` | 14 | 2 |
| 内核 | `src/commands/RedoCommand.ts` | 13 | 2 |
| 内核 | `src/commands/ReorderEdit.ts` | 11 | 3 |
| 内核 | `src/commands/SaveCommand.ts` | 14 | 2 |
| 内核 | `src/commands/ScaleCommand.ts` | 15 | 2 |
| 内核 | `src/commands/ScaleEdit.ts` | 10 | 2 |
| 内核 | `src/commands/SetCommand.ts` | 14 | 2 |
| 内核 | `src/commands/SetEdit.ts` | 12 | 2 |
| 内核 | `src/commands/ShowCommand.ts` | 24 | 9 |
| 内核 | `src/commands/SnapshotEdit.ts` | 29 | 5 |
| 内核 | `src/commands/TreeCommand.ts` | 15 | 2 |
| 内核 | `src/commands/TreeRenderer.ts` | 19 | 8 |
| 内核 | `src/commands/UndoCommand.ts` | 13 | 2 |
| 内核 | `src/commands/UndoableEdit.ts` | 4 | 0 |
| 内核 | `src/commands/UngroupCommand.ts` | 14 | 2 |
| 内核 | `src/commands/UngroupEdit.ts` | 10 | 2 |
| 装配处 | `src/io/BrowserLauncher.ts` | 15 | 7 |
| 装配处 | `src/io/CommandFile.ts` | 8 | 2 |
| 装配处 | `src/io/FileDocumentStorage.ts` | 47 | 12 |
| 装配处 | `src/io/LivePreview.ts` | 90 | 40 |
| 装配处 | `src/io/PreviewPage.ts` | 23 | 1 |
| 装配处 | `src/io/PreviewScript.ts` | 130 | 1 |
| 装配处 | `src/io/PreviewSnapshot.ts` | 26 | 12 |
| 装配处 | `src/io/SvgReader.ts` | 132 | 70 |
| 装配处 | `src/io/SvgSerializer.ts` | 33 | 9 |
| 装配处 | `src/io/Translation.ts` | 26 | 10 |
| 装配处 | `src/io/XmlEscaper.ts` | 15 | 4 |
| 装配处 | `src/io/XmlValidator.ts` | 40 | 20 |
| 装配处 | `src/main.ts` | 85 | 16 |
| 内核 | `src/model/Circle.ts` | 27 | 7 |
| 内核 | `src/model/CliShapeInput.ts` | 13 | 7 |
| 内核 | `src/model/DocumentStorage.ts` | 6 | 0 |
| 内核 | `src/model/DocumentView.ts` | 7 | 0 |
| 内核 | `src/model/Ellipse.ts` | 35 | 7 |
| 内核 | `src/model/Group.ts` | 42 | 21 |
| 内核 | `src/model/Line.ts` | 35 | 7 |
| 内核 | `src/model/LoadedDocument.ts` | 5 | 0 |
| 内核 | `src/model/Numbers.ts` | 28 | 8 |
| 内核 | `src/model/Rect.ts` | 37 | 7 |
| 内核 | `src/model/Shape.ts` | 92 | 45 |
| 内核 | `src/model/ShapeFactory.ts` | 49 | 13 |
| 内核 | `src/model/ShapeInput.ts` | 6 | 0 |
| 内核 | `src/model/StructureEditor.ts` | 75 | 34 |
| 内核 | `src/model/SvgDocument.ts` | 114 | 46 |
| 内核 | `src/model/SvgShapeInput.ts` | 12 | 6 |
| 内核 | `src/model/Text.ts` | 28 | 10 |

## Phase 2

| 归属 | 文件 | 非空行 | 圈复杂度 |
| --- | --- | ---: | ---: |
| 插件 | `plugins/box/BoxAttributes.ts` | 18 | 8 |
| 插件 | `plugins/box/BoxProvider.ts` | 25 | 2 |
| 插件 | `plugins/box/BoxShape.ts` | 32 | 19 |
| 插件 | `plugins/box/BoxTypeLabel.ts` | 8 | 2 |
| 插件 | `plugins/box/index.ts` | 13 | 1 |
| 插件 | `plugins/builtin-shapes/index.ts` | 59 | 14 |
| 插件 | `plugins/dir/DirCommand.ts` | 22 | 12 |
| 插件 | `plugins/dir/DirectoryAccess.ts` | 7 | 0 |
| 插件 | `plugins/dir/NodeDirectoryAccess.ts` | 10 | 2 |
| 插件 | `plugins/dir/index.ts` | 8 | 2 |
| 插件 | `plugins/modified-star/ModifiedStar.ts` | 11 | 6 |
| 插件 | `plugins/modified-star/index.ts` | 7 | 1 |
| 插件 | `plugins/stats/StatsCommand.ts` | 26 | 7 |
| 插件 | `plugins/stats/index.ts` | 7 | 2 |
| 装配处 | `scripts/copy-plugin-manifests.mjs` | 8 | 2 |
| 内核 | `src/application/CommandRegistry.ts` | 24 | 8 |
| 内核 | `src/application/EditorApplication.ts` | 12 | 4 |
| 内核 | `src/application/EditorSession.ts` | 68 | 20 |
| 内核 | `src/application/PluginContext.ts` | 22 | 0 |
| 内核 | `src/application/PluginRegistry.ts` | 92 | 40 |
| 装配处 | `src/cli/Cli.ts` | 64 | 26 |
| 装配处 | `src/cli/CliOptions.ts` | 50 | 14 |
| 装配处 | `src/cli/CommandParser.ts` | 44 | 12 |
| 内核 | `src/commands/AddToCommand.ts` | 14 | 2 |
| 内核 | `src/commands/AddToEdit.ts` | 11 | 2 |
| 内核 | `src/commands/BackCommand.ts` | 14 | 2 |
| 内核 | `src/commands/CanvasCommand.ts` | 19 | 4 |
| 内核 | `src/commands/Command.ts` | 6 | 0 |
| 内核 | `src/commands/CommandArguments.ts` | 7 | 3 |
| 内核 | `src/commands/CommandContext.ts` | 14 | 0 |
| 内核 | `src/commands/CreateCommand.ts` | 22 | 3 |
| 内核 | `src/commands/CreateShapeEdit.ts` | 18 | 4 |
| 内核 | `src/commands/DeleteCommand.ts` | 14 | 2 |
| 内核 | `src/commands/DeleteEdit.ts` | 10 | 2 |
| 内核 | `src/commands/FrontCommand.ts` | 14 | 2 |
| 内核 | `src/commands/GroupCommand.ts` | 14 | 2 |
| 内核 | `src/commands/GroupEdit.ts` | 10 | 2 |
| 内核 | `src/commands/HelpCommand.ts` | 41 | 5 |
| 内核 | `src/commands/History.ts` | 39 | 8 |
| 内核 | `src/commands/InitCommand.ts` | 18 | 4 |
| 内核 | `src/commands/MoveCommand.ts` | 15 | 2 |
| 内核 | `src/commands/MoveEdit.ts` | 12 | 2 |
| 内核 | `src/commands/ReadCommand.ts` | 14 | 2 |
| 内核 | `src/commands/RedoCommand.ts` | 13 | 2 |
| 内核 | `src/commands/ReorderEdit.ts` | 11 | 3 |
| 内核 | `src/commands/SaveCommand.ts` | 14 | 2 |
| 内核 | `src/commands/ScaleCommand.ts` | 15 | 2 |
| 内核 | `src/commands/ScaleEdit.ts` | 10 | 2 |
| 内核 | `src/commands/SetCommand.ts` | 15 | 2 |
| 内核 | `src/commands/SetEdit.ts` | 20 | 6 |
| 内核 | `src/commands/ShowCommand.ts` | 24 | 9 |
| 内核 | `src/commands/SnapshotEdit.ts` | 29 | 5 |
| 内核 | `src/commands/TreeCommand.ts` | 18 | 2 |
| 内核 | `src/commands/TreeRenderer.ts` | 25 | 12 |
| 内核 | `src/commands/UndoCommand.ts` | 13 | 2 |
| 内核 | `src/commands/UndoableEdit.ts` | 4 | 0 |
| 内核 | `src/commands/UngroupCommand.ts` | 14 | 2 |
| 内核 | `src/commands/UngroupEdit.ts` | 10 | 2 |
| 装配处 | `src/host/PluginLoader.ts` | 92 | 42 |
| 装配处 | `src/io/BrowserLauncher.ts` | 15 | 7 |
| 装配处 | `src/io/CommandFile.ts` | 8 | 2 |
| 装配处 | `src/io/FileDocumentStorage.ts` | 47 | 12 |
| 装配处 | `src/io/LivePreview.ts` | 90 | 40 |
| 装配处 | `src/io/PreviewPage.ts` | 23 | 1 |
| 装配处 | `src/io/PreviewScript.ts` | 130 | 1 |
| 装配处 | `src/io/PreviewSnapshot.ts` | 26 | 12 |
| 装配处 | `src/io/SvgReader.ts` | 132 | 71 |
| 装配处 | `src/io/SvgSerializer.ts` | 34 | 10 |
| 装配处 | `src/io/Translation.ts` | 26 | 10 |
| 装配处 | `src/io/XmlEscaper.ts` | 15 | 4 |
| 装配处 | `src/io/XmlValidator.ts` | 40 | 20 |
| 装配处 | `src/main.ts` | 106 | 21 |
| 内核 | `src/model/AttributeHandler.ts` | 9 | 0 |
| 内核 | `src/model/Circle.ts` | 27 | 7 |
| 内核 | `src/model/CliShapeInput.ts` | 13 | 7 |
| 内核 | `src/model/DocumentStorage.ts` | 6 | 0 |
| 内核 | `src/model/DocumentView.ts` | 7 | 0 |
| 内核 | `src/model/Ellipse.ts` | 35 | 7 |
| 内核 | `src/model/Group.ts` | 51 | 31 |
| 内核 | `src/model/Line.ts` | 35 | 7 |
| 内核 | `src/model/LoadedDocument.ts` | 5 | 0 |
| 内核 | `src/model/Numbers.ts` | 28 | 8 |
| 内核 | `src/model/Rect.ts` | 37 | 7 |
| 内核 | `src/model/Shape.ts` | 96 | 50 |
| 内核 | `src/model/ShapeFactory.ts` | 30 | 13 |
| 内核 | `src/model/ShapeInput.ts` | 6 | 0 |
| 内核 | `src/model/ShapeProvider.ts` | 10 | 0 |
| 内核 | `src/model/StructureEditor.ts` | 76 | 35 |
| 内核 | `src/model/SvgDocument.ts` | 125 | 51 |
| 内核 | `src/model/SvgShapeInput.ts` | 12 | 6 |
| 内核 | `src/model/Text.ts` | 28 | 10 |
| 内核 | `src/model/TreeDecorator.ts` | 7 | 0 |
