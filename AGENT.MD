# monday 项目执行规则

## 开始前

- 先读 [README](README.md)，再读本次改动对应的规格。检查 `git status --short --branch`，保留已有工作。
- [视觉约束](doc/design/visual-contract.md)和[基准图](doc/design/reference/)共同定义太阳系导航屏的视觉方向。任何改动相机、材质、字体、界面与交互的任务都先看两者。
- 星图只维护 PC 桌面布局。默认显示太阳系全景，保留第一版的深色星空、细轨道和角落文字。面板按需展开。不要引入手机比例、响应式断点或竖屏专用构图。
- 用户最新要求优先。若需求明确改变视觉方向，先明确会改变的视觉规则，再同步更新实现、约束和经检查的参考图。保持其余部分稳定。

## 文件归属

- `README.md` 放项目介绍、入口、操作、结构和文档索引。本文件是项目规则的唯一正文。根目录的 `AGENTS.md` 链接到此文件，便于工具发现。
- 规格统一放在 `doc/`，按类型建子目录。视觉标准和参考图放 `doc/design/`，建模、材质和导出说明放 `doc/modeling/`，验收与性能记录放 `doc/testing/`。新增类型先归类，在 README 添加索引。许可证随对应资源保留。
- 建模源文件、原始贴图及导出脚本统一放在 `modeling/solar-system/`。分发包放在 `assets/solar/`。两者随 monday 同一仓库提交。避免嵌套仓库、绝对路径依赖和仓库外的模型源副本。
- 不手改 Base64 模型包。编辑已有模型走[导出流程](doc/modeling/solar-system.md)。生成脚本的 `--replace` 会覆盖手工建模，只在明确要求重建并保留可恢复版本时使用。
- 维护 `file://` 离线运行能力。不要引入星图运行时依赖的外部请求。独立神经网络演示不随星图任务更改。

## 验证与交付

- 浏览器验证默认使用 Codex 内置浏览器。确需已有登录态时使用已连接的 Chrome 扩展。
- 终端自动化使用 Playwright 的 `chromium.launch({headless:true})` 默认解析到的 chromium-headless-shell。禁止设置 `executablePath: chromium.executablePath()` 或直接启动完整版 Google Chrome for Testing.app。
- 按[验收说明](doc/testing/verification.md)执行相应测试。视觉改动运行功能和视觉两组测试，人工复看两种桌面全景、地球、土星和档案。性能改动单独跑基准。不得通过覆盖参考图或放宽阈值来消除失败。
- 用 Git 管理代码、文档、模型源和发布包。提交前检查 `git diff --cached --check` 和暂存文件，排除备份、缓存、临时预览与无关修改。报告实测条件、结果和未验证项。
