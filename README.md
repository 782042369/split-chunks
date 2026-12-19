# @xiaowaibuzheng/rolldown-vite-split-chunks

[![npm version](https://img.shields.io/npm/v/@xiaowaibuzheng/rolldown-vite-split-chunks)](https://www.npmjs.com/package/@xiaowaibuzheng/rolldown-vite-split-chunks)
[![license](https://img.shields.io/npm/l/@xiaowaibuzheng/rolldown-vite-split-chunks)](./LICENSE)
[![vite](https://img.shields.io/badge/vite-%3E%3D8.0.0-646cff)](https://vite.dev/)
[![node](https://img.shields.io/node/v/@xiaowaibuzheng/rolldown-vite-split-chunks)](https://nodejs.org/)

面向 **Vite 8（Rolldown）** 的智能分包插件，保持零框架假设、纯通用默认，在**长期强缓存命中率**与 **HTTP/2 & HTTP/3 多路复用**之间取得平衡。

## ✨ 核心特性

- **分层缓存策略**：把中大型第三方包、首屏小依赖、异步共享小依赖与业务入口彻底分层，改一行业务代码不会连带失效第三方缓存。
- **体积与请求数平衡**：默认按 `40 KiB` ~ `300 KiB`（源码体积）控制粒度，既避免小碎包损害 Brotli/Gzip 字典压缩与请求调度，又把超大包拆片以便并行下载与编译。
- **零侵入安全默认值**：
  - 不覆写 Vite 默认的 `preserveEntrySignatures`，避免产生多余空 facade 入口 chunk，并兼容 library 模式与 `inlineChunks`。
  - 默认开启 `strictExecutionOrder: true` + `experimental.onDemandWrapping: true`，仅在真实存在循环依赖的链路上按需包裹，避免全量 ESM wrapping 体积膨胀。
  - 精确解析 Unix/Windows 路径、相对路径、`.pnpm` 与嵌套 `node_modules`，默认保留完整 `@scope/pkg` 包名并清洗非法字符。
- **Rolldown 1.5 & Vite 8 特性可选接入**：支持 `inline_chunks`（`codeSplitting.inlineChunks`）内联极小自动公共 chunk，以及 `chunk_import_map`（`build.chunkImportMap`）消除级联 hash 失效。
- **环境守卫**：在 SSR、library、多输出数组、`iife`/`umd`/`cjs` 或显式 `codeSplitting: false` 时自动跳过。

## 🧱 默认分层策略

按 `priority` 从高到低依次匹配：

| 层级                  |    优先级    | 触发条件                                         | 默认 chunk 名     | 作用                                                       |
| :-------------------- | :----------: | :----------------------------------------------- | :---------------- | :--------------------------------------------------------- |
| `extra_groups`        | `40`（默认） | 用户自定义                                       | 用户指定          | 最高优先级规则（如独立图表库）                             |
| `framework_groups`    |     `30`     | 用户按需传入精确包名                             | `p-<name>`        | 可选合并强耦合核心框架运行时                               |
| `package`             |     `20`     | `node_modules` 且 `>= min_size`（默认 `40 KiB`） | `p-<pkg>`         | 中大型包按包名独立缓存，超过 `max_size` 自动拆片           |
| `initial-vendor`      |     `10`     | `node_modules` 且含 `$initial` tag               | `p-vendor`        | 首屏小依赖与业务入口隔离，发版不连带失效                   |
| `shared-async-vendor` |     `5`      | `node_modules` 且 `minShareCount >= 2`           | `p-vendor-shared` | 多路由共享小包按可达集合复用；独享小包留在路由内零多余请求 |

## 📦 环境要求

- Node.js `>=24`（开发构建若启用严格引擎检查建议使用 `>=24.11.0`）
- Vite `>=8.0.0`（推荐 `^8.4.4`，内置 Rolldown `1.5.x`）
- pnpm `>=10`（本地开发）

## 🔧 安装

```bash
# pnpm
pnpm add -D @xiaowaibuzheng/rolldown-vite-split-chunks

# npm
npm install -D @xiaowaibuzheng/rolldown-vite-split-chunks

# yarn
yarn add -D @xiaowaibuzheng/rolldown-vite-split-chunks
```

## 🚀 使用方式

### 基本配置

```ts
import { splitChunks } from '@xiaowaibuzheng/rolldown-vite-split-chunks'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    splitChunks(),
  ],
})
```

### 进阶配置示例

```ts
import { splitChunks } from '@xiaowaibuzheng/rolldown-vite-split-chunks'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    splitChunks({
      // 可选：按需合并强耦合框架内核，避免内核小包落入 p-vendor
      framework_groups: [
        {
          name: 'react',
          packages: ['react', 'react-dom', 'scheduler']
        },
      ],
      // 可选：高优先级自定义分组
      extra_groups: [
        {
          name: 'p-charts',
          test: /[\\/]node_modules[\\/](?:echarts|zrender)[\\/]/,
        },
      ],
      // 可选：现代浏览器 + HTTP/2+ 下进一步消除级联 hash 失效（确认环境支持 import map 与 CSP）
      chunk_import_map: true,
      // 可选：业务共享碎 chunk 较多时开启（会禁用 onDemandWrapping 并启用全量 strictExecutionOrder）
      // inline_chunks: { max_size: 10 * 1024, max_duplicated_size: 50 * 1024 },
    }),
  ],
})
```

## ⚙️ 配置选项

| 选项                               | 类型                                  | 默认值                                  | 说明                                                                                |
| :--------------------------------- | :------------------------------------ | :-------------------------------------- | :---------------------------------------------------------------------------------- |
| `vendor_prefix`                    | `string`                              | `'p-'`                                  | chunk 名称前缀（前缀为 `vendor-` 等同名形式时兜底组自动去重）                       |
| `async_suffix`                     | `string`                              | `''`                                    | 异步 chunk 后缀；为空时同一包复用稳定 chunk 名                                      |
| `min_size`                         | `number`                              | `40 * 1024`                             | 单包独立成 chunk 的最小源码字节数；设为 `0` 尽量每包独立                            |
| `max_size`                         | `number`                              | `300 * 1024`                            | 分组 chunk 的源码字节数目标上限；设为 `0` 或 `Infinity` 关闭                        |
| `preserve_scoped_name`             | `boolean`                             | `true`                                  | 是否保留完整 scoped 包名（`@vue/runtime-core` → `@vue_runtime-core`）               |
| `min_share_count`                  | `number`                              | `2`                                     | 异步共享小包兜底组的最小共享入口/动态路由数                                         |
| `entries_aware`                    | `boolean`                             | `true`                                  | 异步共享小包兜底组是否按可达路由集合拆分                                            |
| `entries_aware_merge_threshold`    | `number`                              | `16 * 1024`                             | `entries_aware` 子组合并阈值（源码字节数）；设为 `0` 禁用合并                       |
| `vendor_name`                      | `string \| false`                     | `'vendor'`                              | 首屏小型依赖兜底 chunk 基础名；`false` 或空串关闭                                   |
| `async_vendor_name`                | `string \| false`                     | `'vendor-shared'`                       | 异步共享小型依赖兜底 chunk 基础名；`false` 或空串关闭                               |
| `framework_groups`                 | `readonly FrameworkGroupDefinition[]` | `[]`                                    | 按需传入的精确包名框架内核分组（`priority: 30`）                                    |
| `extra_groups`                     | `readonly CodeSplittingGroup[]`       | `[]`                                    | 额外自定义分组（未指定 `priority` 时默认 `40`）                                     |
| `include_dependencies_recursively` | `boolean`                             | `false`                                 | 是否递归吸收命中包的依赖                                                            |
| `strict_execution_order`           | `boolean`                             | `!include_dependencies_recursively`     | 是否保持跨 chunk 严格执行顺序                                                       |
| `on_demand_wrapping`               | `boolean`                             | `strictExecutionOrder && !inlineChunks` | 是否启用 Rolldown `experimental.onDemandWrapping` 按需包裹                          |
| `inline_chunks`                    | `boolean \| InlineChunksConfig`       | `false`                                 | 是否启用 Rolldown 1.5 的 `codeSplitting.inlineChunks`（与 `onDemandWrapping` 互斥） |
| `chunk_import_map`                 | `boolean`                             | `false`                                 | 是否启用 Vite 8 实验性 `build.chunkImportMap`                                       |

`InlineChunksConfig` 字段：

| 字段                  | 类型                   | 默认值      | 说明                                                      |
| :-------------------- | :--------------------- | :---------- | :-------------------------------------------------------- |
| `max_size`            | `number`               | `10 * 1024` | 小型自动公共 chunk 的最大内联体积（源码字节数）；`0` 关闭 |
| `max_duplicated_size` | `number`               | `50 * 1024` | 重复内联总增量上限（源码字节数）                          |
| `exclude`             | `CodeSplittingExclude` | `undefined` | 排除内联的模块匹配器                                      |

## 💡 缓存与 HTTP 复用最佳实践

1. **静态资源缓存头**：对 `dist/assets/*-[hash].*` 设置 `Cache-Control: public, max-age=31536000, immutable`；对 `index.html` 设置 `no-cache`（或短 TTL + ETag）。
2. **源码体积 vs 传输体积**：Rolldown 阈值基于 minify/gzip 之前的源码字节数计算。`40 KiB` ~ `300 KiB` 源码通常对应约 `8 KiB` ~ `80 KiB` gzip，在压缩效率、并发多路复用与失效半径间较为均衡。
3. **慎用全量 `inline_chunks`**：仅在业务代码存在大量极小共享 chunk 且需要压低请求数时开启；开启后会关闭 `onDemandWrapping` 并全量包裹 ESM 模块。
4. **合理评估 `chunk_import_map`**：面向现代浏览器且 CSP 允许 `<script type="importmap">` 时开启，可避免修改底层 chunk（如 `p-vendor`）导致入口 `index-[hash].js` 等上游 chunk 级联失效。

## 🛠 本地开发

```bash
pnpm install
pnpm run lint:check    # 只读 ESLint 检查
pnpm run lint          # 自动修复 ESLint 问题
pnpm run typecheck     # TypeScript 类型检查
pnpm run test:run      # 单次运行单元测试与 Vite 8 集成测试
pnpm run test:coverage # 运行测试并生成覆盖率报告
pnpm run build         # 使用 tsdown 构建 es/ 产物与类型声明
```

## ❓ 常见问题

**Q: 为什么 `node_modules` 里的某些小包没有单独拆成 `p-<pkg>`？**
A: 源码体积低于 `min_size`（默认 `40 KiB`）的包会按用途分流：首屏依赖进入 `p-vendor`（不污染业务入口），多路由共享依赖进入 `p-vendor-shared`，仅单路由使用的小包留在对应路由 chunk 里以减少多余 HTTP 请求。如需尽量每包独立，可将 `min_size` 设为 `0`。

**Q: 为什么在 SSR 或 library 构建模式下插件不生效？**
A: 插件面向浏览器端 ESM 应用构建优化，检测到 SSR、`build.lib`、多输出数组、`iife`/`umd`/`cjs` 格式或显式 `codeSplitting: false` 时会自动跳过，避免破坏导出签名或运行环境。

## 📄 License

[ISC](./LICENSE) © 2025-2026 waibuzheng
