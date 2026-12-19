# 更新记录 


### [0.0.24](https://github.com/782042369/split-chunks/compare/v0.0.23...v0.0.24) (2026-12-19)


### 🐛 Bug Fixes | Bug 修复

* **plugin:** 按 rolldownVersion 守卫 debugName 与 inlineChunks ([908d056](https://github.com/782042369/split-chunks/commit/908d0568c703d291573a1f651cbf7bbcef69167f))

### [0.0.23](https://github.com/782042369/split-chunks/compare/v0.0.22...v0.0.23) (2026-12-19)


### ✨ Features | 新功能

* **plugin:** 优化分层分包策略并适配 Rolldown 1.5 与 Vite 8 ([b7d9beb](https://github.com/782042369/split-chunks/commit/b7d9bebf0269ec1f83b45eb3478f494838631828))


### 🚀 Chore | 部署相关

* **deps:** 升级 Vite 至 8.4.4 ([1e2a950](https://github.com/782042369/split-chunks/commit/1e2a9503e657b4ff69faf8442155e51c68d7f52b))
* **deps:** 升级开发依赖并完善包配置与 Node 24 要求 ([1ec0dcd](https://github.com/782042369/split-chunks/commit/1ec0dcd0d770d250366bee1d283f8cf9ee1c6c52))
* **deps:** 调整 @types/node 至 24.19.5 ([29c1c1f](https://github.com/782042369/split-chunks/commit/29c1c1fdcffc5d23102b8cda01692646fd6890ff))


### 📝 Documentation | 文档

* **readme:** 更新分层分包配置说明与缓存复用建议 ([2715d43](https://github.com/782042369/split-chunks/commit/2715d43a1636017ac3f21d4ad9548bfec670d251))
* 补充 ISC 许可证并完善 README 文档 ([aa7ecbd](https://github.com/782042369/split-chunks/commit/aa7ecbdca08bedea0e10b99e617d5af93c8a4a77))


### 🐛 Bug Fixes | Bug 修复

* **deps:** 显式声明 typescript ^6.0.3 开发依赖 ([9512ed9](https://github.com/782042369/split-chunks/commit/9512ed993852164a35ad9df3db696a8c589dd6e0))
* **scan:** 修复循环依赖污染静态导入缓存 ([b99bf71](https://github.com/782042369/split-chunks/commit/b99bf7154bfd70399d1484d7c0954732f8b545c4))


### 👷 Continuous Integration | CI/CD 配置

* 升级 GitHub Actions 至原生 Node 24 版本 ([5c62cea](https://github.com/782042369/split-chunks/commit/5c62cea45b7130e93b8582c91e3f55a65c8c7b6f))
* 新增 GitHub Actions CI 工作流 ([6b47f28](https://github.com/782042369/split-chunks/commit/6b47f2811d49b7188374b4f1cd151a9f9802c0ee))

### [0.0.22](https://github.com/782042369/split-chunks/compare/v0.0.21...v0.0.22) (2026-05-11)


### 🚀 Chore | 部署相关

* **config:** 迁移 tsdown 配置 API ([d3e1f89](https://github.com/782042369/split-chunks/commit/d3e1f897d3c56daa57b07ff13196f5f71b997199))
* **deps:** 升级 Vite 8 相关开发依赖 ([e11583e](https://github.com/782042369/split-chunks/commit/e11583e0a0afe71cb70c5ebf8db9f92a3d0f793e))


### ✨ Features | 新功能

* **plugin:** 优化 node_modules 分包默认策略 ([95c8a2f](https://github.com/782042369/split-chunks/commit/95c8a2f4b946ea5b857c07cc97a7c4665ecfa4a6))

### [0.0.21](https://github.com/782042369/split-chunks/compare/v0.0.20...v0.0.21) (2026-03-18)


### ♻️ Code Refactoring | 代码重构

* **utils:** 优化 nodeName 函数实现 ([3a2efc7](https://github.com/782042369/split-chunks/commit/3a2efc7fce3255f1ef3ee07d22f5f4ad88117404))

### [0.0.20](https://github.com/782042369/split-chunks/compare/v0.0.19...v0.0.20) (2026-03-18)


### ✨ Features | 新功能

* 适配 Vite 8 代码分割 API 变更 ([0b1c63d](https://github.com/782042369/split-chunks/commit/0b1c63d3755a7d8bba0f125a62804ade4459d89d))


### 🚀 Chore | 部署相关

* 更新项目配置 ([7000698](https://github.com/782042369/split-chunks/commit/7000698b20d36c719a6a4b0ea937c63c2d3b1b8c))
* 升级开发依赖到最新版本 ([4294605](https://github.com/782042369/split-chunks/commit/42946054391c2b5d9e3577a77c3ffbad3ecaf95c))

### [0.0.19](https://github.com/782042369/split-chunks/compare/v0.0.18...v0.0.19) (2026-02-03)


### ✅ Tests | 测试

* 添加 Vitest 测试框架配置和单元测试 ([0b060de](https://github.com/782042369/split-chunks/commit/0b060de14ccf9def7a60289bc9d397be77db843a))


### ♻️ Code Refactoring | 代码重构

* **core:** 改进错误处理并优化代码质量 ([8253196](https://github.com/782042369/split-chunks/commit/8253196f9b6b07bfbc226c91e66b3b7e69fc9b20))
* **types:** 优化类型定义并提取 GetModuleInfo 类型 ([5f848c1](https://github.com/782042369/split-chunks/commit/5f848c1e9c2f733ceaabe57ebceb9634a2bc937a))


### 📝 Documentation | 文档

* 更新 README 文档并添加配置接口定义 ([fba75d7](https://github.com/782042369/split-chunks/commit/fba75d7766b7acacc34846bff22ebe9121327f7e))


### 🚀 Chore | 部署相关

* 完善 .gitignore 配置 ([9a9f165](https://github.com/782042369/split-chunks/commit/9a9f165ea1b88ac5822a9682344f959921fb125e))
* **deps:** 升级依赖并配置 Git Hooks ([fba29ca](https://github.com/782042369/split-chunks/commit/fba29cad86441e5ef3870926aa143e8eae45011b))
* **vscode:** 添加编辑器配置和扩展推荐 ([583a564](https://github.com/782042369/split-chunks/commit/583a56452b5ffac9df2bf8d372260afdf9c7facc))

### [0.0.18](https://github.com/782042369/split-chunks/compare/v0.0.17...v0.0.18) (2025-12-22)


### 📦‍ Build System | 打包构建

* **package:** 更新开发依赖版本 ([229e4f1](https://github.com/782042369/split-chunks/commit/229e4f1c9eaa501e5dff1afb3d7bf9b4462bbb40))


### ✨ Features | 新功能

* **plugins:** 移除 es-module-lexer 依赖 ([b4411a3](https://github.com/782042369/split-chunks/commit/b4411a3c3ea6f91a92d08093fdc17ca07cc39af1))
* **utils:** 移除无用的工具函数并优化 node_modules 路径解析 ([df82d66](https://github.com/782042369/split-chunks/commit/df82d66e10479892cb7278b71855d46369fd0840))
* **vite:** 升级 Vite 至 8.0.0-beta.3 并适配相关类型 ([40cbff5](https://github.com/782042369/split-chunks/commit/40cbff5278b6cda7739e5a7463fe2a7c6ab3ff6c))

### [0.0.17](https://github.com/782042369/split-chunks/compare/v0.0.16...v0.0.17) (2025-11-28)


### 📝 Documentation | 文档

* **readme:** 更新 README 文档内容 ([2442932](https://github.com/782042369/split-chunks/commit/2442932c161ec784ad9a36cae5a9dcb541e57614))


### 📦‍ Build System | 打包构建

* **deps:** 更新依赖版本并清理 pnpm 配置 ([ada7617](https://github.com/782042369/split-chunks/commit/ada7617b4e5004134fd9c8e61218db721041b523))

### [0.0.16](https://github.com/782042369/split-chunks/compare/v0.0.15...v0.0.16) (2025-11-26)


### 📦‍ Build System | 打包构建

* **package:** 更新入口文件格式为 .mjs 和 .d.mts ([de7804c](https://github.com/782042369/split-chunks/commit/de7804cfbabc2853365d8e926bff69cb91aa7823))

### [0.0.15](https://github.com/782042369/split-chunks/compare/v0.0.14...v0.0.15) (2025-08-22)


### 📦‍ Build System | 打包构建

* **deps:** 更新项目依赖版本 ([cb5be25](https://github.com/782042369/split-chunks/commit/cb5be2549108f82938673b28bfbaa12143c6c483))


### ♻️ Code Refactoring | 代码重构

* **src:** 优化代码以单独打包 vite 库 ([a88e2c7](https://github.com/782042369/split-chunks/commit/a88e2c7fce8347f709615b4d9bc2720ec5d91864))

### [0.0.14](https://github.com/782042369/split-chunks/compare/v0.0.13...v0.0.14) (2025-08-06)


### 📦‍ Build System | 打包构建

* 更新 tsconfig.json 配置 ([bf76ad5](https://github.com/782042369/split-chunks/commit/bf76ad50c07cbcd925f4e1323f1ed72f1e193f51))
* 简化构建脚本并移除 cross-env 依赖 ([b63b71a](https://github.com/782042369/split-chunks/commit/b63b71a28e505a48a9a1cfa8d51049e334362a28))

### [0.0.13](https://github.com/782042369/split-chunks/compare/v0.0.12...v0.0.13) (2025-07-21)


### ✨ Features | 新功能

* **plugin:** 为 splitChunks 函数添加配置参数 ([0e3e193](https://github.com/782042369/split-chunks/commit/0e3e193b327463f197b7289e1ea592981e015a91))


### 📝 Documentation | 文档

* **README:** 更新文档内容，增加特性说明和高级配置选项 ([1de0623](https://github.com/782042369/split-chunks/commit/1de06233abff092b26885f587b2b5ea27cca99b5))

### [0.0.12](https://github.com/782042369/split-chunks/compare/v0.0.11...v0.0.12) (2025-07-17)


### ♻️ Code Refactoring | 代码重构

* 简化手动分块策略生成逻辑 ([eeea4d9](https://github.com/782042369/split-chunks/commit/eeea4d9da7dfbd3142426cfb5868e573f3a010b7))

### [0.0.11](https://github.com/782042369/split-chunks/compare/v0.0.10...v0.0.11) (2025-07-17)


### ♻️ Code Refactoring | 代码重构

* **src:** 重构代码以提高可维护性和性能 ([b7cd416](https://github.com/782042369/split-chunks/commit/b7cd4160545f8843c726647b06e7e3d8f8c5f050))


### 📦‍ Build System | 打包构建

* 在 tsdown 中排除 Vite 依赖 ([807e96d](https://github.com/782042369/split-chunks/commit/807e96d669af1bf46647ea6b89a2c0e34b4c3d1b))

### [0.0.10](https://github.com/782042369/split-chunks/compare/v0.0.9...v0.0.10) (2025-07-16)


### 👷 Continuous Integration | CI/CD 配置

* **release:** 更新 release 脚本以推送 git 标签 ([111a28f](https://github.com/782042369/split-chunks/commit/111a28f32df393978db83299d655a23ae33bad26))


### ♻️ Code Refactoring | 代码重构

* **splitChunks:** 更新代码分割配置 ([79d2cc9](https://github.com/782042369/split-chunks/commit/79d2cc9b61a9b186ee5f2a99e12f56c588040718))

### [0.0.9](https://github.com/782042369/split-chunks/compare/v0.0.8...v0.0.9) (2025-07-16)


### 📦‍ Build System | 打包构建

* 更新包名依赖 ([4e58cd5](https://github.com/782042369/split-chunks/commit/4e58cd5801ca1bad0d440cb800b63a7d413b41df))


### ♻️ Code Refactoring | 代码重构

* 更新插件名称以符合 RollDown 项目要求 ([79f3dbc](https://github.com/782042369/split-chunks/commit/79f3dbced9ac2f725db98a2fd58b6c8f8513adf6))

### [0.0.8](https://github.com/782042369/split-chunks/compare/v0.0.7...v0.0.8) (2025-07-16)


### ♻️ Code Refactoring | 代码重构

* **src:** 重命名导出函数 ([15c3923](https://github.com/782042369/split-chunks/commit/15c3923ffa5d0a1f58c0bfbfecd63dd45942a0e1))

### [0.0.7](https://github.com/782042369/split-chunks/compare/v0.0.6...v0.0.7) (2025-07-16)


### ♻️ Code Refactoring | 代码重构

* **chunk-split:** 重构代码以提高可维护性和可测试性 ([c8f4376](https://github.com/782042369/split-chunks/commit/c8f437658aed7bb039b59464fffd68f9d88e3a7e))

### [0.0.6](https://github.com/782042369/split-chunks/compare/v0.0.4...v0.0.6) (2025-07-16)


### 📝 Documentation | 文档

* 更新代码配置文件格式 ([06f96c8](https://github.com/782042369/split-chunks/commit/06f96c85fe06974fe0a3c2ef9eaa9b70d83e87da))


### ♻️ Code Refactoring | 代码重构

* **src:** 更新代码结构和注释 ([9c2581a](https://github.com/782042369/split-chunks/commit/9c2581ac1713eec54849777311f4180207bb6dc5))


### 🚀 Chore | 部署相关

* **release:** 0.0.5 ([336d3aa](https://github.com/782042369/split-chunks/commit/336d3aa6082f63cba428622d2c0de94b2582c295))


### ✨ Features | 新功能

* 添加更新记录配置文件 ([cc6e94b](https://github.com/782042369/split-chunks/commit/cc6e94b49c64b5a9d26fe05d1984dc079de0914f))

### [0.0.5](https://github.com/782042369/split-chunks/compare/v0.0.4...v0.0.5) (2025-07-16)


### 📝 Documentation | 文档

* 更新代码配置文件格式 ([06f96c8](https://github.com/782042369/split-chunks/commit/06f96c85fe06974fe0a3c2ef9eaa9b70d83e87da))


### ♻️ Code Refactoring | 代码重构

* **src:** 更新代码结构和注释 ([9c2581a](https://github.com/782042369/split-chunks/commit/9c2581ac1713eec54849777311f4180207bb6dc5))

### [0.0.4](https://github.com/782042369/split-chunks/compare/v0.0.3...v0.0.4) (2025-07-16)

### [0.0.3](https://github.com/782042369/split-chunks/compare/v0.0.2...v0.0.3) (2025-07-16)

### [0.0.2](https://github.com/782042369/split-chunks/compare/v0.0.1...v0.0.2) (2025-07-16)

### 0.0.1 (2025-07-16)
