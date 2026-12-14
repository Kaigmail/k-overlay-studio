# K-Overlay Studio 开发指引

口播动效编辑台，以 9:16 为主，兼容旧版 16:9。用户文档见 [README](README.md)，开发规格见 [specs/](specs/)。只读当前任务相关规格及验收入口；历史记录用于追溯，不作为默认开工步骤。

## 开工与交付

- 从 `main` 建分支；跨模块改动先明确 Issue、范围和验收。项目不直接合并上游；确需引入时挑拣提交并全量回归。
- 源码使用根目录 `.nvmrc` 的 Node 版本；在 `motion-playground/` 运行 `npm ci`、`npm run dev`。平台启动与本机依赖见[安装指南](安装指南.md)；Windows 便携成品见 [Windows 快速开始](WINDOWS.md)。
- 改完运行 `npm run build` 和 `npm run check:cards`。参照 [PR Check](.github/workflows/pr-check.yml) 和 [PR 交接单](.github/pull_request_template.md)记录测试、实际验收的提交及未测边界。不要直接推送 `main`、强推或跳过 hook。
- 保持 MIT 和[第三方署名](NOTICE.md)。本机个人偏好、真实素材、私有路径和工作记录不进提交或公开 PR。

## 按改动查规则

| 改动 | 入口与验收 |
| --- | --- |
| 卡片、画幅、落位 | 几何统一走 [stage.ts](motion-playground/src/stage.ts)，不在卡内写死画布坐标。画幅快检 [verify-stage-contract.mjs](motion-playground/scripts/verify-stage-contract.mjs) 已接入 PR CI；改了实际构图或落位，仍按 [Spec 002 几何验收](specs/002-desktop-export/quickstart.md) 渲染核对横竖屏与基线。 |
| 卡表、默认文案、编排 Skill | 卡定义以 [registry.ts](motion-playground/src/effects/registry.ts) 为准。改动后在 `motion-playground/` 运行 `npm run sync:cards`，再跑 `npm run check:cards`。四个公共入口由检查保证一致；个人覆盖只保留本机。编排数字用原稿或可核查来源，不编造；颜色表达语义，不代替涨跌方向；映射见 [K 版兼容约定](.claude/skills/overlay-fx-generator/K版兼容约定.md)。 |
| AI 回稿、草稿、换卡、巡览 | 按 [Spec 007 验收](specs/007-editor-roundtrip/quickstart.md) 测旧稿兼容、重开后续轮次、失效来源和编辑结果；新稿编排另按 [Spec 008](specs/008-overlay-skill-adaptation/spec.md)。 |
| 导出、Windows 包与剪映 | 按 [Spec 002 真机验收](specs/002-desktop-export/quickstart.md) 检查实际成品。Linux PR Check 不替代 Windows/WebView2、剪映或手动 [Release Check](.github/workflows/release-check.yml)。测试素材用副本；长片不要在轻量 CI 跑。 |

保留已有本机存储键和 `Projects/overlay-studio` 交稿路径，除非对应规格明确安排迁移。字体不随源码分发。合并、发布和部署分别记录。
