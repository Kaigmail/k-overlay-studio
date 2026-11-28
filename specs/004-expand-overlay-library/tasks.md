# 004 实施任务 · 卡库、编排、人物构图与导出提速

依据 [定稿规格](spec.md)、[实施计划](plan.md) 和 [接口约定](contracts/integration.md)。应用路径以 `motion-playground/` 为根，`.claude/`、`specs/` 以仓库为根。来源为 P 盘归档的 Overlay Studio Pro v1.2.0。各行括号列出开工所需的直接前置任务；[P] 表示前置完成后可以跨文件并行。共享注册表、导出入口和技能生成区由同一工作线顺序整合。

## Phase 1 · 建立共同起点

固定可复查的来源和首组卡。首组能在 K 中添加、保存、回读，是后续工作线共同入口。固定来源见 [卡型基线](card-baseline.json)，本阶段的实测证据见 [Phase 1 验收记录](quickstart.md#phase-1-验收记录)。

- [X] T001 对照原包和 K 的 `src/effects/registry.ts`，从作者注册表展开 501 个唯一 ID，记录现有 20 个及其缺省行为；把固定版本的 ID 集作为 SC-001 的比对依据。（前置：无）
- [X] T002 在 `src/effects/types.ts`、`src/stage.ts` 接入首组卡所需的控件、档位和画幅映射，通过 stageGeom 使用 K 的横屏几何与竖屏安全区。（前置：T001）
- [X] T003 在 `src/effects/registry.ts` 注册 pro-bars、瀑布图和逐字字幕，带入实际使用的样式和素材。运行 sync:cards、build 与 check:cards，确认首组可用现有入口加入时间轴并保存回读。（前置：T002）

## Phase 2A · US1 完整卡库与旧稿（P1）

完成标准为 501 个唯一 ID，旧稿的画幅、位置、时间与参数可继续编辑。

- [ ] T004 [US1] 迁入 `src/effects/hud/` 中专业、财经、手账和节目组的剩余组件、套卡注册和素材。逐套核对组的 set 归属并合入 `src/effects/registry.ts`。（前置：T003）
- [ ] T005 [US1] 迁入 `src/effects/hud/narrative/` 等目录的数据图表、字幕及其余通用和风格卡。根据固定 ID 差集补齐依赖与注册，K 线等财经卡用文字或方向表达涨跌并沿用 K 色义。与 T004 分批串行合入共享注册表。（前置：T003）
- [ ] T006 [US1] 对照 `src/overlay/types.ts` 和 `src/effects/registry.ts` 处理 20 个同名卡的参数兼容，保留手动尺寸、位置、旧默认值、未知卡提示和缺省 16:9。运行 sync:cards 并报告实际注册数。（前置：T004、T005）

## Phase 2A · US2 快排与精编（P1）

首组接通即可动工。用同一份短 SRT 分别快排、精编，工作台能读取并应用两份交稿。

- [ ] T007 [P] [US2] 更新仓库根 `.claude/skills/overlay-fx-generator/SKILL.md` 和快排说明，迁入模板、风格预设、素材盘点、节拍表和语义检查。两种模式按整期或指定段落风格选卡，回退时说明依据，沿用 Kai 的数字、引语和偏好规则。（前置：T003）
- [ ] T008 [P] [US2] 接通 `scripts/cues.ts` 与技能 scripts/check-cues.py、word-times.py 的 Windows 工具调用及实际落点参数。逐字时间可核准时检查关键动作；工具缺失、时间估算或只有字幕时注明句级精度。（前置：T003）
- [ ] T009 [US2] 将 `src/overlay/handoff.ts` 的单文件及制作目录交稿契约接入快排和精编：保留 K 的 version、aspect、srtSha256 和 missing；缺数字或素材时报告待补项。依 `scripts/sync-agent-skills.mjs` 同步四入口并核对个人偏好。（前置：T007、T008）
- [ ] T010 [US2] 执行 `specs/004-expand-overlay-library/quickstart.md` 的 SC-002：同一短 SRT 按指定风格选新增卡，快排、精编分别交稿并应用；打开一份旧稿做一次编辑。留存交稿与结果。（前置：T009）

## Phase 2A · US3 效果库搜索与风格（P2）

按用途查到瀑布图，按财经风筛出套卡，清空后恢复完整清单并保留时间轴。

- [ ] T011 [P] [US3] 在 `src/effects/libraryIndex.ts` 整合用途、名称、搜索词、单卡 stylePack 与组级 set，生成供编辑器和技能共用的分类。（前置：T003）
- [ ] T012 [US3] 在 `src/components/Sidebar.tsx` 接入卡名、用途、整套风格筛选与清除，保持已编辑卡、草稿及播放状态。（前置：T011）
- [ ] T013 [US3] 用 `scripts/sync-skill-cards.mjs` 与 `package.json` 的 build、check:cards 完成 SC-001。比对来源、实际注册和四入口为同一 501 个 ID，检查 20 个原 ID、财经筛选及瀑布图搜索；完整功能直接可用。（前置：T006、T009、T012）

## Phase 2B · US1 单卡人物构图（P1，与 2A 并行）

以 pro-bars 为代表。On 通过合成验收后才标为完成，未通过时先交付可用的 Off 与 2A。

- [ ] T014 [P] [US1] 在 `src/components/ParamsPanel.tsx` 给支持作者构图的竖屏卡加入实例开关。params.followCardComposition 缺省或 false 为 Off，严格 true 为 On；通过原有编辑路径支持撤销、保存、回读并保留播放头和手调参数。（前置：T003）
- [ ] T015 [US1] 在 `src/stage.ts` 复用作者档位与过渡计算，为 `src/components/Canvas.tsx` 提供确定的同帧人物框，处理显式运镜优先、重叠时段与退场恢复。仅开启实例参与。（前置：T003）
- [ ] T016 [US1] 在 `src/ExportView.tsx` 和 `scripts/export-frames.mjs` 接入同一镜头计算，按正确源时间读取构图及过渡帧，用底板遮住原人物并只重绘一次；素材失效时返回可定位的错误。（前置：T015）
- [ ] T017 [US1] 依 `specs/004-expand-overlay-library/quickstart.md` 试跑 SC-003：同帧切换、保存回读、短 MOV 叠回原片验证 On、Off 和退场。记录失败时段与实际支持状态，允许 2A 独立交付。（前置：T014、T016）

## Phase 3 · 功能收齐与稳定提交点

汇合两线，保存可回退且可比较的提速前版本。

- [ ] T018 按 `specs/004-expand-overlay-library/quickstart.md` 汇总三项证据，用同一样稿补齐横竖屏实帧、原交稿、草稿及成品路径；保存稳定版本的提交点、job、短片、设置和耗时作为 Phase 4 对照。（前置：T010、T013、T017）

## Phase 4 · US4 导出提速与专项收口（P3，最终阶段）

全部五项优化都属于 FR-008。使用同机、同设置、同短样对照实际启用、命中、耗时和成片一致性。

- [ ] T019 [US4] 在 `scripts/blank-frame-cache.mjs` 与 `scripts/export-frames.mjs` 接入连续空白帧复用，计入人物过渡、字幕、动画和媒体占用，记录复用数。（前置：T018）
- [ ] T020 [US4] 在 `scripts/collect-video-uses.ts` 和 `scripts/export-frames.mjs` 按实际使用区间抽帧，包含构图过渡与卡内录屏，记录区间。与 T019 串行整合导出入口。（前置：T018）
- [ ] T021 [US4] 在 `scripts/video-frame-cache.mjs` 接入跨作业缓存，按素材身份、解码设置、帧率和已覆盖区间判定命中，完整写入后再发布。连续两次独立导出核对命中，留常规优化提交点。（前置：T020）
- [ ] T022 [US4] 在 `scripts/parallel-frames.mjs` 和 `scripts/export-frames.mjs` 接入可选并行渲染，从现有导出设置传入开关，默认关闭，输出按帧序排列。（前置：T019、T021）
- [ ] T023 [US4] 在 `scripts/png-stream.mjs` 与 `scripts/export-frames.mjs` 接入可选边渲染边编码，默认关闭。支持的组合沿用暂存发布、音效和取消、异常清理；和 T022 串行整合共享入口。（前置：T019、T021）
- [ ] T024 [US4] 按 `specs/004-expand-overlay-library/quickstart.md` 的 SC-003 对照稳定版与优化版耗时、帧序、透明合成、声音及原有 MOV/WebM 交付。逐项报告五项优化的启用、命中、失败或未验证情况，保留最终提交点。（前置：T022、T023）

## 执行顺序与提交点

首组 T003 可用后，US1 卡库扩展、US2 编排、US3 检索和 US1 人物试点可同时推进。例如 T007 处理技能说明时，T011 可处理索引，T014 可处理面板。批量改卡后由负责同步的任务统一刷新生成区，合并时保留新增技能正文。US4 在 T018 稳定版本后启动，抽帧区间分析和空帧判定可分别准备，共享入口按任务说明合入。

最早可试用的流程为首组卡配合快排或精编、工作台导入、Off 构图和现有透明导出。完整卡库和风格由 T013 收齐，人物 On 由 T017 单独确认。若 On 未通过，FR-010 记录为部分完成，继续推进 2A。最终提速前使用 T018 留存的本地提交作为回退点，各阶段向 Kai 报告改动文件、验证结果、遗留项和提交点。

## 需求与验收索引

| 范围 | 对应任务 |
| --- | --- |
| FR-001、FR-002、FR-003 卡库、旧稿、画幅及色义 | T001–T006、T010、T017–T018 |
| FR-004、FR-009 风格、检索、全量可用 | T007、T009、T011–T013 |
| FR-005、FR-006、FR-007 两种编排、交稿和时间精度 | T007–T010 |
| FR-010 单卡开关 | T014–T018 |
| FR-008 所有导出提速项 | T018–T024 |

Agent 复用同一组短素材执行 [三项核心验收](quickstart.md)。SC-001 看目录与筛选，SC-002 看真实交稿往返，SC-003 看代表卡构图、导出和最终提速。每次勾选依据实际交付和证据。
