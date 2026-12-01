# Lab SVG Outline

在 VS Code 的 Explorer 中给 SVG 文件添加 `[]` 标记。使用文本编辑器打开 SVG，即可从原生 Outline 浏览元素层级。大纲条目使用标签名和源码中的 id，点击后定位到对应的开始标签。

## 安装

在 VS Code 命令面板运行 **Extensions: Install from VSIX…**，选择构建好的 `lab-svg-outline-0.1.0.vsix`。也可以用开发宿主从源码启动。以下命令在仓库根目录运行。

```sh
npm --prefix vscode-extension ci
npm --prefix vscode-extension run build
code --new-window --extensionDevelopmentPath="$PWD/vscode-extension" "$PWD/vscode-extension/demo"
```

如需自行打包，可进入 `vscode-extension` 目录，执行 `npx @vscode/vsce@3 package --allow-missing-repository --skip-license --out dist/lab-svg-outline-0.1.0.vsix`。

## 验证

打开源码仓库中的 `vscode-extension/demo` 目录。检查 `example.svg` 右侧的标记，再与 `notes.txt` 及以 `.svg` 结尾的目录比较。该示例已用工作区设置将 SVG 默认关联到文本编辑器。展开 Outline，点击一个图形，观察光标的位置。修改元素 id，再检查对应条目的名称。在其他工作区，可通过 **Reopen Editor With… → Configure default editor for '*.svg' → Text Editor** 设置关联。

从仓库根目录运行 `npm --prefix vscode-extension test`。仓库中的 `doc/README.md` 包含提供者设计、与 Phase 1 的复用关系及演示记录。
