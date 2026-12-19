import type { ConfigEnv, Plugin, UserConfig } from 'vite'

import type { FrameworkGroupDefinition } from './constants'
import type {
  ChunkingContext,
  CodeSplittingExclude,
  CodeSplittingGroup,
  CodeSplittingOptions,
  InlineChunksOptions,
} from './type'
import assert from 'node:assert'

import { createLogger, rolldownVersion } from 'vite'

import {
  ASYNC_SUFFIX,
  ASYNC_VENDOR_CHUNK_NAME,
  ENTRIES_AWARE_MERGE_THRESHOLD,
  INLINE_CHUNKS_MAX_DUPLICATED_SIZE,
  INLINE_CHUNKS_MAX_SIZE,
  MAX_SIZE,
  MIN_SHARE_COUNT,
  MIN_SIZE,
  NODE_MODULES_RE,
  ROLLDOWN_DEBUG_NAME_MIN_VERSION,
  ROLLDOWN_INLINE_CHUNKS_MIN_VERSION,
  VENDOR_CHUNK_NAME,
  VENDOR_PREFIX,
} from './constants'
import { staticImportedScan } from './staticImportScan.js'
import { extractPackageName, isVersionAtLeast, nodeName, sanitizeChunkName } from './utils'

export type { FrameworkGroupDefinition } from './constants'
export type {
  ChunkingContext,
  CodeSplittingExclude,
  CodeSplittingGroup,
  CodeSplittingOptions,
  GetModuleInfo,
  InlineChunksOptions,
  ModuleInfo,
} from './type'

const logger = createLogger()

const NON_SPLITTING_FORMATS = new Set(['iife', 'umd', 'cjs'])
const TRAILING_SEPARATOR_RE = /[-_./]+$/

const PRIORITY_EXTRA_DEFAULT = 40
const PRIORITY_FRAMEWORK = 30
const PRIORITY_PACKAGE = 20
const PRIORITY_INITIAL_VENDOR = 10
const PRIORITY_SHARED_ASYNC_VENDOR = 5

type Nullable<T = void> = T | undefined | null | void
type ManualChunksOption = (id: string, context: ChunkingContext) => Nullable<string>

export interface InlineChunksConfig {
  /** 小型自动公共 chunk 的最大内联体积（源码字节数），设为 0 关闭。默认：10 KiB。 */
  max_size?: number
  /** 重复内联总增量上限（源码字节数），默认：50 KiB（与 Rolldown 1.5 默认一致）。 */
  max_duplicated_size?: number
  /** 排除内联的模块匹配器。 */
  exclude?: CodeSplittingExclude
}

export interface SplitChunksOptions {
  /** chunk 前缀，默认：`p-`。 */
  vendor_prefix?: string
  /** 异步 chunk 后缀，默认不追加，保证同一个包复用同一个稳定 chunk 名。 */
  async_suffix?: string
  /** 单个包独立成 chunk 的最小源码体积阈值，默认：40 KiB；设为 0 可强制每个包尽量独立。 */
  min_size?: number
  /** 单个/分组 chunk 的源码体积目标上限，默认：300 KiB；设为 0 或 `Infinity` 关闭上限拆分。 */
  max_size?: number
  /** 是否保留完整 scoped 包名（如 `@vue/runtime-core` -> `@vue_runtime-core`），默认：true。 */
  preserve_scoped_name?: boolean
  /** 异步共享小型依赖兜底组的最小共享入口/动态路由数，默认：2。 */
  min_share_count?: number
  /** 异步共享小型依赖兜底组是否按入口/路由可达集合拆分，默认：true。 */
  entries_aware?: boolean
  /** `entries_aware` 子组合并阈值（源码字节数），默认：16 KiB；设为 0 禁用合并。 */
  entries_aware_merge_threshold?: number
  /** 首屏小型 `node_modules` 兜底 chunk 基础名，默认：`vendor`；设为 `false` 或空串关闭。 */
  vendor_name?: string | false
  /** 异步共享小型 `node_modules` 兜底 chunk 基础名，默认：`vendor-shared`；设为 `false` 或空串关闭。 */
  async_vendor_name?: string | false
  /** 自定义核心框架运行时分组（默认不内置，按需传入精确包名列表，`priority: 30`）。 */
  framework_groups?: readonly FrameworkGroupDefinition[]
  /** 额外自定义的高优先级分组（未显式指定 `priority` 时默认 40）。 */
  extra_groups?: readonly CodeSplittingGroup[]
  /** 是否递归吸收命中包的依赖，默认关闭，避免无关大包互相吞并共享小依赖。 */
  include_dependencies_recursively?: boolean
  /** 是否保持严格执行顺序，默认在关闭递归依赖吸收时开启。 */
  strict_execution_order?: boolean
  /** 是否启用 Rolldown `experimental.onDemandWrapping`，在 `strictExecutionOrder` 且未开启 `inline_chunks` 时默认开启。 */
  on_demand_wrapping?: boolean
  /** 是否启用 Rolldown 1.5 的 `codeSplitting.inlineChunks` 内联极小自动公共 chunk，默认关闭。 */
  inline_chunks?: boolean | InlineChunksConfig
  /** 是否启用 Vite 8 实验性 `build.chunkImportMap` 以消除级联 hash 失效，默认关闭。 */
  chunk_import_map?: boolean
}

