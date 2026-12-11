# 007 · 编辑台升级开发任务

> 任务勾选为实现阶段留存状态；最终交付以 [PR #10](https://github.com/Kaigmail/k-overlay-studio/pull/10) 为准。

[Issue #7](https://github.com/Kaigmail/k-overlay-studio/issues/7) · [Spec](spec.md) · [Plan](plan.md) · 分支 `codex/007-editor-roundtrip`

路径以 motion-playground 为根。勾选表示已核实完成。各阶段先验证独立场景，最后串联同一份工程。T016 依赖 T011，T022 可独立开始。

## A · 基线

- [x] T001 核对 13 条需求、关联 #7，从 a9b5c3a 建立独立开发目录，隔离 008 和现有偏好改动。
- [x] T002 在 scripts/verify-007/ 固定带音效、精修和同类卡的竖屏夹具及旧横屏示例，记录基准帧、布局、卡 ID 和输出规格。

## B · US3 可选 WebM（P1，FR-08 至 FR-10）

- [x] T003 在 src/components/TopBar.tsx、src/App.tsx 每次打开导出重置选项，展示实际格式、额外耗时说明，冻结本轮请求。
- [x] T004 在 scripts/export-frames.mjs 校验 includeWebm，缺省仅 MOV。统一普通、流式格式列表、预检、清理和进度。
- [x] T005 在 scripts/png-stream.mjs 隔离 WebM 写入与编码失败，解除背压，保留 MOV 和音效。MOV 失败终止任务。
- [x] T006 在 scripts/production-api.ts、vite.config.ts 按请求交付文件，修正成功判定、目录记忆和部分失败提示。覆盖桌面、字幕目录与浏览器。
- [x] T007 更新 scripts/verify-002 和 release-smoke.mjs 中依赖双格式的场景。核对仅 PNG 路径和历史文件保护。
- [x] T008 普通/流式 × 单/双格式 × 横/竖屏各导出至少 12 帧。用 ffprobe 和解码帧核对音轨、透明度、规格、产物数量，记录用时，注入 MOV 与 WebM 故障。

## C · US2 无损换卡（P1，FR-05 至 FR-07）

- [x] T009 在 src/overlay/types.ts 定义按实例隔离的首版、上一种和各卡种最新快照。校验历史、忽略递归字段、兼容旧稿。
- [x] T010 抽取换卡函数，复用 placementParams，联动 refinement.ts 保存两种画幅的精修。保持 ID、时段、层级和其他卡不变。
- [x] T011 在 App.tsx 与 ParamsPanel.tsx 接入换回上一种和恢复最初，显示目标、禁用无历史操作，支持一次撤销及重做。
- [ ] T012 验证 useLocalDraft.ts、JSON 往返及失效素材提示。确认渲染与素材扫描跳过历史。
- [ ] T013 用 A1 → B1 → A2 修改时长后重开，分别恢复 B1 和 A1，核对精修、同类卡隔离及历史体积。

## D · US1 AI 往返改稿（P1，FR-01 至 FR-04）

- [x] T014 在 scripts/production-api.ts 绑定项目与临时 SRT 工作区，按轮次隔离请求、基准和回复，限制路径并原子写入，保留原始交稿。
- [x] T015 在 src/components/RoundPanel.tsx 和 src/overlay/round.ts 生成范围指令、摘要与轮次。首次应用保存原稿，历史项目标注首次同步稿。
- [x] T016 在 App.tsx 与 TopBar.tsx 接入同步、复制、等待、可取回、取消及重开恢复。切换项目或轮次时停掉旧检查。
- [x] T017 严格校验项目、轮次、基准、SRT、卡 ID、参数和时段。按 ID 展示增删、全局和逐卡差异，禁止静默丢卡。
- [x] T018 确认前复核本地稿及回稿摘要，冲突时保留现场。复用 T010 处理换卡，保留历史，整轮一次撤销，重复取回去重。
- [ ] T019 归档初稿、终稿和轮次索引。仅 SRT 模式选择持久目录，失败不清空，复盘不自动写偏好。
- [x] T020 与 008 协调四入口编排指令，加入回稿约定，检查同步差异，避免覆盖个人偏好。
- [ ] T021 跑两轮局部改稿及归档。验证错期、错字幕、半写文件、重复回稿、预览后替换、同步后手调、归档失败和仅 SRT 模式。

## E · US4 巡览编辑（P2，FR-11 至 FR-13）

- [x] T022 接通 Canvas、DemoTour.tsx 的暂停编辑回调，隔离拖点与整卡拖动。播放和导出隐藏标记。
- [x] T023 在 demoTourRoute.ts 统一站点与名称配对、增删、重排和倍率操作。兼容原文本、空路线、单点和无效输入。
- [x] T024 在 ParamsPanel.tsx 接入图像与视频起播帧面板，按素材可见矩形换算坐标，排除留白并处理预览缩放。
- [x] T025 面板与画布共享选点及路线变更，一次写回 stops 和 stopNames，每次拖动合为一笔历史。
- [ ] T026 图片和非零起播视频各测三点，删除重排、撤销、保存重开，双画幅核对预览及成片停靠点。

## F · 集成与验收

- [ ] T027 用同一份竖屏稿串联换卡、局部回稿、巡览和单 MOV 交付，复测旧横屏稿。检查 501 个 ID、财经色义和素材引用。
- [ ] T028 按 AGENTS.md 执行必要的 sync:cards、build、check:cards。通过导出视图实测双画幅并对照 T002，区分自动结果、人工画面与剪映实收。
- [ ] T029 更新使用说明与验收记录，核对提交范围，推分支、开 PR 关联 Closes #7、检查 CI。合并由维护者审阅。

详见[使用与验证记录](quickstart.md)。部分实现、尚未完成全部验收的任务保留未勾选。

云端已完成 T002、T008、T015、T023。T012/T013、T019、T021、T026–T029 记录中已有部分自动验证，未完成完整交互或实机验收的条目不勾选。
