# 003 动效编辑台精修 · 实施任务

依据[规格](spec.md)、[计划](plan.md)、[数据模型](data-model.md)、[交互契约](contracts/editor.md)、[文件契约](contracts/overlay-document.md)及[验收手册](quickstart.md)。下文的 src/、scripts/、public/ 和 package.json 均相对 motion-playground/。实施进度见各任务的复选框。

## 阶段一 · 共用验收环境

- [X] T001 在 scripts/verify-003.mjs 建立薄的分场景验收入口，在 package.json 登记 verify:003。复用 scripts/verify-002.mjs 及 scripts/verify-002/ 下已有的本机浏览器驱动、几何量测与媒体工具；按需提取共用函数。提供 baseline、US1～US4 和汇总入口，让同批运行共用临时项目、编辑服务和浏览器，支持只重跑失败场景。
- [X] T002 产品改动前用 scripts/verify-003.mjs 从普通编辑台导入佩雷斯 MP4、字幕与编排，记录 22 秒的帧号、两张卡的舞台外框及同组关系，保存 public/demo/demo-overlay.json 的未手调横屏参考帧。记录输入摘要、基线提交和字体/画幅/帧率。首成员提前退场、卡内素材和数字边界优先从同一案例派生最小副本，原始材料只读。

## 阶段二 · 共用基础

- [X] T003 [P] 在 src/overlay/export-preset.ts 复用导出帧率分子/分母，统一帧号、时间与左闭右开可见区间；用 scripts/verify-003.mjs 的纯计算断言覆盖 24、30 和横屏 30000/1001、相邻卡边界、末帧及无可采样帧的极短卡。
- [X] T004 [P] 在 src/overlay/types.ts 按文件契约扩展 v1 解析及回写：refinement.schema 为整数 1，组有完整顺序、分画幅原点和正数 fit，卡按 id 存 base/current，模式为 auto、group、free；group 必有组名。限定已知画幅、合法模式、有限坐标、正有限倍率；清理失效引用，保留旧参数、默认横屏和合法空卡数组。未知版本提示并保护原稿。通过纯数据往返核对时间排序、独立 paintOrder、缺失及无效扩展。

## 阶段三 · US1 在当前帧改卡（第一波，最小可验收版本）

- [X] T005 [P] [US1] 在 src/components/TimelineBar.tsx、src/components/Sidebar.tsx、src/components/ParamsPanel.tsx 与 src/App.tsx 拆开选中和定位。覆盖色块按下与松开、列表、上下键与画布；选卡暂停留帧，离场卡标注状态与起止时间，提供显式定位及成品逐帧入口，保留原有快移。
- [X] T006 [P] [US1] 核查 src/effects/registry.ts 注册的 20 张卡，按时间轴注入、组件自走、CSS 过渡及媒体分类。在 src/effects/useAnimation.ts、src/effects/hud/useTimelineTime.ts 和 src/effects/FxSpeedScope.tsx 统一目标帧取样，补齐实际受影响的卡；入场延迟、呼吸、退场与倍速各按既有语义生效一次，效果库仍可自走重放。
- [X] T007 [US1] 在 src/App.tsx、src/components/Canvas.tsx、src/ExportView.tsx 和 scripts/export-frames.mjs 接通 T003/T006。区分预挂载与可见，时间轴驱动的 CSS 动画只推进一次。暂停、连续 seek 和回环仅展示最新定位的媒体帧；截图前等待布局及目标素材就绪。
- [X] T008 [US1] 用 scripts/verify-003.mjs 验 FR-01、FR-02 / SC-01：在 22 秒通过三入口和跨时段选卡，偏移均为零帧；对进场、滚动、退场逐一比较顺播、直接定位、倒退及暂停两秒的画面。按 quickstart.md 对照真实短 MOV 的相同帧；录下帧索引、卡面、边界及素材图像差异，保留样片供后续回归。

阶段三本机验收见 quickstart.md。佩雷斯 22 秒选卡偏移均为 0 帧，20 张卡通过时间轴取样，数字卡和卡内视频已与真实 MOV 对照。

## 阶段四 · US2 独立摆放、分组与恢复（第一波）

- [X] T009 [P] [US2] 在 src/components/VerticalCardFit.tsx 和 src/stage.ts 接入 T004 的稳定组原点、顺排和按画幅设计坐标。按实际同时出现的成员求自动适配，手调从显示位置接管；共享求解单卡与整组、对角缩放和画布裁限，安全线仅提示手动越界。
- [X] T010 [P] [US2] 在 src/App.tsx 将撤销起止改为编辑事务，接好撤销/重做可见入口。支持预览、提交、Esc/指针取消及无变化退出；保留已有加删卡、时间线改动的历史，跨手势不因间隔短而合并。
- [X] T011 [US2] 在 src/components/Canvas.tsx、src/components/ParamsPanel.tsx、src/App.tsx 和 src/ExportView.tsx 共用 T009 的构图。暂停时显示编辑框与四角手柄；滚轮、滑杆、手柄共用限值及实际倍率反馈，区分单卡、部件及显式整组拖动。透明输出排除辅助框，层级可跨组调整且与顺排独立。
- [X] T012 [US2] 在 src/App.tsx、src/overlay/types.ts 和 src/components/ParamsPanel.tsx 接通脱组、按卡恢复位置大小及兼容换型。首次手调前存原摆放；旧稿取导入基准，手插卡取插入基准。关联成员、原点及倍率随手调 JSON、草稿和导出作业传递。恢复保留后改文案，撤销换型恢复原参数。
- [X] T013 [US2] 用 scripts/verify-003.mjs 验 FR-03～FR-07 / SC-02、SC-03、SC-04 的摆放操作。对比三种缩放、另一卡尺寸、越界导回及终端画布边界；在首卡退场前后一帧测组原点，检验调层、脱组、跨画幅恢复及改三处文案后归位。拖动停一秒再松手仍可一步撤销，取消手势无记录。横竖各取一帧，手调后实际 MOV 同帧对照；复用本批素材与导出链。