interface NormalizedOptions {
  vendorPrefix: string
  asyncSuffix: string
  minSize: number
  maxSize: number
  preserveScopedName: boolean
  minShareCount: number
  entriesAware: boolean
  entriesAwareMergeThreshold: number
  vendorChunkName?: string
  asyncVendorChunkName?: string
  frameworkGroups: readonly FrameworkGroupDefinition[]
  extraGroups: readonly CodeSplittingGroup[]
  includeDependenciesRecursively: boolean
  strictExecutionOrder: boolean
  onDemandWrapping: boolean
  inlineChunks?: InlineChunksOptions
  chunkImportMap: boolean
}

/**
 * 解析兜底 vendor chunk 名称，避免 `vendor-` 前缀与默认 `vendor` 名称重复拼接。
 * @param prefix 配置的 chunk 前缀。
 * @param customName 用户自定义基础名，`false` 或空串表示关闭该兜底组。
 * @param defaultName 默认基础名。
 * @returns 最终 chunk 名称；关闭该组时返回 `undefined`。
 */
function resolveVendorChunkName(
  prefix: string,
  customName: string | false | undefined,
  defaultName: string,
): string | undefined {
  if (customName === false) {
    return undefined
  }
  if (customName !== undefined) {
    const trimmed = customName.trim()
    return trimmed
      ? `${prefix}${sanitizeChunkName(trimmed)}`
      : undefined
  }

  const normalizedPrefix = prefix.replace(TRAILING_SEPARATOR_RE, '')
  if (normalizedPrefix === VENDOR_CHUNK_NAME) {
    return defaultName
  }
  return `${prefix}${defaultName}`
}

/**
 * 规范化 Rolldown `inlineChunks` 选项。
 * @param option 用户传入的 `inline_chunks` 配置。
 * @returns 启用时返回 Rolldown `InlineChunksOptions`，关闭或 `max_size <= 0` 时返回 `undefined`。
 */
function resolveInlineChunks(option: SplitChunksOptions['inline_chunks']): InlineChunksOptions | undefined {
  if (!option) {
    return undefined
  }

  const maxSize = option === true
    ? INLINE_CHUNKS_MAX_SIZE
    : (option.max_size ?? INLINE_CHUNKS_MAX_SIZE)

  if (maxSize <= 0) {
    return undefined
  }

  const maxDuplicatedSize = option === true
    ? INLINE_CHUNKS_MAX_DUPLICATED_SIZE
    : (option.max_duplicated_size ?? INLINE_CHUNKS_MAX_DUPLICATED_SIZE)

  return {
    maxSize,
    maxDuplicatedSize: Math.max(0, maxDuplicatedSize),
    ...(option !== true && option.exclude !== undefined
      ? { exclude: option.exclude }
      : {}),
  }
}

/**
 * 合并用户选项与默认值，生成内部统一配置对象。
 * @param options 用户传入的插件配置。
 * @returns 规范化后的完整内部配置。
 */
