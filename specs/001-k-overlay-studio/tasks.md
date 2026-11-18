# 001 开发任务 · K-Overlay-Studio 单次制作

依据[需求规格](spec.md)、[开发计划](plan.md)、[文件与状态](data-model.md)、[单文件交付约定](contracts/agent-handoff.md)及[已确认原型](references/overlay-studio-redesign.html)。路径均从仓库根目录算起。[P] 表示在本阶段前置项完成后可与注明的任务并行。复用一套临时制作目录、一份短 SRT 和现有示例，阶段检查尽量随实现执行。

## 阶段一 · 准备

- [X] T001 在 `motion-playground/package.json` 所在目录运行现有 build、check:cards，确认开发服务可用；用 `motion-playground/public/demo/demo-overlay.json` 在现有导出视图取一张横屏基准帧，记录时刻和卡片。准备临时 Word、Video/B-roll 和验收样稿供各阶段复用。

## 阶段二 · 共用的本机目录入口

- [X] T002 在 `motion-playground/vite.config.ts` 注册本机目录处理入口，接受用户指定的制作根目录并返回实际位置与显示名；统一推导 Word、Projects/overlay-studio/agent、edited（与 agent 同级）及 Video/B-roll 的位置。写入限所选目录内的约定目标，输出子目录按需创建。沿用现有 Vite 服务。

## 阶段三 · US1 交字幕（P1）

目标是只凭字幕生成一条可复制的指令，读回一份候选稿。独立验收用固定交稿走完准备页；真实 Agent 的一次指令验收可单独执行。

- [X] T003 [P] [US1] 在 `motion-playground/vite.config.ts` 接入字幕枚举、原始字节 SHA-256 和固定交稿文件读取；在 `motion-playground/src/overlay/srt.ts` 复用现有解析计算有效条数及时间范围，只计结束晚于开始的字幕。返回实际字幕、业务规则和偏好路径供复制指令使用。
- [X] T004 [P] [US1] 在 `motion-playground/src/overlay/handoff.ts` 按 `specs/001-k-overlay-studio/contracts/agent-handoff.md` 组织可复制指令及候选解析。先读取显式画幅、字幕相对路径、原始字节摘要及 missing（“无待补项时是空数组”），再用 parseOverlay 核对卡片；报告失配、损坏或未知卡，候选不写入编辑稿。普通 JSON 导入继续沿用旧解析。
- [X] T005 [P] [US1] 更新 `.claude/skills/overlay-fx-generator/SKILL.md` 的工作台交接方式：先分段、用现有卡与可信素材，只向 `Projects/overlay-studio/agent/overlay.json` 写本轮结果；保留独立使用技能的方式，运行现有四入口同步命令。
- [X] T006 [US1] 在 `motion-playground/src/components/Preparation.tsx` 实现原型准备页：输入目录，单份有效字幕自动选、多份列名，显示文件名/条数/时间范围；允许填写本期要求、选画幅与可选素材。下一步依次突出添加字幕、复制指令、读取结果，提供查看/手动复制及候选摘要。
- [X] T007 [US1] 在 `motion-playground/src/main.tsx` 和 `motion-playground/src/App.tsx` 接入准备页，普通启动直达，保留独立导出视图、异常恢复、显式恢复可读旧草稿、独立示例与手动编辑入口。读取成功先预览，确认时再核对当前输入并交给现有时间轴。用同一临时目录和 Puppeteer 验首次/再次启动、单选/多选字幕、候选卡数及确认应用（SC-001）。
- [X] T008 [US1] 按 `specs/001-k-overlay-studio/contracts/agent-handoff.md` 在临时制作目录用 Codex、Claude Code 各开一个干净会话，优先用各自命令行提交工作台生成的一条指令，分别读取并核对交付文件与页面卡数（SC-002）。缺某一运行环境时保留该项待验，可继续 US2。

## 阶段四 · US2 调稿并交片（P1）

可通过手动导入既有 JSON 独立验收。用户完成选卡、改文案、移动一秒、试切画幅、导出短 MOV，并能从手调 JSON 找回修改。

