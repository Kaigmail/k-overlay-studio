# 许可审计与 MIT 迁移清单

## 结论

- 当前仓库及整套 Windows 构建仍是混合许可；**不得用单一 MIT 标识整仓**。MIT 仅覆盖 [发布与许可](../DISTRIBUTION.md) 中的独立文件。两张安全区图的自有权属来自仓库原有 `DISTRIBUTION.md` 记录，非对第三方权利的独立鉴定。
- 仓库已有记录称上游允许修改、公开二开源码、免费分发 Windows 构建，发布版限非商业用途。现有仓库记录和许可文本没有展示可替上游改成 MIT 的依据，也未显示可据以自动转 MIT 的到期条款。旧公开仓及历史构建不在此改动范围内。

## 审计证据

- 私有基线：`5211d6ba1ff84a2a33cf8c1d9e8c24b595f2900e`，1,116 条递归 Git 树记录（含目录和文件，未截断）。
- 上游当前对照：[jeszhou/overlay-studio@`f3418be`](https://github.com/jeszhou/overlay-studio/tree/f3418be5f20bb379d2a30423f01b66ee11f99456)，236 个文件。当前同路径 123 个：25 个 Git blob 完全一致，98 个不同。
- 私有早期混合导入提交 [`5f764c1`](https://github.com/Kaigmail/k-overlay-studio/commit/5f764c165cc1e861445995bc47490ccc34832ee9)：当时 118 个文件，110 个路径今天仍在，其中 32 个 blob 未变。该提交已含二次开发，不能把它整体视为原版或 Kai 自有。
- 比对单位为路径与 Git blob SHA，不是法律权属判定。不相同、改名、拆分、后加、反复改写都不能单独证明独立创作；后续复查应查历史、移动与代码来源。上游对照为可读快照，不保证就是当初导入的版本。另有 Overlay-Studio-200 参考/适配链路（Spec 008），独立复核技能文本、示例与资源的来源及再分发条件。
- 旧公开仓的 `DISTRIBUTION.md` 同样标注发布版限非商业用途，本次不会改动它。

## 依赖、素材和发布包

| 范围 | 已核查结果 | 整仓迁移需做 |
| --- | --- | --- |
| npm 锁文件 | 129 个已锁定条目（含开发、传递和平台可选依赖，不含项目根）：MIT 102、Apache-2.0 7、ISC 5、BSD-3-Clause 2、MPL-2.0 12、0BSD 1。 | 元数据是初筛。对实际分发的 JS/CSS、第三方依赖与二进制核实版本和随包声明；不要改写各包原许可。 |
| Windows 启动器 | 下载 Microsoft WebView2 SDK `1.0.4314.35`；现有打包校验要求携带 SDK 的 LICENSE/NOTICE。 | 保留 SDK 原文；核查实际拷入的 redistributable 文件。 |
| FFmpeg / 浏览器 | FFmpeg/FFprobe 为运行依赖，发布检查会安装 FFmpeg；ZIP 清单不列该二进制。Puppeteer 可能另行下载浏览器。 | 不把构建机安装项视为随包发布；若将来打包，按实际二进制和构建配置核查。[FFmpeg 说明](https://www.ffmpeg.org/legal.html)。 |
| 音效 | `extra/sfx-pack.json` 含 base64 媒体；[仓库来源表](../motion-playground/public/sfx-default/来源与授权.txt)声明 13 个来自 Kenney CC0、2 个为合成，未核验每个媒体字节的来源。 | 对照原资源、生成记录或以自有/已核验素材替换；保留对应声明。 |
| 图片、字体、示例 | 追踪文件未发现字体/视频后缀；有 favicon、文档截图、安全区图，也有 JSON/SRT 与技能示例。 | 两张安全区图以外不可自动判为自有；逐项核查。字体不随包不等于新增字体可随包。 |
| 许可载体 | 根目录 LICENSE/EN、运行时 `public/LICENSE.txt` 与发布说明均有上游条款；旧版继续保留。 | 仅在新发布树清掉受限内容后，替换根许可、随应用许可与包说明；合法第三方署名集中保留。 |

## 整仓 MIT 的完成条件

1. 先检查下表的命中项，从动效渲染、时间轴、导出、四个 Agent 入口及模板入手；逐文件登记「有可转 MIT 的材料、保留兼容第三方、来源待定、独立替换」。不能仅删除署名或重命名。
2. 将受限或无法证明可转授的实现从 **MIT 发布树** 隔离，用独立实现或许可兼容的替代品补齐；用现有合成用例复验 007 往返与导出、008 编排交付及卡库。
3. 用干净发布树构建候选，核查源码 ZIP 与 Windows ZIP 的实际内容及第三方声明，再决定是否将根许可切换为标准 MIT。若不继续分发旧受限内容，用新的发布快照，不把旧历史、旧 Release 或其他仓库顺手改标。

## 优先核查路径（只作线索）

### 与上游当前同路径且内容一致（25）

- `LICENSE`
- `LICENSE-EN`
- `motion-playground/.oxlintrc.json`
- `motion-playground/lint-rules.default.json`
- `motion-playground/public/LICENSE.txt`
- `motion-playground/public/sfx-default/来源与授权.txt`
- `motion-playground/public/sfx/README.md`
- `motion-playground/scripts/check-card-defaults.mjs`
- `motion-playground/scripts/lint-overlay.ts`
- `motion-playground/scripts/motion-reviewed.json`
- `motion-playground/src/CrashGate.css`
- `motion-playground/src/assets/fonts/README.md`
- `motion-playground/src/effects/breath.tsx`
- `motion-playground/src/effects/hud/PinBoard.tsx`
- `motion-playground/src/effects/hud/imgRetry.ts`
- `motion-playground/src/effects/hud/narrative/DonutSplit.css`
- `motion-playground/src/effects/hud/narrative/GrowthBars.css`
- `motion-playground/src/effects/hud/narrative/RadarProfile.css`
- `motion-playground/src/effects/hud/narrative/WaffleFill.css`
- `motion-playground/src/effects/kindColor.ts`
- `motion-playground/src/fonts.ts`
- `motion-playground/src/uploadErr.ts`
- `motion-playground/tsconfig.app.json`
- `motion-playground/tsconfig.json`
- `motion-playground/tsconfig.node.json`

### 与上游当前同路径但内容不同（98）

- `.agents/skills/overlay-fx-generator/SKILL.md`
- `.agents/skills/overlay-fx-generator/STATUS.template.md`
- `.agents/skills/overlay-fx-generator/agents/openai.yaml`
- `.agents/skills/overlay-fx-generator/我的偏好.default.md`
- `.claude/skills/overlay-fx-generator/SKILL.md`
- `.claude/skills/overlay-fx-generator/STATUS.template.md`
- `.claude/skills/overlay-fx-generator/agents/openai.yaml`
- `.claude/skills/overlay-fx-generator/我的偏好.default.md`
- `.codebuddy/skills/overlay-fx-generator/SKILL.md`
- `.codebuddy/skills/overlay-fx-generator/STATUS.template.md`
- `.codebuddy/skills/overlay-fx-generator/agents/openai.yaml`
- `.codebuddy/skills/overlay-fx-generator/我的偏好.default.md`
- `.gitattributes`
- `.gitignore`
- `.workbuddy/skills/overlay-fx-generator/SKILL.md`
- `.workbuddy/skills/overlay-fx-generator/STATUS.template.md`
- `.workbuddy/skills/overlay-fx-generator/agents/openai.yaml`
- `.workbuddy/skills/overlay-fx-generator/我的偏好.default.md`
- `CHANGELOG.md`
- `README.md`
- `motion-playground/.gitignore`
- `motion-playground/index.html`
- `motion-playground/package-lock.json`
- `motion-playground/package.json`
- `motion-playground/public/demo/README.txt`
- `motion-playground/public/demo/demo-overlay.json`
- `motion-playground/public/demo/demo.srt`
- `motion-playground/public/favicon.svg`
- `motion-playground/scripts/blank-frame-cache.mjs`
- `motion-playground/scripts/check-motion.mjs`
- `motion-playground/scripts/collect-video-uses.ts`
- `motion-playground/scripts/defaults-reviewed.json`
- `motion-playground/scripts/export-frames.mjs`
- `motion-playground/scripts/parallel-frames.mjs`
- `motion-playground/scripts/png-stream.mjs`
- `motion-playground/scripts/sync-agent-skills.mjs`
- `motion-playground/scripts/sync-skill-cards.mjs`
- `motion-playground/scripts/video-frame-cache.mjs`
- `motion-playground/src/App.css`
- `motion-playground/src/App.tsx`
- `motion-playground/src/CrashGate.tsx`
- `motion-playground/src/ExportView.tsx`
- `motion-playground/src/components/Canvas.tsx`
- `motion-playground/src/components/ParamsPanel.tsx`
- `motion-playground/src/components/Sidebar.tsx`
- `motion-playground/src/components/TimelineBar.tsx`
- `motion-playground/src/components/TopBar.tsx`
- `motion-playground/src/effects/FxSpeedScope.tsx`
- `motion-playground/src/effects/QuoteLockup.tsx`
- `motion-playground/src/effects/hud/BlurText.tsx`
- `motion-playground/src/effects/hud/CaptionTrack.tsx`
- `motion-playground/src/effects/hud/ChapterBar.tsx`
- `motion-playground/src/effects/hud/ChapterBarPlate.tsx`
- `motion-playground/src/effects/hud/Checklist.tsx`
- `motion-playground/src/effects/hud/EntityChips.tsx`
- `motion-playground/src/effects/hud/FocusCard.tsx`
- `motion-playground/src/effects/hud/GrowthCurve.tsx`
- `motion-playground/src/effects/hud/MediaImg.tsx`
- `motion-playground/src/effects/hud/Odometer.tsx`
- `motion-playground/src/effects/hud/PinBoardPlate.tsx`
- `motion-playground/src/effects/hud/PunchPill.tsx`
- `motion-playground/src/effects/hud/RankBars.tsx`
- `motion-playground/src/effects/hud/RingMetric.tsx`
- `motion-playground/src/effects/hud/StatProof.tsx`
- `motion-playground/src/effects/hud/StepTimeline.tsx`
- `motion-playground/src/effects/hud/TermCard.tsx`
- `motion-playground/src/effects/hud/Terminal3D.tsx`
- `motion-playground/src/effects/hud/TypeShift.tsx`
- `motion-playground/src/effects/hud/UICallout.tsx`
- `motion-playground/src/effects/hud/VersusCard.tsx`
- `motion-playground/src/effects/hud/accent.ts`
- `motion-playground/src/effects/hud/camGeom.ts`
- `motion-playground/src/effects/hud/hud.css`
- `motion-playground/src/effects/hud/narrative/DonutSplit.tsx`
- `motion-playground/src/effects/hud/narrative/GrowthBars.tsx`
- `motion-playground/src/effects/hud/narrative/RadarProfile.tsx`
- `motion-playground/src/effects/hud/narrative/WaffleFill.tsx`
- `motion-playground/src/effects/hud/narrative/WaterfallBridge.tsx`
- `motion-playground/src/effects/hud/narrative/dataKit.ts`
- `motion-playground/src/effects/hud/narrative/kit.tsx`
- `motion-playground/src/effects/hud/narrative/narrative.css`
- `motion-playground/src/effects/hud/useTimelineTime.ts`
- `motion-playground/src/effects/registry.ts`
- `motion-playground/src/effects/types.ts`
- `motion-playground/src/effects/useAnimation.ts`
- `motion-playground/src/index.css`
- `motion-playground/src/main.tsx`
- `motion-playground/src/overlay/lint.ts`
- `motion-playground/src/overlay/srt.ts`
- `motion-playground/src/overlay/types.ts`
- `motion-playground/src/stage.ts`
- `motion-playground/start-overlay-studio.bat`
- `motion-playground/vite.config.ts`
- `motion-playground/使用指南.md`
- `motion-playground/启动 Overlay Studio.command`
- `安装指南.md`
- `操作指南.md`
- `更新指南.md`

### 早期混合导入仍存在、未被上述同路径对照覆盖（5）

- `README-KAI.md`
- `extra/restore-assets.mjs`
- `extra/sfx-pack.json`
- `motion-playground/scripts/export-frames-nosandbox.mjs`
- `修订计划-9x16竖屏融合.md`
