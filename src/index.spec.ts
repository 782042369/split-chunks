import type { ConfigEnv, UserConfig } from 'vite'

import type { ModuleInfo } from './type'

import { describe, expect, it, vi } from 'vitest'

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
  VENDOR_CHUNK_NAME,
  VENDOR_PREFIX,
} from './constants/index'
import { splitChunks } from './index'

function callConfig(plugin: ReturnType<typeof splitChunks>, userConfig: UserConfig = {}, env: Partial<ConfigEnv> = { command: 'build', mode: 'production' }) {
  const hook = plugin.config
  if (typeof hook !== 'function') {
    throw new TypeError('config hook is missing')
  }
  return hook.call({} as never, userConfig, env as ConfigEnv)
}

function getGroups(config: Awaited<ReturnType<typeof callConfig>>) {
  const cs = config?.build?.rolldownOptions?.output && !Array.isArray(config.build.rolldownOptions.output)
    ? config.build.rolldownOptions.output.codeSplitting
    : undefined
  if (!cs || typeof cs === 'boolean') {
    return []
  }
  return cs.groups ?? []
}

function getPackageGroup(config: Awaited<ReturnType<typeof callConfig>>) {
  return getGroups(config).find(g => g.debugName === 'split-chunks:package')
}

function mockModuleInfo(overrides: Partial<ModuleInfo> = {}): ModuleInfo {
  return { importers: [], isEntry: false, ...overrides } as ModuleInfo
}

