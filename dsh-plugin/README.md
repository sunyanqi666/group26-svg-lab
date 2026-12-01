# DeepSeek Harness 的 SVG 大纲工具

`dsh-svg-outline` 给智能体提供只读工具 `svg_outline`。传入 SVG 源码后，工具按文档顺序返回每个元素的标签名、层级和可选的 `id`。例如，可以用它核对流程图中的图形是否归在正确的分组下。

## 安装与调用

以下命令从实验仓库根目录执行。宿主使用 Node.js 24.9 或更高版本、npm 和 pnpm，已验证的 dsh 版本为 `0.2.2-rc.5`。

```sh
cd dsh-plugin
npm ci
npm test
npx --yes @deepseek-ai/dsh@0.2.2-rc.5 plugin --profile web add "$PWD"
npx --yes @deepseek-ai/dsh@0.2.2-rc.5 web
```

`npm test` 会先把 TypeScript 编译到 `dist/`。安装命令把当前目录作为本地插件加入 `web` 配置。打开终端显示的 Web 地址，选择已配置的模型，然后发送以下消息。

> 请调用 svg_outline，告诉我 start 在哪个分组里。SVG 源码为 `<svg><g id="flow"><rect id="start"/><text/></g></svg>`。

工具接收 `{"svg":"…"}`，此次调用的结构化结果如下。深度从根元素的 0 开始，`rect#start` 和 `text` 都属于 `g#flow`。

```json
[
  {"tag":"svg","depth":0},
  {"tag":"g","depth":1,"id":"flow"},
  {"tag":"rect","depth":2,"id":"start"},
  {"tag":"text","depth":2}
]
```

带命名空间的根元素须属于 SVG 命名空间，也支持示例中的无命名空间写法。子元素保留标签前缀，文本、注释和 CDATA 跳过。输入上限是 262144 个 UTF-16 码元。XML 不完整、根元素不符、输入类型错误或超长时，宿主返回 `INVALID_ARGS`。

## 实现与验证

`package.json` 的 `dsh.bundle.patch` 指向 `cordis.patch.yml`。宿主按该配置加载包入口，等待 `tools` 服务就绪后调用 `apply(ctx)` 注册工具。`SvgOutline` 使用 saxes 的开始和结束元素事件维护深度，每次调用单独解析一份文档。dsh 的 `defineTool` 定义参数和结构化结果，并把结果渲染为模型可读的 JSON。[官方工具开发指南](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/tool.md)

`npm test` 可在未设置模型密钥时运行。单元测试覆盖嵌套、无 id、命名空间、实体转义、无效输入、大小边界和取消。集成测试创建 Cordis 宿主，加载官方工具注册表和原生执行器，检查成功结果、错误码以及卸载后的注册表。

另在独立的 `svg-lab` 配置中，通过 dsh CLI 安装了本地插件并核对了合成配置。宿主调用 `svg_outline` 得到四个按嵌套顺序排列的元素，传入 `<svg>` 返回了 `INVALID_ARGS`。此次验收直接调用宿主工具，没有发起付费模型请求。
