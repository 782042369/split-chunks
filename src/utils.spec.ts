import { describe, expect, it } from 'vitest'

import { extractPackageName, isVersionAtLeast, nodeName, sanitizeChunkName } from './utils'

describe('extractPackageName', () => {
  it('应该从常规 Unix/Windows/相对路径提取包名', () => {
    expect(extractPackageName('/path/to/node_modules/react/index.js')).toBe('react')
    expect(extractPackageName('C:\\proj\\node_modules\\vue\\dist\\vue.js')).toBe('vue')
    expect(extractPackageName('node_modules/lodash-es/debounce.js')).toBe('lodash-es')
    expect(extractPackageName('/path/to/node_modules/react')).toBe('react')
  })

  it('应该提取完整的 scoped 包名', () => {
    expect(extractPackageName('/path/to/node_modules/@babel/core/lib/index.js')).toBe('@babel/core')
    expect(extractPackageName('C:\\proj\\node_modules\\@vue\\runtime-core\\dist\\index.js')).toBe('@vue/runtime-core')
  })

  it('应该从 .pnpm 与嵌套 node_modules 中提取最后一个真实包名', () => {
    expect(extractPackageName('/path/to/node_modules/.pnpm/vue-demi@0.14.10_vue@3.5.26/node_modules/vue/index.mjs')).toBe('vue')
    expect(extractPackageName('/path/to/node_modules/.pnpm/@vue+runtime-core@3.5.26/node_modules/@vue/runtime-core/dist/index.mjs')).toBe('@vue/runtime-core')
    expect(extractPackageName('/path/to/node_modules/foo/node_modules/bar/index.js')).toBe('bar')
    expect(extractPackageName('/path/to/node_modules/foo/node_modules/@scope/bar/index.js')).toBe('@scope/bar')
  })

  it('应该正确剥离 query/hash 并兼容 Vite CJS proxy 虚拟前缀', () => {
    expect(extractPackageName('/path/to/node_modules/pkg/style.css?used#top')).toBe('pkg')
    expect(extractPackageName('\0/path/to/node_modules/react/index.js?commonjs-module')).toBe('react')
    expect(extractPackageName('\0commonjsHelpers.js')).toBeUndefined()
  })

  it('应该安全处理无效与边界路径', () => {
    expect(extractPackageName('')).toBeUndefined()
    expect(extractPackageName('node_modules')).toBeUndefined()
    expect(extractPackageName('/path/to/node_modules/')).toBeUndefined()
    expect(extractPackageName('/path/to/node_modules/.pnpm/foo.js')).toBeUndefined()
    expect(extractPackageName('/path/to/node_modules/@scope')).toBeUndefined()
    expect(extractPackageName('/path/to/node_modules/@scope/')).toBeUndefined()
    expect(extractPackageName('/path/to/src/index.js')).toBeUndefined()
  })
})

describe('sanitizeChunkName', () => {
  it('应该替换路径分隔符和非法字符', () => {
    expect(sanitizeChunkName('@vue/runtime-core')).toBe('@vue_runtime-core')
    expect(sanitizeChunkName('a\\b/c:d?e')).toBe('a_b_c_d_e')
  })
})

describe('nodeName', () => {
  it('默认应该保留完整 scoped 包名并转换为单段安全名称', () => {
    expect(nodeName('/path/to/node_modules/react/index.js')).toBe('react')
    expect(nodeName('/path/to/node_modules/vue/dist/vue.js')).toBe('vue')
    expect(nodeName('/path/to/node_modules/lodash-es/lodash.js')).toBe('lodash-es')
    expect(nodeName('/path/to/node_modules/@babel/core/lib/index.js')).toBe('@babel_core')
    expect(nodeName('/path/to/node_modules/@types/node/index.d.ts')).toBe('@types_node')
  })

  it('允许通过 preserveScopedName: false 回退为只取 scope 前缀', () => {
    expect(nodeName('/path/to/node_modules/@babel/core/lib/index.js', { preserveScopedName: false })).toBe('@babel')
  })

  it('应该从 .pnpm 路径中提取真实包名', () => {
    expect(nodeName('/path/to/node_modules/.pnpm/vue-demi@0.14.10_vue@3.5.26_typescript@5.9.3_/node_modules/vue/index.mjs')).toBe('vue')
    expect(nodeName('/path/to/node_modules/.pnpm/registry.npmjs.org+react@18.0.0/node_modules/react/index.js')).toBe('react')
  })

  it('对于非 node_modules 路径和边界情况应该返回 undefined', () => {
    expect(nodeName('/path/to/src/index.js')).toBeUndefined()
    expect(nodeName('/path/to/dist/bundle.js')).toBeUndefined()
    expect(nodeName('')).toBeUndefined()
    expect(nodeName('node_modules')).toBeUndefined()
    expect(nodeName('/path/to/node_modules/')).toBeUndefined()
  })
})

describe('isVersionAtLeast', () => {
  it('应该正确比较正式语义化版本号', () => {
    expect(isVersionAtLeast('1.5.1', '1.2.10')).toBe(true)
    expect(isVersionAtLeast('1.2.10', '1.2.10')).toBe(true)
    expect(isVersionAtLeast('v2.0.0', '1.2.10')).toBe(true)
    expect(isVersionAtLeast('1.2.9', '1.2.10')).toBe(false)
    expect(isVersionAtLeast('1.0.0', '1.2.10')).toBe(false)
    expect(isVersionAtLeast('0.9.9', '1.0.0')).toBe(false)
  })

  it('应该把同号 prerelease 判定为低于正式版，并安全处理异常值', () => {
    expect(isVersionAtLeast('1.2.10-rc.1', '1.2.10')).toBe(false)
    expect(isVersionAtLeast('1.2.11-rc.1', '1.2.10')).toBe(true)
    expect(isVersionAtLeast('1.5.0+build.1', '1.5.0')).toBe(true)
    expect(isVersionAtLeast(undefined, '1.2.10')).toBe(false)
    expect(isVersionAtLeast('', '1.2.10')).toBe(false)
    expect(isVersionAtLeast('invalid', '1.2.10')).toBe(false)
    expect(isVersionAtLeast('1.5.1', 'invalid')).toBe(false)
  })
})
