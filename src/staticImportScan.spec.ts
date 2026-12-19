import type { ModuleInfo } from './type'

import { describe, expect, it, vi } from 'vitest'

import { staticImportedScan } from './staticImportScan'

describe('staticImportedScan', () => {
  const createMockModuleInfo = (importers: string[] = [], isEntry = false): ModuleInfo => ({
    importers,
    isEntry,
  } as ModuleInfo)

  const createGetModuleInfo = (modules: Map<string, ModuleInfo>) => {
    return (id: string): ModuleInfo | null => modules.get(id) ?? null
  }

  it('应该正确识别入口模块为静态导入', () => {
    const modules = new Map([
      [
        '/entry.js',
        createMockModuleInfo([], true),
      ],
    ])
    const getModuleInfo = createGetModuleInfo(modules)
    const cache = new Map<string, boolean>()

    expect(staticImportedScan('/entry.js', getModuleInfo, cache)).toBe(true)
    expect(cache.get('/entry.js')).toBe(true)
  })

  it('应该正确识别被入口模块直接导入的模块为静态导入', () => {
    const modules = new Map([
      [
        '/entry.js',
        createMockModuleInfo([], true),
      ],
      [
        '/lib.js',
        createMockModuleInfo(['/entry.js'], false),
      ],
    ])
    const getModuleInfo = createGetModuleInfo(modules)
    const cache = new Map<string, boolean>()

    expect(staticImportedScan('/lib.js', getModuleInfo, cache)).toBe(true)
    expect(cache.get('/lib.js')).toBe(true)
  })

  it('应该正确识别动态导入的模块', () => {
    const modules = new Map([
      [
        '/entry.js',
        createMockModuleInfo([], true),
      ],
      [
        '/lib.js',
        createMockModuleInfo([], false),
      ],
    ])
    const getModuleInfo = createGetModuleInfo(modules)
    const cache = new Map<string, boolean>()

    expect(staticImportedScan('/lib.js', getModuleInfo, cache)).toBe(false)
  })

  it('应该正确处理多层级导入', () => {
    const modules = new Map([
      [
        '/entry.js',
        createMockModuleInfo([], true),
      ],
      [
        '/lib1.js',
        createMockModuleInfo(['/entry.js'], false),
      ],
      [
        '/lib2.js',
        createMockModuleInfo(['/lib1.js'], false),
      ],
      [
        '/lib3.js',
        createMockModuleInfo(['/lib2.js'], false),
      ],
    ])
    const getModuleInfo = createGetModuleInfo(modules)
    const cache = new Map<string, boolean>()

    expect(staticImportedScan('/lib3.js', getModuleInfo, cache)).toBe(true)
  })

  it('应该正确处理混合静态和动态导入', () => {
    const modules = new Map([
      [
        '/entry.js',
        createMockModuleInfo([], true),
      ],
      [
        '/static-lib.js',
        createMockModuleInfo(['/entry.js'], false),
      ],
      [
        '/dynamic-lib.js',
        createMockModuleInfo([], false),
      ],
    ])
    const getModuleInfo = createGetModuleInfo(modules)
    const cache = new Map<string, boolean>()

    expect(staticImportedScan('/static-lib.js', getModuleInfo, cache)).toBe(true)
    expect(staticImportedScan('/dynamic-lib.js', getModuleInfo, cache)).toBe(false)
  })

  it('应该使用缓存避免重复计算', () => {
    const modules = new Map([
      [
        '/entry.js',
        createMockModuleInfo([], true),
      ],
      [
        '/lib.js',
        createMockModuleInfo(['/entry.js'], false),
      ],
    ])
    const getModuleInfo = vi.fn(createGetModuleInfo(modules))
    const cache = new Map<string, boolean>()

    staticImportedScan('/lib.js', getModuleInfo, cache)
    expect(getModuleInfo).toHaveBeenCalledTimes(2)

    staticImportedScan('/lib.js', getModuleInfo, cache)
    expect(getModuleInfo).toHaveBeenCalledTimes(2)
  })

  it('应该正确处理循环依赖且不污染全局缓存', () => {
    const modules = new Map([
      [
        '/module-a.js',
        createMockModuleInfo(['/module-b.js'], false),
      ],
      [
        '/module-b.js',
        createMockModuleInfo(['/module-a.js'], false),
      ],
    ])
    const getModuleInfo = createGetModuleInfo(modules)
    const cache = new Map<string, boolean>()

    expect(staticImportedScan('/module-a.js', getModuleInfo, cache)).toBe(false)
    expect(staticImportedScan('/module-b.js', getModuleInfo, cache)).toBe(false)
    // 命中环的路径结果不得写入 cache
    expect(cache.has('/module-a.js')).toBe(false)
    expect(cache.has('/module-b.js')).toBe(false)
  })

  it('当环中某节点同时被入口静态引用时，遍历顺序不应导致误判', () => {
    const modules = new Map([
      [
        '/entry.js',
        createMockModuleInfo([], true),
      ],
      [
        '/a.js',
        createMockModuleInfo(['/b.js'], false),
      ],
      [
        '/b.js',
        createMockModuleInfo(['/a.js', '/entry.js'], false),
      ],
    ])
    const getModuleInfo = createGetModuleInfo(modules)
    const cache = new Map<string, boolean>()

    // 即使先从 /a.js 出发并在 /b.js 遇环，随后仍能沿 /b.js -> /entry.js 识别为静态导入
    expect(staticImportedScan('/a.js', getModuleInfo, cache)).toBe(true)
    expect(staticImportedScan('/b.js', getModuleInfo, cache)).toBe(true)
  })

  it('当 /a.js 被环内节点和外层路径同时引用时，预置 importChain 不应污染后续查询', () => {
    const modules = new Map([
      [
        '/entry.js',
        createMockModuleInfo([], true),
      ],
      [
        '/a.js',
        createMockModuleInfo(['/b.js'], false),
      ],
      [
        '/b.js',
        createMockModuleInfo(['/entry.js'], false),
      ],
    ])
    const getModuleInfo = createGetModuleInfo(modules)
    const cache = new Map<string, boolean>()

    // 模拟从 /b.js 经环探到 /a.js
    expect(staticImportedScan('/b.js', getModuleInfo, cache, ['/b.js'])).toBe(false)
    expect(cache.has('/b.js')).toBe(false)
    // 随后从 /a.js 正常出发，应识别出静态可达
    expect(staticImportedScan('/a.js', getModuleInfo, cache)).toBe(true)
  })

  it('应该处理不存在的模块', () => {
    const modules = new Map<string, ModuleInfo>()
    const getModuleInfo = createGetModuleInfo(modules)
    const cache = new Map<string, boolean>()

    expect(staticImportedScan('/non-existent.js', getModuleInfo, cache)).toBe(false)
    expect(cache.get('/non-existent.js')).toBe(false)
  })

  it('应该正确追踪 importChain（支持数组和 Set）', () => {
    const modules = new Map([
      [
        '/entry.js',
        createMockModuleInfo([], true),
      ],
      [
        '/lib1.js',
        createMockModuleInfo(['/entry.js'], false),
      ],
      [
        '/lib2.js',
        createMockModuleInfo(['/lib1.js'], false),
      ],
    ])
    const getModuleInfo = createGetModuleInfo(modules)

    expect(staticImportedScan('/lib2.js', getModuleInfo, new Map(), [])).toBe(true)
    expect(staticImportedScan('/lib2.js', getModuleInfo, new Map(), ['/lib2.js'])).toBe(false)
    expect(staticImportedScan('/lib2.js', getModuleInfo, new Map(), new Set(['/lib2.js']))).toBe(false)
  })
})
