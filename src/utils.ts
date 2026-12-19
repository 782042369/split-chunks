export interface NodeNameOptions {
  /** 是否保留完整 scoped 包名（如 `@vue/runtime-core` -> `@vue_runtime-core`），默认 true。 */
  preserveScopedName?: boolean
}

const QUERY_OR_HASH_RE = /[?#]/
const NODE_MODULES_SEGMENT_RE = /(?:^|[\\/])node_modules[\\/]/g
const PATH_SEP_RE = /[\\/]/
const PATH_SEP_GLOBAL_RE = /[\\/]/g
const INVALID_CHUNK_NAME_CHARS_RE = /[^\w@.-]+/g
const SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([\w.-]+))?(?:\+[\w.-]+)?$/

/**
 * 剥离模块路径中的查询参数与 hash 片段。
 * @param id 原始模块 ID 或路径。
 * @returns 去掉 `?` / `#` 后缀的纯净路径。
 */
function stripQueryAndHash(id: string): string {
  const index = id.search(QUERY_OR_HASH_RE)
  return index === -1
    ? id
    : id.slice(0, index)
}

/**
 * 从模块路径中提取真实的 npm 包名（支持 Unix/Windows、相对路径、.pnpm 与嵌套 node_modules）。
 *
 * - `/proj/node_modules/react/index.js` -> `'react'`
 * - `/proj/node_modules/@vue/runtime-core/index.js` -> `'@vue/runtime-core'`
 * - `/proj/node_modules/.pnpm/@vue+shared@3.5.0/node_modules/@vue/shared/index.js` -> `'@vue/shared'`
 * - `/proj/node_modules/foo/node_modules/bar/index.js` -> `'bar'`
 * @param id 原始模块 ID 或路径。
 * @returns 提取到的真实包名；非 `node_modules` 或无效路径返回 `undefined`。
 */
export function extractPackageName(id: string): string | undefined {
  const cleanId = stripQueryAndHash(String(id))
  if (!cleanId) {
    return undefined
  }

  let match: RegExpExecArray | null
  let lastPackageName: string | undefined

  NODE_MODULES_SEGMENT_RE.lastIndex = 0
  // 遍历所有 node_modules 分段，取最后一个非 `.pnpm` 的真实归属包
  // eslint-disable-next-line no-cond-assign
  while ((match = NODE_MODULES_SEGMENT_RE.exec(cleanId)) !== null) {
    const rest = cleanId.slice(match.index + match[0].length)
    if (!rest) {
      continue
    }

    const segments = rest.split(PATH_SEP_RE)
    const first = segments[0]
    if (!first || first === '.pnpm' || first === '.' || first === '..') {
      continue
    }

    if (first.startsWith('@')) {
      const second = segments[1]
      if (!second || second === '.' || second === '..') {
        continue
      }
      lastPackageName = `${first}/${second}`
    }
    else {
      lastPackageName = first
    }
  }

  return lastPackageName
}

/**
 * 将包名清洗为安全的单段 chunk 名，避免 `/` 导致意外子目录。
 * @param name 原始包名或 chunk 基础名。
 * @returns 替换路径分隔符及非法字符后的安全名称。
 */
export function sanitizeChunkName(name: string): string {
  return name.replace(PATH_SEP_GLOBAL_RE, '_').replace(INVALID_CHUNK_NAME_CHARS_RE, '_')
}

/**
 * 从模块路径提取用于 chunk 命名的包标识。
 * @param name 原始模块 ID 或路径。
 * @param options 命名选项，控制是否保留完整 scoped 包名。
 * @returns 可直接拼接前缀的 chunk 包名；无法识别时返回 `undefined`。
 */
export function nodeName(name: string, options: NodeNameOptions = {}): string | undefined {
  const pkgName = extractPackageName(name)
  if (!pkgName) {
    return undefined
  }

  const preserveScopedName = options.preserveScopedName ?? true
  if (!preserveScopedName && pkgName.startsWith('@')) {
    return sanitizeChunkName(pkgName.split('/', 1)[0])
  }

  return sanitizeChunkName(pkgName)
}

/**
 * 判断版本号是否达到指定的最低语义化版本（prerelease 视为低于同号的正式版）。
 * @param current 当前版本号（如 `rolldownVersion`）。
 * @param minimum 最低正式版本号（`major.minor.patch`）。
 * @returns 当前版本大于等于最低版本时返回 `true`，无法解析或更低时返回 `false`。
 */
export function isVersionAtLeast(current: string | undefined, minimum: string): boolean {
  if (!current) {
    return false
  }
  const currentMatch = SEMVER_RE.exec(current.trim())
  const minMatch = SEMVER_RE.exec(minimum.trim())
  if (!currentMatch || !minMatch) {
    return false
  }

  for (let i = 1; i <= 3; i++) {
    const curPart = Number(currentMatch[i])
    const minPart = Number(minMatch[i])
    if (curPart !== minPart) {
      return curPart > minPart
    }
  }

  return currentMatch[4] === undefined
}
