import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { build } from 'vite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { splitChunks } from './index'

interface OutputChunkLike {
  type: 'chunk'
  fileName: string
  isEntry: boolean
  moduleIds: string[]
  imports: string[]
}

interface OutputAssetLike {
  type: 'asset'
  fileName: string
}

function pad(prefix: string, sizeBytes: number): string {
  const lines: string[] = []
  let len = 0
  let i = 0
  while (len < sizeBytes) {
    const line = `export const ${prefix}_v${i++} = "${'x'.repeat(80)}-${i}";\n`
    lines.push(line)
    len += line.length
  }
  return lines.join('')
}

function writeFixture(root: string, rel: string, content: string): void {
  const full = path.join(root, rel)
  mkdirSync(path.dirname(full), { recursive: true })
  writeFileSync(full, content, 'utf8')
}

async function runBuild(root: string, outName: string, extraBuild: Record<string, unknown>, pluginOptions?: Parameters<typeof splitChunks>[0]) {
  const res = await build({
    root,
    logLevel: 'silent',
    plugins: [
      splitChunks(pluginOptions),
    ],
    build: {
      outDir: path.join(root, outName),
      emptyOutDir: true,
      minify: true,
      ...extraBuild,
    },
  })
  const outputs = (Array.isArray(res)
    ? res[0]
    : res) as { output: Array<OutputChunkLike | OutputAssetLike> }
  const chunks = outputs.output.filter((item): item is OutputChunkLike => item.type === 'chunk')
  const assets = outputs.output.filter((item): item is OutputAssetLike => item.type === 'asset')
  return { chunks, assets }
}

function chunkHashMap(chunks: OutputChunkLike[]): Record<string, string> {
  return Object.fromEntries(
    chunks.map(chunk => [
      chunk.fileName.replace(/-[\w-]{8}\.js$/, '.js'),
      chunk.fileName,
    ]),
  )
}