- [X] T009 [P] [US2] 在 `motion-playground/src/App.css` 和 `motion-playground/src/components/TopBar.tsx` 按原型完成深炭灰/青绿色工作区、面板层次、选中反馈和顶栏目录名、画幅、导出入口；布局包含左侧素材/卡库、中间预览、右侧参数、底部时间轴。
- [X] T010 [P] [US2] 在 `motion-playground/vite.config.ts` 接入手调 JSON 和 MOV 定向交付。沿用 `motion-playground/scripts/export-frames.mjs` 的渲染及音效合成，完成后只交付最终 MOV。遵守“同名手调 JSON 或 MOV 再次导出时加序号。手工开工且无 SRT 时用本期目录名作为文件名前缀。”返回实际路径；若仅交付失败，保留原 MOV 并支持单独重试复制。
- [X] T011 [US2] 在 `motion-playground/src/App.tsx`、`motion-playground/src/components/Sidebar.tsx` 和 `motion-playground/src/components/TimelineBar.tsx` 连接新布局与现有选卡、卡库/素材切换、播放定位、参数微调。接入候选和编辑稿分离：记录已应用内容，重读不追加卡、不复原手改，只有确认替换才换稿。重新开始时给未导出手调稿保留导出机会。
- [X] T012 [US2] 在 `motion-playground/src/App.tsx` 接入顶栏画幅控件：“取消试切只丢弃临时画幅”。新作默认 9:16，旧稿缺省 16:9；确认后按新画幅导出，保留原文案、参数、时间。沿用 `motion-playground/src/stage.ts` 与 ExportView 的双画幅几何。
- [X] T013 [US2] 在 `motion-playground/src/App.tsx` 将本期手调 JSON 和透明 MOV 操作接到 T010；分别显示 edited/ 与 B-roll 的最终文件路径。手调 JSON 使用 OverlayDoc v1，保留素材引用，支持导回继续编辑。交付失败显示可用的恢复操作。
- [X] T014 [US2] 按 `specs/001-k-overlay-studio/quickstart.md` 用一次 Puppeteer 会话核对原型面板、时间轴选卡、预览和参数联动、试切/取消/确认及 JSON 导出再导入。用同一手改稿自动对照文案、时间、卡数，覆盖重复读取、取消替换、旧字幕和损坏交稿；一次轻量写入失败模拟核对原 MOV 可重试交付（SC-003、SC-005、SC-007）。原型和工作区各取同尺寸截图，用于核对实际布局。
- [X] T015 [US2] 通过 `motion-playground/src/ExportView.tsx` 渲染横竖各一帧，按 T001 核对横屏、按仓库安全区核对竖屏。用正常编辑台触发短导出并覆盖 `motion-playground/scripts/export-frames.mjs` 的 30fps、12 帧链路，检查 B-roll 文件位置，用 ffprobe 核对尺寸、帧率、透明像素格式和音轨，选含可听音效的小样留给收尾抽查（SC-004）。

### P1 本机验收记录

- 准备页与编辑台通过 Windows Edge 无界面浏览器回归。覆盖单份和多份字幕、复制正确指令、候选确认、拒绝替换、重复读稿、损坏交稿、同名字幕更新、画幅试切、旧稿恢复和手调 JSON 导回。
- 横屏示例第 14 秒与改前帧逐像素相同。竖屏章节卡样张的非透明内容位于安全区。12 帧脚本样片与编辑台短片均经 ffprobe 验证为 1080×1920、30 fps、带透明通道和 PCM 音轨的 ProRes MOV。
- 用被占用的 B-roll 路径触发交付失败。恢复目录后，重试复制与原 MOV 逐字节一致；再次导出生成带序号的文件。
- T008 通过。Codex 干净会话单指令交稿 3 张，工作台读回并应用 3 张。Kai 用 Claude Code 交互会话单指令交稿 2 张，无权限弹窗，工作台读回并应用 2 张。已核对交稿目录仅有 overlay.json，字幕 SHA-256 一致。

- 剪映抽验通过。Kai 用彩色网格底轨和约 7 秒的透明 MOV 在剪映实测，确认透明区域透出底轨，约 0.75 秒和 3.75 秒的两个提示音均可听见。

## 阶段五 · US3 统一名称与入口（P2，本期交付）

独立验收为核对现行自称、用新名实际启停、打开旧编排及示例、查看完整授权。Windows 和 macOS 各自只走一次真实启动/停止。

