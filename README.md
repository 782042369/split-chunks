# @xiaowaibuzheng/rolldown-vite-split-chunks

面向 Vite 8（Rolldown）的智能分包插件，针对**长期强缓存命中率**与 **HTTP/2 & HTTP/3 链路复用**设计分层拆包策略。

## ✨ 核心特性

- **分层缓存策略**：按变更频率与体积将 `node_modules` 分为：
  1. 自定义高优先级分组（`extra_groups`，默认 `priority: 40`）
  2. 自定义核心框架运行时组（`framework_groups`，可选，`priority: 30`，默认不内置框架名单，按需传入精确包名列表）
  3. 独立中大型包（`priority: 20`，默认 `min_size: 40 KiB`、`max_size: 300 KiB` 源码体积；完整保留 `@scope/pkg` 命名并兼容 `.pnpm`、Windows 与嵌套 `node_modules`）
  4. 首屏小型依赖兜底组（`priority: 10`，`tags: ['$initial']`，默认 `p-vendor`，防止小包掉回业务入口导致每次发版连带缓存失效）
  5. 异步共享小型依赖组（`priority: 5`，`minShareCount: 2` + `entriesAware: true` + `entriesAwareMergeThreshold: 16 KiB`，独享小包留在路由 chunk 中避免多余请求，共享小包按可达集合复用）
- **体积与请求数平衡**：
  - 不覆写 Vite 默认 `preserveEntrySignatures`，消除多余空 facade 入口 chunk
  - 默认开启 `strictExecutionOrder: true` + `experimental.onDemandWrapping: true`，仅在真实存在循环依赖的链路上按需包裹，避免全量 ESM wrapping 体积膨胀
  - 可选 `inline_chunks`（Rolldown 1.5.0 正式 API `codeSplitting.inlineChunks`）内联极小业务公共 chunk，减少碎请求
  - 可选 `chunk_import_map`（Vite 8 实验性 `build.chunkImportMap`）将 chunk 映射外置到 `<script type="importmap">`，消除级联 hash 失效
- **环境安全守卫**：SSR 构建、library 构建、多输出数组、`iife`/`umd`/`cjs` 格式或用户显式关闭 `codeSplitting: false` 时自动跳过。

## 📦 环境要求

- Node.js `>= 20.19.0`（或 `>= 22.12.0`）
- Vite `>= 8.0.0`（推荐 `^8.4.4`，内置 Rolldown `1.5.x`）

## 🔧 安装

```bash
pnpm add -D @xiaowaibuzheng/rolldown-vite-split-chunks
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

### 配置选项

```ts
interface SplitChunksOptions {
  /** chunk 前缀，默认：'p-' */
  vendor_prefix?: string
  /** 异步 chunk 后缀，默认不追加，保证同一包复用稳定 chunk 名 */
  async_suffix?: string
  /** 单包独立 chunk 的最小源码体积阈值，默认：40 * 1024 (40 KiB) */
  min_size?: number
  /** 单包/分组 chunk 的源码体积目标上限，默认：300 * 1024 (300 KiB)；0 或 Infinity 关闭 */
  max_size?: number
  /** 是否保留完整 scoped 包名（如 @vue/runtime-core -> @vue_runtime-core），默认：true */
  preserve_scoped_name?: boolean
  /** 异步共享小包兜底组的最小共享入口/动态路由数，默认：2 */
  min_share_count?: number
  /** 异步共享小包兜底组是否开启 entriesAware，默认：true */
  entries_aware?: boolean
  /** entriesAware 子组合并阈值（源码字节数），默认：16 * 1024 (16 KiB) */
  entries_aware_merge_threshold?: number
  /** 首屏小型依赖兜底 chunk 基础名，默认：'vendor'；false/'' 关闭 */
  vendor_name?: string | false
  /** 异步共享小型依赖兜底 chunk 基础名，默认：'vendor-shared'；false/'' 关闭 */
  async_vendor_name?: string | false
  /** 自定义核心框架内核分组（默认不内置，按需传入精确包名列表，priority: 30） */
  framework_groups?: readonly FrameworkGroupDefinition[]
  /** 额外自定义的高优先级分组（未指定 priority 时默认 40） */
  extra_groups?: readonly CodeSplittingGroup[]
  /** 是否递归吸收命中包的依赖，默认：false */
  include_dependencies_recursively?: boolean
  /** 是否保持严格执行顺序，默认在关闭递归依赖吸收时开启 */
  strict_execution_order?: boolean
  /** 是否启用 experimental.onDemandWrapping，默认在 strictExecutionOrder 且未开启 inline_chunks 时开启 */
  on_demand_wrapping?: boolean
  /** 是否启用 Rolldown 1.5 codeSplitting.inlineChunks，默认：false（与 onDemandWrapping 互斥） */
  inline_chunks?: boolean | {
    max_size?: number
    max_duplicated_size?: number
    exclude?: CodeSplittingExclude
  }
  /** 是否启用 Vite 8 build.chunkImportMap 消除级联 hash 失效，默认：false（实验性） */
  chunk_import_map?: boolean
}
```

### 进阶示例

```ts
splitChunks({
  // 针对 HTTP/2+ 与现代浏览器进一步减少级联缓存失效（确认环境支持 import map 与 CSP 配置）
  chunk_import_map: true,
  // 业务碎模块较多时可开启，注意开启后会自动禁用 onDemandWrapping 并启用全量 strictExecutionOrder
  // inline_chunks: { max_size: 10 * 1024, max_duplicated_size: 50 * 1024 },
  extra_groups: [
    {
      name: 'p-charts',
      test: /[\\/]node_modules[\\/](?:echarts|zrender)[\\/]/,
    },
  ],
})
```

## 💡 缓存与 HTTP 复用建议

1. **静态资源缓存头**：对 `dist/assets/*-[hash].*` 配置 `Cache-Control: public, max-age=31536000, immutable`；对 `index.html` 配置 `no-cache`（或短 TTL + ETag）。
2. **关于 `min_size` / `max_size`**：Rolldown 的体积阈值按 **minify/gzip 之前的原始源码字节数**计算，`40 KiB` ~ `300 KiB` 源码通常对应约 `8 KiB` ~ `80 KiB` gzip，在 Brotli/Gzip 字典压缩效率、并行多路复用与单包失效半径之间最均衡。
3. **关于 `chunk_import_map`**：当依赖更新频繁且项目面向现代浏览器时开启，可避免修改一个底层 chunk（如 `p-vendor`）导致入口 `index-[hash].js` 等上游 chunk 跟着失效。

## 📄 License

ISC
