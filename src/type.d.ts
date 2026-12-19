import type { BuildEnvironmentOptions } from 'vite'

// 工具类型：排除 undefined 类型
type ExcludeUndefined<T> = T extends undefined ? never : T

// 工具类型：提取数组元素类型
type ArrayElement<T> = T extends Array<infer U> ? U : T

// 提取 Rolldown 输出选项类型
type RolldownOptions = ExcludeUndefined<BuildEnvironmentOptions['rolldownOptions']>
type RolldownOutputOptions = ExcludeUndefined<RolldownOptions['output']>
type OutputOptions = ArrayElement<RolldownOutputOptions>

// 提取 codeSplitting 相关配置类型
export type CodeSplittingOptions = Exclude<ExcludeUndefined<OutputOptions['codeSplitting']>, boolean>
export type CodeSplittingGroup = ArrayElement<ExcludeUndefined<CodeSplittingOptions['groups']>>
export type InlineChunksOptions = ExcludeUndefined<CodeSplittingOptions['inlineChunks']>
export type CodeSplittingExclude = ExcludeUndefined<InlineChunksOptions['exclude']>

// 定义 ChunkingContext 类型
export type ChunkingContext = Parameters<
  Exclude<CodeSplittingGroup['name'], string>
>[1]

// 定义 getModuleInfo 函数类型
export type GetModuleInfo = ChunkingContext['getModuleInfo']

// 定义 ModuleInfo 类型用于测试
export type ModuleInfo = Exclude<ReturnType<GetModuleInfo>, null>
