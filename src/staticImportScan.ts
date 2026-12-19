import type { GetModuleInfo } from './type'

interface ScanResult {
  isStatic: boolean
  hitCycle: boolean
}

/**
 * 递归扫描模块反向依赖链，判断是否可从入口静态到达，并记录是否触及循环依赖。
 * @param id 当前待检查的模块 ID。
 * @param getModuleInfo 用于查询模块图信息的回调函数。
 * @param cache 跨调用复用的静态可达性缓存。
 * @param activeStack 当前 DFS 路径上的活跃模块集合，用于环检测。
 * @returns 静态可达性结果及是否命中环的标记。
 */
function scan(
  id: string,
  getModuleInfo: GetModuleInfo,
  cache: Map<string, boolean>,
  activeStack: Set<string>,
): ScanResult {
  const cached = cache.get(id)
  if (cached !== undefined) {
    return { isStatic: cached, hitCycle: false }
  }

  if (activeStack.has(id)) {
    // 命中环只作为当前路径分支的局部结果，绝不写入全局 cache，防止污染其它可达入口的路径。
    return { isStatic: false, hitCycle: true }
  }

  const mod = getModuleInfo(id)
  if (!mod) {
    cache.set(id, false)
    return { isStatic: false, hitCycle: false }
  }

  if (mod.isEntry) {
    cache.set(id, true)
    return { isStatic: true, hitCycle: false }
  }

  activeStack.add(id)
  let hitCycle = false
  let isStatic = false

  try {
    for (const importer of mod.importers) {
      const result = scan(importer, getModuleInfo, cache, activeStack)
      if (result.isStatic) {
        isStatic = true
        break
      }
      if (result.hitCycle) {
        hitCycle = true
      }
    }
  }
  finally {
    activeStack.delete(id)
  }

  // 确认静态可达时永远可缓存；仅当整个反向子树未命中任何活跃环时，才安全缓存 false。
  if (isStatic || !hitCycle) {
    cache.set(id, isStatic)
  }

  return { isStatic, hitCycle }
}

/**
 * 判断模块是否可从任一入口通过静态导入链到达。
 * @param id 待检查的模块 ID。
 * @param getModuleInfo 用于查询模块图信息的回调函数。
 * @param cache 跨调用复用的静态可达性缓存。
 * @param importChain 初始导入链（数组或 Set），用于检测循环依赖。
 * @returns 若模块可通过静态导入链从入口到达则返回 `true`，否则返回 `false`。
 */
export function staticImportedScan(
  id: string,
  getModuleInfo: GetModuleInfo,
  cache: Map<string, boolean>,
  importChain: string[] | Set<string> = [],
): boolean {
  const activeStack = importChain instanceof Set
    ? importChain
    : new Set(importChain)
  return scan(id, getModuleInfo, cache, activeStack).isStatic
}