- [ ] T016 [P] [US3] 统一 `motion-playground/start-overlay-studio.bat`、`motion-playground/停止 Overlay Studio.bat`、`motion-playground/stop-overlay-studio.ps1`、`motion-playground/启动 Overlay Studio.command` 的文件名和互相调用为 K-Overlay-Studio；保留 macOS 前台 Ctrl+C 停止方式及可执行权限。
- [ ] T017 [P] [US3] 以 `motion-playground/index.html`、`README-KAI.md`、`安装指南.md`、`操作指南.md`、`更新指南.md`、`AGENTS.md` 和 `.claude/skills/overlay-fx-generator/SKILL.md` 为入口扫描现行自称，一并更新界面、示例、开发交接与其余维护中文档，提供旧入口到新入口说明并同步四套技能。关于页提供原署名与完整许可；保留历史证据、授权原文和旧数据兼容标识。
- [ ] T018 [US3] 按 `specs/001-k-overlay-studio/quickstart.md` 用名称扫描与命令行实际启动/停止核对 T016、T017；以 HTTP 就绪及停止结果确认服务，复用无头浏览器打开关于、旧稿和示例（SC-006）。另一系统缺席时把真实启停标待验，脚本语法检查单列。

## 阶段六 · 收尾

- [ ] T019 · 001 整体验收。P1 的 build、check:cards 和剪映抽验均已通过，见本机验收记录。待 US3 完成后重跑 build、check:cards，结合 `specs/001-k-overlay-studio/quickstart.md` 汇总 P2 的平台启停验证及仍缺环境的项目。若 P2 改动涉及导出，再检查剪映透明和音效。

## 依赖、并行与交付顺序

```mermaid
flowchart LR
    A["T001 基线"] --> B["T002 本期目录"]
    B --> C["US1 准备与候选稿"]
    B --> D["US2 从手工导入开发编辑与输出"]
    B --> E["US3 脚本与现行名称"]
    C --> F["整体验收 T019"]
    D --> F
    E --> F
```

- US1 中 T003、T004、T005 可并行，T006 接入读写和解析，T007 接入应用，T008 使用最终指令。首个可用增量是从一份 SRT 拿到能在现有时间轴打开的编排。
- US2 中 T009 与 T010 可并行。T011～T013 合入工作区，T014、T015 复用同一短样。跨故事修改 App.tsx 或 vite.config.ts 时按文件顺序合入；完整的候选替换联调使用 T007。可先用普通 JSON 开发编辑与输出。
- US3 中先确定统一的新文件名，T016 改脚本，T017 可同时处理文档与入口清单；界面及技能的最终文字在相应文件功能改动后合入。T018 实际核对新入口。
- 第一版可用于实际交片的范围是 US1＋US2，001 完成交付包含 US3。外部 Agent、另一操作系统或剪映暂不可用时，其真实验收任务保持未勾选。其他开发及本机检查照常推进。延期范围见 [research.md](research.md)。

## 阶段七 · P1 查缺补漏

- [X] T020 · FR-001/008 · 隔离内置示例和浏览器草稿。打开示例前保留现有手稿，使用示例时保持旧草稿可恢复。
- [X] T021 · FR-002/006/007 · 根目录已填写时先读目录再开工。手编和导入旧稿接入准备页已选字幕，导入旧稿同时带上已选源视频。
- [X] T022 · FR-004/005 · 拒绝卡片参数类型错误的候选，给出卡号和字段，普通旧稿继续沿用原解析。
- [X] T023 · FR-007/008 · 同名视频上传使用独立地址，旧编排引用可读回原素材。应用候选时复用本窗口已经上传的同一份源视频。
- [X] T024 · FR-006 · 清空当前编排后保留已确认的画幅。
- [X] T025 · FR-002/004 · 准备页增加「选择 SRT 文件」与「选择 JSON 文件」。Windows Edge 通过文件选择器验证制作根目录留空和已读取两种情况，覆盖任意位置的 UTF-16 SRT、旧版 JSON、损坏文件、字幕不匹配、候选确认及重复应用保护。两份真实 Agent 交稿的固定路径读取回归通过。

P1 收尾通过。Windows 浏览器复测上述边界，重读并应用两份真实 Agent 交稿，复跑手调 JSON 导出与导回、B-roll 交付失败后的复制重试、同名输出加序号及横竖实帧。横屏实帧和原基准逐像素相同，竖屏样张位于安全区。最终 build 和 check:cards 通过，剪映实测结果见本机验收记录。P2 统一名称与入口及 001 整体验收仍待执行。
