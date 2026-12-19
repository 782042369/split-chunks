export interface FrameworkGroupDefinition {
  /** 分组基础名称，最终会拼接 `vendor_prefix`（如 `react` -> `p-react`）。 */
  name: string
  /** 精确匹配的 npm 包名列表（兼容 scoped 包、pnpm 与嵌套 node_modules）。 */
  packages: readonly string[]
}

export const NODE_MODULES = 'node_modules'
export const NODE_MODULES_RE = /(?:^|[\\/])node_modules[\\/]/
export const VENDOR_PREFIX = 'p-'
export const ASYNC_SUFFIX = ''
/** 单个包独立成 chunk 的默认源码体积阈值（40 KiB，minify + gzip 后约 8~15 KiB）。 */
export const MIN_SIZE = 40 * 1024
/** 单个/分组 chunk 的默认源码体积目标上限（300 KiB），超过时拆分以利于 HTTP/2+ 多路复用。 */
export const MAX_SIZE = 300 * 1024
/** 异步共享小包兜底组的默认最小共享入口/动态路由数。 */
export const MIN_SHARE_COUNT = 2
/** `entriesAware` 子组合并默认阈值（16 KiB 源码），防止产生大量极小碎片 chunk。 */
export const ENTRIES_AWARE_MERGE_THRESHOLD = 16 * 1024
/** 首屏小型第三方依赖兜底 chunk 基础名。 */
export const VENDOR_CHUNK_NAME = 'vendor'
/** 异步共享小型第三方依赖兜底 chunk 基础名。 */
export const ASYNC_VENDOR_CHUNK_NAME = 'vendor-shared'
/** 开启 `inline_chunks: true` 时的默认最大内联体积（10 KiB 源码）。 */
export const INLINE_CHUNKS_MAX_SIZE = 10 * 1024
/** 开启 `inline_chunks: true` 时的默认最大重复体积上限（50 KiB，与 Rolldown 1.5 默认一致）。 */
export const INLINE_CHUNKS_MAX_DUPLICATED_SIZE = 50 * 1024
/** 支持 `codeSplitting.groups[].debugName` 的最低 Rolldown 版本（低于此版本如 Vite 8.0.11 会产生 Invalid key 警告）。 */
export const ROLLDOWN_DEBUG_NAME_MIN_VERSION = '1.2.10'
/** 支持正式版 `codeSplitting.inlineChunks` 的最低 Rolldown 版本。 */
export const ROLLDOWN_INLINE_CHUNKS_MIN_VERSION = '1.5.0'