describe('splitChunks plugin', () => {
  it('应该创建一个有效的 Vite 插件', () => {
    const plugin = splitChunks()

    expect(plugin).toBeDefined()
    expect(plugin.name).toBe('rolldown-vite-plugin-chunk-split')
    expect(plugin.apply).toBe('build')
    expect(typeof plugin.config).toBe('function')
    expect(typeof plugin.buildStart).toBe('function')
  })

  it('应该生成面向缓存与 HTTP 链路复用的默认分层配置', async () => {
    const plugin = splitChunks()
    const config = await callConfig(plugin)
    const rolldown = config?.build?.rolldownOptions
    const output = rolldown?.output && !Array.isArray(rolldown.output)
      ? rolldown.output
      : undefined
    const cs = output?.codeSplitting && typeof output.codeSplitting === 'object'
      ? output.codeSplitting
      : undefined

    // 不覆写 Vite 默认的 preserveEntrySignatures
    expect(rolldown?.preserveEntrySignatures).toBeUndefined()
    // 严格执行顺序 + 按需包裹，避免全量 ESM wrapping 体积膨胀
    expect(output?.strictExecutionOrder).toBe(true)
    expect(rolldown?.experimental?.onDemandWrapping).toBe(true)
    expect(config?.build?.chunkImportMap).toBeUndefined()
    expect(cs?.includeDependenciesRecursively).toBe(false)
    expect(cs?.inlineChunks).toBeUndefined()

    const groups = cs?.groups ?? []
    expect(groups.map(g => g.debugName)).toEqual([
      'split-chunks:package',
      'split-chunks:initial-vendor',
      'split-chunks:shared-async-vendor',
    ])

    const pkgGroup = groups.find(g => g.debugName === 'split-chunks:package')
    expect(pkgGroup?.test).toBe(NODE_MODULES_RE)
    expect(pkgGroup?.minSize).toBe(MIN_SIZE)
    expect(pkgGroup?.maxSize).toBe(MAX_SIZE)
    expect(pkgGroup?.priority).toBe(20)

    const initialGroup = groups.find(g => g.debugName === 'split-chunks:initial-vendor')
    expect(initialGroup?.name).toBe(`${VENDOR_PREFIX}${VENDOR_CHUNK_NAME}`)
    expect(initialGroup?.tags).toEqual(['$initial'])
    expect(initialGroup?.maxSize).toBe(MAX_SIZE)
    expect(initialGroup?.priority).toBe(10)

    const sharedGroup = groups.find(g => g.debugName === 'split-chunks:shared-async-vendor')
    expect(sharedGroup?.name).toBe(`${VENDOR_PREFIX}${ASYNC_VENDOR_CHUNK_NAME}`)
    expect(sharedGroup?.minShareCount).toBe(MIN_SHARE_COUNT)
    expect(sharedGroup?.entriesAware).toBe(true)
    expect(sharedGroup?.entriesAwareMergeThreshold).toBe(ENTRIES_AWARE_MERGE_THRESHOLD)
    expect(sharedGroup?.maxSize).toBe(MAX_SIZE)
    expect(sharedGroup?.priority).toBe(5)
  })

  it('应该精确匹配自定义 framework_groups 而不误吞邻近包', async () => {
    const config = await callConfig(splitChunks({
      framework_groups: [
        {
          name: 'react',
          packages: ['react', 'react-dom', 'scheduler'],
        },
        {
          name: 'vue',
          packages: [
            'vue',
            '@vue/runtime-core',
            '@vue/runtime-dom',
            '@vue/reactivity',
            '@vue/shared',
            'vue-demi',
          ],
        },
      ],
    }))
    const groups = getGroups(config)
    const reactGroup = groups.find(g => g.debugName === 'split-chunks:framework-react')
    const vueGroup = groups.find(g => g.debugName === 'split-chunks:framework-vue')
    const reactTest = reactGroup?.test as (id: string) => boolean
    const vueTest = vueGroup?.test as (id: string) => boolean

    expect(reactTest('/proj/node_modules/react/index.js')).toBe(true)
    expect(reactTest('/proj/node_modules/react-dom/client.js')).toBe(true)
    expect(reactTest('/proj/node_modules/scheduler/index.js')).toBe(true)
    expect(reactTest('/proj/node_modules/react-router/index.js')).toBe(false)
    expect(reactTest('/proj/node_modules/react/node_modules/other/index.js')).toBe(false)

    expect(vueTest('/proj/node_modules/vue/dist/vue.runtime.esm-bundler.js')).toBe(true)
    expect(vueTest('/proj/node_modules/.pnpm/@vue+reactivity@3.5.0/node_modules/@vue/reactivity/index.js')).toBe(true)
    expect(vueTest('/proj/node_modules/@vue/compiler-sfc/dist/index.js')).toBe(false)
    expect(vueTest('/proj/node_modules/vue-router/dist/index.mjs')).toBe(false)
  })

  it('应该支持自定义 vendor_prefix 并避免出现 vendor-vendor 重复命名', async () => {
    const config = await callConfig(splitChunks({ vendor_prefix: 'vendor-' }))
    const groups = getGroups(config)
    const pkgGroup = getPackageGroup(config)
    const nameFn = pkgGroup?.name as (id: string, ctx: { getModuleInfo: (id: string) => ModuleInfo | null }) => string | null | undefined

    expect(nameFn('/path/to/node_modules/axios/index.js', {
      getModuleInfo: vi.fn(() => mockModuleInfo({ isEntry: true })),
    })).toBe('vendor-axios')
    expect(groups.find(g => g.debugName === 'split-chunks:initial-vendor')?.name).toBe('vendor')
    expect(groups.find(g => g.debugName === 'split-chunks:shared-async-vendor')?.name).toBe('vendor-shared')
  })

  it('应该支持自定义 async_suffix 与 staticImportedScan 判定', async () => {
    const config = await callConfig(splitChunks({ async_suffix: '.async' }))
    const nameFn = getPackageGroup(config)?.name as (id: string, ctx: { getModuleInfo: (id: string) => ModuleInfo | null }) => string | null | undefined

    const modules = new Map<string, ModuleInfo>([
      [
        '/entry.js',
        mockModuleInfo({ isEntry: true }),
      ],
      [
        '/path/to/node_modules/axios/index.js',
        mockModuleInfo({
          importers: ['/entry.js'],
        }),
      ],
      [
        '/path/to/node_modules/echarts/index.js',
        mockModuleInfo({ importers: [] }),
      ],
    ])
    const getModuleInfo = (id: string) => modules.get(id) ?? null

    expect(nameFn('/path/to/node_modules/axios/index.js', { getModuleInfo })).toBe(`${VENDOR_PREFIX}axios`)
    expect(nameFn('/path/to/node_modules/echarts/index.js', { getModuleInfo })).toBe(`${VENDOR_PREFIX}echarts.async`)
  })

  it('应该在 buildStart 时清空 staticImportCache', async () => {
    const plugin = splitChunks({ async_suffix: '.async' })
    const config = await callConfig(plugin)
    const nameFn = getPackageGroup(config)?.name as (id: string, ctx: { getModuleInfo: (id: string) => ModuleInfo | null }) => string | null | undefined

    const getDynamic = vi.fn(() => mockModuleInfo({ importers: [], isEntry: false }))
    expect(nameFn('/path/to/node_modules/foo/index.js', { getModuleInfo: getDynamic })).toBe(`${VENDOR_PREFIX}foo.async`)

    // 清空缓存后，同一 id 应按新模块图重新计算
    ;(plugin.buildStart as () => void).call({} as never)
    const getStatic = vi.fn(() => mockModuleInfo({ importers: [], isEntry: true }))
    expect(nameFn('/path/to/node_modules/foo/index.js', { getModuleInfo: getStatic })).toBe(`${VENDOR_PREFIX}foo`)
    expect(getStatic).toHaveBeenCalledTimes(1)
  })

  it('应该支持自定义 min_size / max_size 以及 max_size <= 0 关闭上限', async () => {
    const cfg1 = await callConfig(splitChunks({ min_size: 0, max_size: 0 }))
    expect(getPackageGroup(cfg1)?.minSize).toBe(0)
    expect(getPackageGroup(cfg1)?.maxSize).toBeUndefined()

    // min_size 大于默认 max_size 时自动抬升 max_size，防止配置自相矛盾
    const cfg2 = await callConfig(splitChunks({ min_size: 500 * 1024 }))
    expect(getPackageGroup(cfg2)?.minSize).toBe(500 * 1024)
    expect(getPackageGroup(cfg2)?.maxSize).toBe(500 * 1024)
  })

  it('应该允许恢复 Rolldown 默认递归依赖吸收策略并默认关闭 strictExecutionOrder/onDemandWrapping', async () => {
    const config = await callConfig(splitChunks({ include_dependencies_recursively: true }))
    const rolldown = config?.build?.rolldownOptions
    const output = rolldown?.output && !Array.isArray(rolldown.output)
      ? rolldown.output
      : undefined
    const cs = output?.codeSplitting && typeof output.codeSplitting === 'object'
      ? output.codeSplitting
      : undefined

    expect(rolldown?.preserveEntrySignatures).toBeUndefined()
    expect(rolldown?.experimental?.onDemandWrapping).toBeUndefined()
    expect(output?.strictExecutionOrder).toBeUndefined()
    expect(cs?.includeDependenciesRecursively).toBe(true)
  })

  it('应该完整处理 node_modules、.pnpm 与 scoped 包，并对无法识别包名的模块返回 null', async () => {
    const config = await callConfig(splitChunks())
    const nameFn = getPackageGroup(config)?.name as (id: string, ctx: { getModuleInfo: (id: string) => ModuleInfo | null }) => string | null | undefined
    const ctx = {
      getModuleInfo: vi.fn(() => mockModuleInfo({ isEntry: true })),
    }

    expect(nameFn('/path/to/node_modules/react/index.js', ctx)).toBe(`${VENDOR_PREFIX}react${ASYNC_SUFFIX}`)
    expect(nameFn('/path/to/node_modules/.pnpm/react@18.0.0/node_modules/react/index.js', ctx)).toBe(`${VENDOR_PREFIX}react`)
    expect(nameFn('/path/to/node_modules/@babel/core/lib/index.js', ctx)).toBe(`${VENDOR_PREFIX}@babel_core`)
    expect(nameFn('/path/to/node_modules/.pnpm/foo.js', ctx)).toBeNull()
    expect(nameFn('/path/to/src/index.js', ctx)).toBeUndefined()
  })

  it('应该支持关闭兜底组以及传入自定义高优先级 extra_groups', async () => {
    const config = await callConfig(splitChunks({
      vendor_name: false,
      async_vendor_name: '',
      extra_groups: [
        { name: 'charts', test: /echarts/ },
      ],
    }))
    const groups = getGroups(config)

    expect(groups.map(g => g.debugName)).toEqual([
      'split-chunks:extra-0',
      'split-chunks:package',
    ])
    expect(groups[0].priority).toBe(40)
  })

  it('应该支持开启 inline_chunks 并自动关闭 onDemandWrapping', async () => {
    const config = await callConfig(splitChunks({ inline_chunks: true }))
    const rolldown = config?.build?.rolldownOptions
    const output = rolldown?.output && !Array.isArray(rolldown.output)
      ? rolldown.output
      : undefined
    const cs = output?.codeSplitting && typeof output.codeSplitting === 'object'
      ? output.codeSplitting
      : undefined

    expect(rolldown?.experimental?.onDemandWrapping).toBeUndefined()
    expect(output?.strictExecutionOrder).toBe(true)
    expect(cs?.inlineChunks).toEqual({
      maxSize: INLINE_CHUNKS_MAX_SIZE,
      maxDuplicatedSize: INLINE_CHUNKS_MAX_DUPLICATED_SIZE,
    })
  })

  it('应该支持开启 chunk_import_map', async () => {
    const config = await callConfig(splitChunks({ chunk_import_map: true }))
    expect(config?.build?.chunkImportMap).toBe(true)

    const existing = await callConfig(splitChunks({ chunk_import_map: true }), {
      build: { chunkImportMap: false },
    })
    expect(existing?.build?.chunkImportMap).toBeUndefined()
  })

  it('在 SSR、lib、非 ESM 输出或显式关闭 codeSplitting 时应该安全跳过', async () => {
    const plugin = splitChunks()

    expect(await callConfig(plugin, {}, { command: 'build', mode: 'production', isSsrBuild: true })).toBeUndefined()
    expect(await callConfig(plugin, {
      build: { ssr: 'src/entry-server.ts' },
    })).toBeUndefined()
    expect(await callConfig(plugin, {
      build: {
        lib: { entry: 'src/index.ts' },
      },
    })).toBeUndefined()
    expect(await callConfig(plugin, {
      build: {
        rolldownOptions: {
          output: { format: 'iife' },
        },
      },
    })).toBeUndefined()
    expect(await callConfig(plugin, {
      build: {
        rolldownOptions: {
          output: { codeSplitting: false },
        },
      },
    })).toBeUndefined()
    expect(await callConfig(plugin, {
      build: {
        rolldownOptions: {
          output: [
            { format: 'es' },
          ],
        },
      },
    })).toBeUndefined()
  })

  it('当用户显式设置与 inline_chunks 冲突的选项时应该跳过 inlineChunks', async () => {
    const cfg1 = await callConfig(splitChunks({ inline_chunks: true }), {
      build: {
        rolldownOptions: {
          output: { strictExecutionOrder: false },
        },
      },
    })
    const cs1 = cfg1?.build?.rolldownOptions?.output && !Array.isArray(cfg1.build.rolldownOptions.output)
      ? cfg1.build.rolldownOptions.output.codeSplitting
      : undefined
    expect(typeof cs1 === 'object' && cs1.inlineChunks).toBeUndefined()

    const cfg2 = await callConfig(splitChunks({ inline_chunks: true }), {
      build: {
        rolldownOptions: {
          experimental: { onDemandWrapping: true },
        },
      },
    })
    const cs2 = cfg2?.build?.rolldownOptions?.output && !Array.isArray(cfg2.build.rolldownOptions.output)
      ? cfg2.build.rolldownOptions.output.codeSplitting
      : undefined
    expect(typeof cs2 === 'object' && cs2.inlineChunks).toBeUndefined()

    const cfg3 = await callConfig(splitChunks({ inline_chunks: true }), {
      build: {
        rolldownOptions: { preserveEntrySignatures: 'strict' },
      },
    })
    const cs3 = cfg3?.build?.rolldownOptions?.output && !Array.isArray(cfg3.build.rolldownOptions.output)
      ? cfg3.build.rolldownOptions.output.codeSplitting
      : undefined
    expect(typeof cs3 === 'object' && cs3.inlineChunks).toBeUndefined()
  })

  it('应该处理配置函数中的错误', async () => {
    const config = await callConfig(splitChunks({ async_suffix: '.async' }))
    const nameFn = getPackageGroup(config)?.name as (id: string, ctx: { getModuleInfo: (id: string) => ModuleInfo | null }) => string | null | undefined

    const result = nameFn('/path/to/node_modules/react/index.js', {
      getModuleInfo: vi.fn(() => {
        throw new Error('Test error')
      }),
    })
    expect(result).toBeUndefined()
  })

  it('应该使用 Vite 8 的 Rolldown codeSplitting 正式 API', async () => {
    const config = await callConfig(splitChunks())
    const output = config?.build?.rolldownOptions?.output && !Array.isArray(config.build.rolldownOptions.output)
      ? config.build.rolldownOptions.output
      : undefined

    expect(output?.codeSplitting).toBeDefined()
    expect(output?.advancedChunks).toBeUndefined()
    expect(output?.manualChunks).toBeUndefined()
    expect(typeof output?.codeSplitting === 'object' && output.codeSplitting.experimentalInlineCommonChunks).toBeUndefined()
  })

  it('在低版本 Rolldown（如 Vite 8.0.11 / rolldown 1.0.0）下应该省略 debugName 并跳过 inlineChunks', async () => {
    vi.resetModules()
    vi.doMock('vite', async (importOriginal) => {
      const actual = await importOriginal<typeof import('vite')>()
      return {
        ...actual,
        rolldownVersion: '1.0.0',
      }
    })

    try {
      const { splitChunks: legacySplitChunks } = await import('./index')
      const config = await callConfig(legacySplitChunks({
        framework_groups: [
          {
            name: 'react',
            packages: ['react'],
          },
        ],
        inline_chunks: true,
      }))
      const cs = config?.build?.rolldownOptions?.output && !Array.isArray(config.build.rolldownOptions.output)
        ? config.build.rolldownOptions.output.codeSplitting
        : undefined
      const groups = typeof cs === 'object'
        ? (cs.groups ?? [])
        : []

      expect(groups.length).toBe(4)
      for (const group of groups) {
        expect('debugName' in group).toBe(false)
      }
      expect(typeof cs === 'object' && cs.inlineChunks).toBeUndefined()
    }
    finally {
      vi.doUnmock('vite')
      vi.resetModules()
    }
  })
})