describe('splitChunks Vite 8 integration', () => {
  let root = ''
  let mainOrig = ''
  let smallInit1Orig = ''

  beforeAll(() => {
    root = mkdtempSync(path.join(os.tmpdir(), 'split-chunks-vite8-'))

    writeFixture(root, 'index.html', '<!doctype html><html><head></head><body><script type="module" src="/src/main.js"></script></body></html>')

    writeFixture(root, 'node_modules/react/package.json', '{"name":"react","type":"module","sideEffects":false}')
    writeFixture(root, 'node_modules/react/index.js', `${pad('rct', 10 * 1024)}\nexport const createEl = (t) => rct_v0 + t;\n`)
    writeFixture(root, 'node_modules/react-dom/package.json', '{"name":"react-dom","type":"module","sideEffects":false}')
    writeFixture(root, 'node_modules/react-dom/index.js', `${pad('rdom', 120 * 1024)}\nimport { createEl } from 'react';\nexport const render = (t) => rdom_v0 + createEl(t);\n`)

    writeFixture(root, 'node_modules/@scope/pkg-a/package.json', '{"name":"@scope/pkg-a","type":"module","sideEffects":false}')
    writeFixture(root, 'node_modules/@scope/pkg-a/index.js', `${pad('sa', 50 * 1024)}\nexport const scopeA = () => sa_v0;\n`)
    writeFixture(root, 'node_modules/@scope/pkg-b/package.json', '{"name":"@scope/pkg-b","type":"module","sideEffects":false}')
    writeFixture(root, 'node_modules/@scope/pkg-b/index.js', `${pad('sb', 50 * 1024)}\nexport const scopeB = () => sb_v0;\n`)

    writeFixture(root, 'node_modules/huge-lib/package.json', '{"name":"huge-lib","type":"module","sideEffects":false}')
    writeFixture(root, 'node_modules/huge-lib/partA.js', `${pad('ha', 200 * 1024)}\nexport const partA = () => ha_v0;\n`)
    writeFixture(root, 'node_modules/huge-lib/partB.js', `${pad('hb', 200 * 1024)}\nexport const partB = () => hb_v0;\n`)
    writeFixture(root, 'node_modules/huge-lib/index.js', 'export { partA } from \'./partA.js\';\nexport { partB } from \'./partB.js\';\n')

    for (let i = 1; i <= 3; i++) {
      writeFixture(root, `node_modules/small-init-${i}/package.json`, `{"name":"small-init-${i}","type":"module","sideEffects":false}`)
      writeFixture(root, `node_modules/small-init-${i}/index.js`, `${pad(`si${i}`, 6 * 1024)}\nexport const smallInit${i} = () => si${i}_v0;\n`)
    }
    smallInit1Orig = readFileSync(path.join(root, 'node_modules/small-init-1/index.js'), 'utf8')

    writeFixture(root, 'node_modules/cyc-big/package.json', '{"name":"cyc-big","type":"module"}')
    writeFixture(root, 'node_modules/cyc-big/index.js', `${pad('cb', 60 * 1024)}\nimport { cycSmall } from 'cyc-small';\nexport const cycBig = (n = 0) => n > 0 ? cb_v0 + cycSmall(n - 1) : cb_v0;\n`)
    writeFixture(root, 'node_modules/cyc-small/package.json', '{"name":"cyc-small","type":"module"}')
    writeFixture(root, 'node_modules/cyc-small/index.js', `${pad('cs', 5 * 1024)}\nimport { cycBig } from 'cyc-big';\nexport const cycSmall = (n = 0) => n > 0 ? cs_v0 + cycBig(n - 1) : cs_v0;\n`)

    writeFixture(root, 'node_modules/async-only-a/package.json', '{"name":"async-only-a","type":"module","sideEffects":false}')
    writeFixture(root, 'node_modules/async-only-a/index.js', `${pad('aoa', 6 * 1024)}\nexport const asyncOnlyA = () => aoa_v0;\n`)
    writeFixture(root, 'node_modules/async-shared-ab/package.json', '{"name":"async-shared-ab","type":"module","sideEffects":false}')
    writeFixture(root, 'node_modules/async-shared-ab/index.js', `${pad('asab', 6 * 1024)}\nexport const asyncSharedAB = () => asab_v0;\n`)

    writeFixture(root, 'src/app-shared-tiny.js', 'export const tinyUtil = (x) => "tiny-" + x;\n')
    writeFixture(root, 'src/routeA.js', 'import { asyncOnlyA } from "async-only-a";\nimport { asyncSharedAB } from "async-shared-ab";\nimport { scopeB } from "@scope/pkg-b";\nimport { tinyUtil } from "./app-shared-tiny.js";\nexport default () => asyncOnlyA() + asyncSharedAB() + scopeB() + tinyUtil("A");\n')
    writeFixture(root, 'src/routeB.js', 'import { asyncSharedAB } from "async-shared-ab";\nimport { tinyUtil } from "./app-shared-tiny.js";\nexport default () => asyncSharedAB() + tinyUtil("B");\n')

    mainOrig = [
      'import { render } from "react-dom";',
      'import { scopeA } from "@scope/pkg-a";',
      'import { partA, partB } from "huge-lib";',
      'import { smallInit1 } from "small-init-1";',
      'import { smallInit2 } from "small-init-2";',
      'import { smallInit3 } from "small-init-3";',
      'import { cycBig } from "cyc-big";',
      'console.log(render("app"), scopeA(), partA(), partB(), smallInit1(), smallInit2(), smallInit3(), cycBig(1));',
      'window.loadRoutes = () => Promise.all([import("./routeA.js"), import("./routeB.js")]);',
    ].join('\n')
    writeFixture(root, 'src/main.js', mainOrig)
  })

  afterAll(() => {
    if (root) {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('默认分层拆包应该隔离业务入口、精确拆分 scoped 包并按需包裹循环依赖', async () => {
    const { chunks } = await runBuild(root, 'dist-default', {})

    const entryChunks = chunks.filter(c => c.isEntry)
    expect(entryChunks).toHaveLength(1)
    const entry = entryChunks[0]
    // 不产生多余空 facade，且业务入口不掺杂任何 node_modules
    expect(entry.moduleIds.some(id => id.includes('src/main.js'))).toBe(true)
    expect(entry.moduleIds.some(id => id.includes('node_modules'))).toBe(false)

    // 默认不内置框架组：大包 react-dom 独立成 chunk，小包 react 落入 p-vendor
    const reactDomChunk = chunks.find(c => c.fileName.includes('/p-react-dom-'))
    expect(reactDomChunk).toBeDefined()

    // scoped 包按完整包名独立拆分
    const scopeAChunk = chunks.find(c => c.fileName.includes('/p-@scope_pkg-a-'))
    const scopeBChunk = chunks.find(c => c.fileName.includes('/p-@scope_pkg-b-'))
    expect(scopeAChunk).toBeDefined()
    expect(scopeBChunk).toBeDefined()
    expect(scopeAChunk?.fileName).not.toBe(scopeBChunk?.fileName)

    // 超大包按 max_size 拆为多个 chunk
    const hugeChunks = chunks.filter(c => c.fileName.includes('/p-huge-lib-'))
    expect(hugeChunks.length).toBeGreaterThanOrEqual(2)

    // 首屏小依赖汇总进 p-vendor
    const vendorChunk = chunks.find(c => c.fileName.includes('/p-vendor-'))
    expect(vendorChunk).toBeDefined()
    expect(vendorChunk?.moduleIds.some(id => id.includes('node_modules/react/'))).toBe(true)
    expect(vendorChunk?.moduleIds.some(id => id.includes('small-init-1'))).toBe(true)
    expect(vendorChunk?.moduleIds.some(id => id.includes('small-init-2'))).toBe(true)
    expect(vendorChunk?.moduleIds.some(id => id.includes('small-init-3'))).toBe(true)
    expect(vendorChunk?.moduleIds.some(id => id.includes('cyc-small'))).toBe(true)

    // 异步独享小包留在 routeA；异步共享小包提取进 p-vendor-shared
    const routeAChunk = chunks.find(c => c.fileName.includes('/routeA-'))
    expect(routeAChunk?.moduleIds.some(id => id.includes('async-only-a'))).toBe(true)
    const sharedVendorChunk = chunks.find(c => c.fileName.includes('/p-vendor-shared'))
    expect(sharedVendorChunk?.moduleIds.some(id => id.includes('async-shared-ab'))).toBe(true)

    // onDemandWrapping 生效：无关异步 chunk 不会无谓引入 rolldown-runtime
    expect(scopeBChunk?.imports.some(imp => imp.includes('rolldown-runtime'))).toBe(false)
    expect(sharedVendorChunk?.imports.some(imp => imp.includes('rolldown-runtime'))).toBe(false)
  })

  it('传入自定义 framework_groups 时应该将指定核心包合并为独立 chunk', async () => {
    const { chunks } = await runBuild(root, 'dist-framework', {}, {
      framework_groups: [
        {
          name: 'react',
          packages: ['react', 'react-dom'],
        },
      ],
    })
    const reactChunk = chunks.find(c => c.fileName.includes('/p-react-'))
    expect(reactChunk).toBeDefined()
    expect(reactChunk?.moduleIds.some(id => id.includes('node_modules/react/'))).toBe(true)
    expect(reactChunk?.moduleIds.some(id => id.includes('node_modules/react-dom/'))).toBe(true)
  })

  it('修改业务入口代码时应该仅失效入口 chunk hash', async () => {
    const base = chunkHashMap((await runBuild(root, 'dist-cache-1', {})).chunks)
    writeFixture(root, 'src/main.js', `${mainOrig}\nconsole.log("biz-updated");\n`)
    const next = chunkHashMap((await runBuild(root, 'dist-cache-2', {})).chunks)
    writeFixture(root, 'src/main.js', mainOrig)

    const changed = Object.keys(base).filter(key => base[key] !== next[key])
    expect(changed).toEqual(['assets/index.js'])
  })

  it('开启 inline_chunks 时应该内联极小业务共享 chunk', async () => {
    const { chunks } = await runBuild(root, 'dist-inline', {}, { inline_chunks: true })
    expect(chunks.some(c => c.fileName.includes('app-shared-tiny'))).toBe(false)
    const routeA = chunks.find(c => c.fileName.includes('/routeA-'))
    const routeB = chunks.find(c => c.fileName.includes('/routeB-'))
    expect(routeA?.moduleIds.some(id => id.includes('app-shared-tiny'))).toBe(true)
    expect(routeB?.moduleIds.some(id => id.includes('app-shared-tiny'))).toBe(true)
  })

  it('开启 chunk_import_map 时应该消除底层依赖变更造成的级联 hash 失效', async () => {
    const baseBuild = await runBuild(root, 'dist-im-1', {}, { chunk_import_map: true })
    expect(baseBuild.assets.some(a => a.fileName === 'importmap.json')).toBe(true)
    const base = chunkHashMap(baseBuild.chunks)

    writeFixture(root, 'node_modules/small-init-1/index.js', smallInit1Orig.replace('return si1_v0;', 'return si1_v0 + "-v2";').replace('=> si1_v0;', '=> si1_v0 + "-v2";'))
    const nextBuild = await runBuild(root, 'dist-im-2', {}, { chunk_import_map: true })
    writeFixture(root, 'node_modules/small-init-1/index.js', smallInit1Orig)
    const next = chunkHashMap(nextBuild.chunks)

    const changed = Object.keys(base).filter(key => base[key] !== next[key])
    expect(changed).toEqual(['assets/p-vendor.js'])
  })

  it('在 lib 模式下应该保持默认行为并正常构建', async () => {
    const { chunks } = await runBuild(root, 'dist-lib', {
      lib: {
        entry: path.join(root, 'src/app-shared-tiny.js'),
        formats: ['es'],
      },
    })
    expect(chunks).toHaveLength(1)
  })
})