阶段四本机验收见 quickstart.md。稳定组原点、三入口缩放、画布边界、脱组与恢复、撤销与重做、JSON 重开及透明 MOV 同帧已核对。

## 阶段五 · US3 数字、文案与输入焦点（第一波）

- [X] T014 [P] [US3] 在 src/effects/hud/StatProof.tsx、RankBars.tsx、RingMetric.tsx、GrowthCurve.tsx 及其实际默认值处，分离数值解析和显示。校验负号、末尾零、分母、滚动中间位和终值；保留列表语法与文案标点。歧义排名旧串沿用历史解析，独立数值编辑可准确粘贴。默认文案或参数有改动时运行 npm run sync:cards 并核对四入口。
- [X] T015 [P] [US3] 在 src/components/ParamsPanel.tsx 与 src/App.tsx 接入 T010 的字段事务。支持合法值同帧预览、暂存半成品、IME 选词优先、单行 Enter、多行 Ctrl+Enter、「完成」、点击画布/时间轴及 Tab 导航。切卡时把编辑提交给原目标；完成后空格能从原位播放。
- [X] T016 [US3] 用 scripts/verify-003.mjs 验 FR-08、FR-09 及 FR-06、FR-07 / SC-04、SC-05：旧值 -12,345.60 在支持该精度的字段与成片显示 -12345.60；校验多行列表及普通逗号。逐项验证文字、恢复和换型的一步撤销/重做、跨卡提交及焦点。用 scripts/verify-002/desktop.mjs 的 WebView2 连接方式集中复核选框命中与真实桌面焦点；中文候选确认按下方取证规则执行。第一波单独汇报。

## 阶段六 · US4 草稿与循环（第二波）

- [X] T017 [P] [US4] 在 src/App.tsx、src/components/Preparation.tsx、src/overlay/production.ts 的现有保存和恢复路径接入正式编辑会话、项目标识、修订与成功时间。区分保存中、成功、失败、重试及 JSON 交付。修复删到零张卡后的保存、恢复入口、空稿导出与重读。显式放弃、示例、切项目及迟到回调保护当前正式稿，沿用原存储键与目录授权。
- [X] T018 [P] [US4] 在 src/components/TimelineBar.tsx 增加显式循环入口与状态；操作可用性、目标卡及停止事件由上层传入，覆盖无选区与极短不可采样区间。
- [X] T019 [US4] 在 src/App.tsx 接入 T018、T003 和 T007 的播放控制。有口播及无口播均在结束帧之前回环，先处理回环再处理片尾。切换选区保留目标，删除目标或换稿结束循环；主动退出从当前位置继续。
- [X] T020 [US4] 用 scripts/verify-003.mjs 验 FR-10、FR-11 / SC-06、SC-07。在同一临时配置中重开检查字幕和零卡稿；注入一次写入失败，验证仍能交付 JSON，重试后记录最新成功。分别循环有口播及纯编排两轮，核对同屏卡、片尾、切选区、退出及删除目标。第二波单独汇报。

阶段六本机验收见 quickstart.md。零卡草稿、写入失败后的 JSON 交付与重试、有口播和纯编排的回环均已通过。

## 阶段七 · 合并验收与交付

- [X] T021 在 package.json 对应的 motion-playground 目录运行 npm run build、npm run check:cards。按 specs/003-refine-overlay-editor/quickstart.md 汇总 SC-01～SC-07、横屏基线、竖屏构图和真实 MOV 的 ffprobe/抽帧证据，标明版本、时间点及任何缺证。保留已通过且对应最终相关代码的结果，若渲染或共享播放逻辑后续改动则重跑受影响场景。仅将用户可见的操作更新写入 README-KAI.md。

## 依赖与可并行工作

T001 → T002 → T003/T004。US1 为首个可独立演示的交付，US1～US3 合为第一波；完成第一波再交付 US4。验收任务在本故事实现集成后执行。

| 故事 | 可独立推进的任务 | 汇合点 |
|---|---|---|
| US1 | T005 选卡与 T006 计时 | T007 → T008 |
| US2 | T009 几何与 T010 历史 | T011 → T012 → T013 |
| US3 | T014 卡内格式化与 T015 字段操作。若排名行拆分需改同一面板，待 T015 完成后集成该控件。 | T016 |
| US4 | T017 草稿与 T018 时间轴入口 | T019 → T020 → T021 |

## 精简验收安排

一台现有 Windows 电脑承担验收。常规路径用 Node、Puppeteer 和 FFmpeg 执行；纯数据检查共用同一入口，无需启动 UI。浏览器场景共用一份临时配置及佩雷斯案例；按需载入仓库横屏示例。真实导出仅取能证明目标行为的短片，12 帧管线样片可与合适的行为样片合用。24/30 与横屏旧帧率优先做帧号计算对照，003 不重复执行 002 的整套八档导出。

桌面专属行为集中在 T016，一次启动本版真实 EXE，优先经现有自动化连接检查。合成 composition 事件可证明程序处理顺序；系统中文输入法的候选确认须观察真实候选提交、文本内容和焦点。先尝试本机原生自动化。确实无法取得这项证据时，仅把该动作合并成一次简短人工复核，说明已通过部分与具体缺口。常规流程无需 Kai 值守或逐步截图。

每个阶段结束汇报改动文件、已执行命令、证据、未通过项与下一阶段。通过结构检查表示任务单可执行，产品验收以实现后的实际结果为准。