function resolveOptions(options: SplitChunksOptions = {}): NormalizedOptions {
  const vendorPrefix = options.vendor_prefix ?? VENDOR_PREFIX
  const includeDependenciesRecursively = options.include_dependencies_recursively ?? false
  const minSize = Math.max(0, options.min_size ?? MIN_SIZE)
  const rawMaxSize = options.max_size ?? MAX_SIZE
  const maxSize = rawMaxSize <= 0
    ? Number.POSITIVE_INFINITY
    : Math.max(rawMaxSize, minSize)
  const inlineChunks = resolveInlineChunks(options.inline_chunks)
  const strictExecutionOrder = inlineChunks
    ? (options.strict_execution_order ?? true)
    : (options.strict_execution_order ?? !includeDependenciesRecursively)
  const onDemandWrapping = options.on_demand_wrapping
    ?? (strictExecutionOrder && !inlineChunks)

  const frameworkGroups = options.framework_groups ?? []

  return {
    vendorPrefix,
    asyncSuffix: options.async_suffix ?? ASYNC_SUFFIX,
    minSize,
    maxSize,
    preserveScopedName: options.preserve_scoped_name ?? true,
    minShareCount: Math.max(1, Math.floor(options.min_share_count ?? MIN_SHARE_COUNT)),
    entriesAware: options.entries_aware ?? true,
    entriesAwareMergeThreshold: Math.max(0, options.entries_aware_merge_threshold ?? ENTRIES_AWARE_MERGE_THRESHOLD),
    vendorChunkName: resolveVendorChunkName(vendorPrefix, options.vendor_name, VENDOR_CHUNK_NAME),
    asyncVendorChunkName: resolveVendorChunkName(vendorPrefix, options.async_vendor_name, ASYNC_VENDOR_CHUNK_NAME),
    frameworkGroups,
    extraGroups: options.extra_groups ?? [],
    includeDependenciesRecursively,
    strictExecutionOrder,
    onDemandWrapping,
    inlineChunks,
    chunkImportMap: options.chunk_import_map ?? false,
  }
}

/**
 * 包装自定义分割配置函数，增加类型安全与错误隔离。
 * @param manualChunks 原始分包命名回调函数。
 * @returns 捕获异常并输出错误日志的安全包装函数。
 */
function wrapCustomSplitConfig(manualChunks: ManualChunksOption): ManualChunksOption {
  assert(typeof manualChunks === 'function', 'manualChunks must be a function')
  return (moduleId: string, { getModuleInfo }: ChunkingContext) => {
    try {
      return manualChunks(moduleId, { getModuleInfo })
    }
    catch (error: unknown) {
      const message = error instanceof Error
        ? error.message
        : String(error)
      logger?.error(`Error in manualChunks for ${moduleId}: ${message}`)
      return undefined
    }
  }
}

/**
 * 生成按 npm 包名拆分的 `name` 回调函数。
 * @param options 规范化后的插件配置。
 * @param staticImportCache 单次构建内复用的静态可达性缓存。
 * @returns 供 Rolldown `codeSplitting.groups[].name` 调用的命名函数。
 */
function generateManualChunks(
  options: NormalizedOptions,
  staticImportCache: Map<string, boolean>,
): ManualChunksOption {
  return wrapCustomSplitConfig(
    (id: string, { getModuleInfo }: ChunkingContext): Nullable<string> => {
      if (!NODE_MODULES_RE.test(id)) {
        return undefined
      }

      const name = nodeName(id, { preserveScopedName: options.preserveScopedName })
      if (!name) {
        return null
      }

      if (!options.asyncSuffix) {
        return `${options.vendorPrefix}${name}`
      }

      const isStaticImport = staticImportedScan(
        id,
        getModuleInfo,
        staticImportCache,
      )
      return `${options.vendorPrefix}${name}${isStaticImport ? '' : options.asyncSuffix}`
    },
  )
}

/**
 * 构建精确按包名匹配的核心框架运行时分组。
 * @param options 规范化后的插件配置。
 * @param supportsDebugName 当前 Rolldown 版本是否支持 `groups[].debugName`。
 * @returns 供 Rolldown 使用的核心框架 `CodeSplittingGroup` 数组。
 */
