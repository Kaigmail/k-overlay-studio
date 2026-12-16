# 010 任务单 · G1、G2 真机通过；G3 离线通过，待 T018 真机

按 [计划](plan.md) 执行。代码路径相对 motion-playground/，文档相对本目录。新文件在实施时创建。[P] 表示前置完成后可以并行。

## 1 准备

- [x] T001 在 plan.md 记录本地 Spec 010 跟踪项和外部 Issue 状态，记录基线提交、目标构建、Node 22、合成素材范围与 G1 证据位置。
- [x] T002 在 scripts/verify-010/fixtures.mjs 新建 12 秒合成样本，按 plan.md 的 G1 设置帧号、明暗底和重叠区，显式清空无关标签，保留真实源 ID。

## 2 共同基础

- [x] T003 在 scripts/verify-010/package.mjs 先写失败测试，覆盖旧整卡可读、新原生层、空层、重复 ID、越界时间与路径、摘要不符、已有目录拒写。
- [x] T004 在 src/overlay/delivery/plan.ts 与 scripts/delivery/package.mjs 保持依赖组和时钟，按 data-model.md 分模式复算校验，保留旧媒体探测，暂不开放 hybrid。

## 3 US1 · P0 第一关（FR01、02、05、06、08）

独立验收为 G1。只需一个标题和一段独立透明动效。

- [x] T005 [P] [US1] 在 src/overlay/delivery/capabilities.ts 限测试配置，仅接受显式同意简化的 kinetic-focus.title，按 src/stage.ts 记录字体就绪后的实测框和断行。
- [x] T006 [P] [US1] 在 scripts/jianying/assemble.mjs 按 contract.md 实现最小外部组装入口，仅写新目录，校准文字坐标和字号，分轨放置并读回核对引用。
- [x] T007 [US1] 在 scripts/deliver.mjs 接入 T005，输出纯文字和独立透明整组、源快照、预览与报告，核实没有重复标题视频，无宿主时包仍可验。
- [x] T008 [US1] 在 scripts/verify-010/package.mjs 跑通 T003，检查 T006 对 T007 产物的轨道、绑定、时间、不可用提示和二次写入保护。
- [x] T009 [US1] **第一道真机验收** 按 plan.md G1 在 Windows 剪映改长标题、单移动效 12 帧、保存退出并重开验证。将脱敏结果记入 quickstart.md，失败停止扩展。

## 4 US2 · P0 选择可编辑文字（FR01–04）

独立验收为 A/C/D。可编辑范围与实际产物一致，强制要求不满足时阻止交付。

- [x] T010 [P] [US2] 在 scripts/verify-010/text.mjs 补空值、缺字体、超宽、署名、逐字、混色、手调布局、未知卡、斜杠与竖线、必需字段测试。
- [x] T011 [P] [US2] 在 scripts/verify-010/groups.mjs 验证 compare-split、计数、排序、路径和图表不拆数值，回源把 70 改 75 后整组一致。
- [x] T012 [US2] 在 src/overlay/delivery/capabilities.ts 按构建、画幅、变体和参数判定三个 kinetic 主标题与 quote-lockup.quote。按组件处理标记和分行，副文案独立保留或整卡回退，简化须逐项同意。
- [x] T013 [US2] 在 src/components/DeliveryPanel.tsx 展示可改字段、保真或文字优先、缺字风险和损失。提交时在 src/overlay/delivery/plan.ts 复算必需项，拒绝静默降级。
- [x] T014 [US2] 在 quickstart.md 记录 A/C/D 双画幅试剪与 T010–T011 结果，仅登记已验证组合，未通过的保持整卡或拒绝。

## 5 US3 · P0 工程完整性（FR05–08）

独立验收为 E/F。重开后素材在线、轨道无重复、节目时长不变。

- [x] T015 [P] [US3] 在 scripts/verify-010/tracks.mjs 测未选段、人声、配乐、原生字幕保留和去重，无剪辑计划不新增声音或转场。
- [x] T016 [P] [US3] 在 scripts/jianying/binding.mjs 按 contract.md 写独立 binding.json 和四阶段证据，缺片段 ID 时标 unverified，复核绑定与媒体指纹。
- [x] T017 [US3] 在 scripts/jianying/assemble.mjs 接入分轨、可读标签和绑定。仅按显式计划在前片尾设原生闪黑、按目标轨加淡化包络，检查两侧余量、叠层、增益和句尾。缺资源或余量列手工项，禁止插黑。
- [ ] T018 [US3] 按 quickstart.md E/F 实测正常与短片、缺资源、跨切点，核对原生面板。双画幅各导出 12 秒，记录首中尾误差均小于一节目帧及音轨检查结果。

## 6 US4 · P1 一款分层卡（FR03、05、06）

独立验收为 B。未通过时保留 P0，不能标记分层可用。

- [ ] T019 [US4] 在 scripts/verify-010/decor.mjs 用短、长和换行文案测 kinetic-focus 的 underline 与 frame 是否跟字。无法解耦时在 research.md 记录固定尺寸候选或无合格项。
- [ ] T020 [US4] 仅对 T019 合格组件在 src/effects/packs/ 下增加测量后隐藏字形的绘制路径，保持阴影、几何和时钟，禁用清空参数、跟字高亮和字形遮罩拆分。
- [ ] T021 [US4] 在 scripts/deliver.mjs 与 scripts/delivery/package.mjs 支持装饰在下文字在上的 hybrid，校验层序和共同区间。全透明退纯文字并复查必需项，禁止空片。
- [ ] T022 [US4] 在 scripts/jianying/assemble.mjs 配对轨道，不支持锁定则提示同移或整卡。按 quickstart.md B 双画幅开关两层、验残字、改长字、同移 12 帧并重开，通过后才在 src/overlay/delivery/capabilities.ts 开放。

## 7 交付复核

- [ ] T023 在 scripts/verify-010/ 汇总测试，运行新增用例、scripts/verify-009/ 相关回归、npm run build 和 npm run check:cards，记录 Windows/WebView2 与 002 双画幅基线结果。
- [ ] T024 在 ../../README.md 和 quickstart.md 列出适用构建、损失、人工替代步骤、验收提交和未测边界，分开报告 P0 与 P1，检查无私人素材、路径或字体入库。

## 依赖与交付顺序

T001–T004 → T005 与 T006 可并行 → T007–T009。G1 通过后，US2 和 US3 可分别推进，各自先并行执行标有 [P] 的两项再集成。P0 两项通过后再试 US4。无合格候选则跳过 T020–T022 并注明原因。T023–T024 在 P0 交付时执行，P1 有变更再复跑。