function buildFrameworkGroups(
  options: NormalizedOptions,
  supportsDebugName: boolean,
): CodeSplittingGroup[] {
  return options.frameworkGroups
    .filter(group => group.packages.length > 0)
    .map((group) => {
      const packageSet = new Set(group.packages)
      const chunkBaseName = sanitizeChunkName(group.name)
      return {
        ...(supportsDebugName
          ? { debugName: `split-chunks:framework-${chunkBaseName}` }
          : {}),
        name: `${options.vendorPrefix}${chunkBaseName}`,
        priority: PRIORITY_FRAMEWORK,
        test: (id: string) => {
          const pkgName = extractPackageName(id)
          return pkgName !== undefined && packageSet.has(pkgName)
        },
      }
    })
}

/**
 * 按优先级从高到低组装完整的 Rolldown `codeSplitting.groups` 列表。
 * @param options 规范化后的插件配置。
 * @param manualChunks 按包名拆分的命名回调函数。
 * @param supportsDebugName 当前 Rolldown 版本是否支持 `groups[].debugName`。
 * @returns 完整的分组配置数组。
 */
function buildGroups(
  options: NormalizedOptions,
  manualChunks: ManualChunksOption,
  supportsDebugName: boolean,
): CodeSplittingGroup[] {
  const maxSizeField = Number.isFinite(options.maxSize)
    ? { maxSize: options.maxSize }
    : {}
  const debugNameField = (label: string) => (supportsDebugName
    ? { debugName: label }
    : {})
  const groups: CodeSplittingGroup[] = []

  for (const [index, group] of options.extraGroups.entries()) {
    groups.push({
      ...group,
      ...(group.debugName === undefined
        ? debugNameField(`split-chunks:extra-${index}`)
        : {}),
      priority: group.priority ?? PRIORITY_EXTRA_DEFAULT,
    })
  }

  groups.push(...buildFrameworkGroups(options, supportsDebugName))

  groups.push({
    ...debugNameField('split-chunks:package'),
    test: NODE_MODULES_RE,
    minSize: options.minSize,
    ...maxSizeField,
    priority: PRIORITY_PACKAGE,
    name(moduleId, ctx) {
      return manualChunks(moduleId, {
        getModuleInfo: id => ctx.getModuleInfo(id),
      })
    },
  })

  if (options.vendorChunkName) {
    groups.push({
      ...debugNameField('split-chunks:initial-vendor'),
      test: NODE_MODULES_RE,
      tags: ['$initial'],
      ...maxSizeField,
      priority: PRIORITY_INITIAL_VENDOR,
      name: options.vendorChunkName,
    })
  }

  if (options.asyncVendorChunkName) {
    groups.push({
      ...debugNameField('split-chunks:shared-async-vendor'),
      test: NODE_MODULES_RE,
      minShareCount: options.minShareCount,
      entriesAware: options.entriesAware,
      ...(options.entriesAware
        ? { entriesAwareMergeThreshold: options.entriesAwareMergeThreshold }
        : {}),
      ...maxSizeField,
      priority: PRIORITY_SHARED_ASYNC_VENDOR,
      name: options.asyncVendorChunkName,
    })
  }

  return groups
}

/**
 * 判断当前 Vite 构建环境是否应跳过浏览器缓存拆包配置。
 * @param userConfig 当前 Vite 用户配置。
 * @param env 当前 Vite 配置环境信息。
 * @returns 在 SSR、lib、多输出数组、非 ESM 或显式关闭 `codeSplitting` 时返回 `true`。
 */
function shouldSkipSplitting(userConfig?: UserConfig, env?: ConfigEnv): boolean {
  if (env?.isSsrBuild || userConfig?.build?.ssr || userConfig?.build?.lib) {
    return true
  }

  const output = userConfig?.build?.rolldownOptions?.output
  if (Array.isArray(output)) {
    return true
  }

  if (!output) {
    return false
  }

  if (output.codeSplitting === false) {
    return true
  }

  if (output.format && NON_SPLITTING_FORMATS.has(output.format)) {
    return true
  }

  return false
}

/**
 * 创建面向 Vite 8（Rolldown）的智能分包插件，优化长期强缓存与 HTTP 链路复用。
 * @param options 可选的分包配置项。
 * @returns 可直接加入 Vite `plugins` 数组的插件实例。
 */
export function splitChunks(options?: SplitChunksOptions): Plugin {
  const staticImportCache = new Map<string, boolean>()

  return {
    name: 'rolldown-vite-plugin-chunk-split',
    apply: 'build',
    buildStart() {
      staticImportCache.clear()
    },
    async config(userConfig?: UserConfig, env?: ConfigEnv) {
      try {
        if (shouldSkipSplitting(userConfig, env)) {
          return undefined
        }

        const resolvedOptions = resolveOptions(options)
        const manualChunks = generateManualChunks(resolvedOptions, staticImportCache)
        const userRolldown = userConfig?.build?.rolldownOptions
        const userOutput = Array.isArray(userRolldown?.output)
          ? undefined
          : userRolldown?.output
        const userPreserveEntrySignatures = userRolldown?.preserveEntrySignatures
        const userOnDemandWrapping = userRolldown?.experimental?.onDemandWrapping
        const userStrictExecutionOrder = userOutput?.strictExecutionOrder

        if (!resolvedOptions.includeDependenciesRecursively && userPreserveEntrySignatures === 'exports-only') {
          logger?.warn(
            'preserveEntrySignatures: "exports-only" is incompatible with include_dependencies_recursively: false in Rolldown. Consider removing it or setting include_dependencies_recursively: true.',
          )
        }

        const supportsDebugName = isVersionAtLeast(rolldownVersion, ROLLDOWN_DEBUG_NAME_MIN_VERSION)
        const supportsInlineChunks = isVersionAtLeast(rolldownVersion, ROLLDOWN_INLINE_CHUNKS_MIN_VERSION)

        let effectiveInlineChunks = resolvedOptions.inlineChunks
        if (effectiveInlineChunks) {
          if (!supportsInlineChunks) {
            logger?.warn(
              `inline_chunks requires Rolldown >= ${ROLLDOWN_INLINE_CHUNKS_MIN_VERSION}, got ${JSON.stringify(rolldownVersion)}. Skipping inlineChunks.`,
            )
            effectiveInlineChunks = undefined
          }
          else if (userStrictExecutionOrder === false) {
            logger?.warn(
              'inline_chunks requires strictExecutionOrder: true. Skipping inlineChunks because output.strictExecutionOrder is explicitly false.',
            )
            effectiveInlineChunks = undefined
          }
          else if (userOnDemandWrapping === true) {
            logger?.warn(
              'inline_chunks cannot be combined with experimental.onDemandWrapping: true. Skipping inlineChunks.',
            )
            effectiveInlineChunks = undefined
          }
          else if (
            userPreserveEntrySignatures !== undefined
            && userPreserveEntrySignatures !== false
            && userPreserveEntrySignatures !== 'exports-only'
          ) {
            logger?.warn(
              `inline_chunks requires preserveEntrySignatures to be false or "exports-only", got ${JSON.stringify(userPreserveEntrySignatures)}. Skipping inlineChunks.`,
            )
            effectiveInlineChunks = undefined
          }
        }

        const effectiveStrictExecutionOrder = userStrictExecutionOrder !== undefined
          ? userStrictExecutionOrder
          : resolvedOptions.strictExecutionOrder

        const shouldEnableOnDemandWrapping = resolvedOptions.onDemandWrapping
          && effectiveStrictExecutionOrder
          && !effectiveInlineChunks
          && userOnDemandWrapping === undefined

        const codeSplitting: CodeSplittingOptions = {
          includeDependenciesRecursively: resolvedOptions.includeDependenciesRecursively,
          ...(effectiveInlineChunks
            ? { inlineChunks: effectiveInlineChunks }
            : {}),
          groups: buildGroups(resolvedOptions, manualChunks, supportsDebugName),
        }

        const shouldEnableChunkImportMap = resolvedOptions.chunkImportMap
          && userConfig?.build?.chunkImportMap === undefined

        return {
          build: {
            ...(shouldEnableChunkImportMap
              ? { chunkImportMap: true }
              : {}),
            rolldownOptions: {
              ...(shouldEnableOnDemandWrapping
                ? {
                    experimental: { onDemandWrapping: true },
                  }
                : {}),
              output: {
                ...(effectiveStrictExecutionOrder && userStrictExecutionOrder === undefined
                  ? { strictExecutionOrder: true }
                  : {}),
                codeSplitting,
              },
            },
          },
        }
      }
      catch (error: unknown) {
        const message = error instanceof Error
          ? error.message
          : String(error)
        logger?.error(`Failed to initialize splitChunks plugin: ${message}`)
        throw error
      }
    },
  }
}
