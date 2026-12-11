# 002 任务清单 · Windows 编辑台与导出规格

依据 [需求规格](spec.md)、[技术计划](plan.md)、[数据与状态](data-model.md)、[接口约定](contracts/desktop-export.md)、[调研](research.md) 和 [验收指南](quickstart.md)。三条用户故事优先级均为 P1。下文代码路径相对于 `motion-playground/`，以 `specs/` 开头的路径相对于仓库根。验收产物路径相对于本机工作盘的独立验收批次目录，使用同一个 run-id 关联证据。

## 阶段一 · 准备

- [X] T001 按 `specs/002-desktop-export/quickstart.md` 核对分支和已有改动、Node、FFmpeg/ffprobe、导出浏览器、音效与工作盘空间；只读清点本地验收素材、编排和旧成品，记录版本、输入校验值及修改前 build、check:cards 结果至 `baseline/environment.json`。

## 阶段二 · 共用验收基础

- [X] T002 [P] 在 `scripts/verify-002.mjs` 接入 `package.json` 的 verify:002，按 suite、case-dir 和 run-id 分发验收；提供隔离服务/profile、证据目录、分项状态、退出码与本次进程回收。与产品共用的桌面端口被占时报告占用。
- [X] T003 [P] 在 `scripts/verify-002/fixtures.mjs` 生成可重复的横竖屏高分辨率四边色标与中心圆短片、聚焦卡前中后编排、两秒含透明/半透明/实体及已知起止点的动效样例；将测试底片与真实素材分开标识。

## 阶段三 · US1 看全口播素材（P1，首个可用成果）

**独立验收**：用已有编辑台打开测试原片，默认完整显示。用户改变窗口大小、切换编排或离开人物框后仍能看到完整构图。

- [X] T004 [P] [US1] 在 `scripts/verify-002/preview.mjs` 实现修改前后均可运行的普通预览核验：从文件输入分别先导 MP4、先导 JSON，等待实际解码与 seek；保存同时间测试原片参考图、预览图和差异图，另测异画幅留边、两种窗口大小、侧栏和时间线可用性。
- [X] T005 [P] [US1] 在 `scripts/verify-002/geometry.mjs` 记录修改前的聚焦进场/框内/离场及两画幅导出视图截图，断言横屏几何 120/700/1220/96 与竖屏安全区；固定时间、字体和环境以供修改后对照。
- [X] T006 [US1] 先运行 T004、T005 留存基线，再在 `src/App.css`、`src/components/Canvas.tsx` 修复普通视频实际宽高、居中等比适应；在 `src/App.tsx` 的导入/替换流程恢复默认倍率。聚焦状态继续使用 camGeom 和既有裁切。
- [X] T007 [US1] 按 `scripts/verify-002/preview.mjs` 重跑测试原片、四边标记和聚焦样例，比较修改前后结果，写入 `preview/result.json`。分别记录裁切和 HEVC 解码结果；桌面引擎的测试原片实测由 T021 接续。

## 阶段四 · US2 选择导出规格与目录（P1）

**独立验收**：通过正常面板/API 生成横竖各四档并从指定目录取到 MOV 和 WebM；可单独验证编码、发布与失败处理。系统弹窗及重启记忆的实机证据在 T022 集成。

- [X] T008 [P] [US2] 在 `scripts/verify-002/export.mjs` 编写正常面板与作业接口的八档短导出验收，另测缺省旧作业、旧横屏 29.97、预设冲突、无效规格及并发提交。保存实际请求、状态和双格式产物清单。
- [X] T009 [P] [US2] 在 `scripts/verify-002/media.mjs` 实现独立成品核验：逐份解码、核尺寸/帧率分数/帧数、MOV 4444 与 BT.709、WebM VP9 alpha、双底色下的透明边缘和音效时间；归一到 720 后构图误差最多 2 像素，已知起止点误差最多一帧。
- [X] T010 [US2] 在 `src/overlay/export-preset.ts` 定义前后端可共享的解析约定：“resolution 为 1080p 或 720p；整数 fps 为 24/1 或 30/1。横屏另支持旧 1080p、30000/1001。”依据画幅推导尺寸；保留 doc、duration、base、scale、delivery 等旧字段及无预设作业行为，拒绝互相矛盾的 fps。
- [X] T011 [US2] 在 `scripts/export-frames.mjs` 和 `scripts/export-frames-nosandbox.mjs` 消费统一解析出的作业参数。帧号从 0 起，覆盖 [0, duration)，总帧数向上取整；抽帧、采样和编码共用有理帧率。保留逻辑画布，编码阶段等比输出 720 或 1080；保留 MOV 预乘透明、WebM 透明和既有混音。
- [X] T012 [US2] 在仓库根下的 `motion-playground/vite.config.ts` 接入导出参数及桌面授权目录登记：会话身份验证、目录句柄解析、写前/发布前复核、单任务锁；保留无句柄作业的原默认路径，清楚反馈目录失效或不可写。
- [X] T013 [US2] 在 `scripts/export-frames.mjs`、`scripts/production-api.ts` 与 `vite.config.ts` 按目标卷临时写入并独占发布，保留同名已有文件、配套说明及原 B-roll 交付重试；处理路径重合、双格式部分失败。提交与状态轮询均返回实际路径及各项结果，只在两种成品均发布成功后更新最近目录。
- [X] T014 [US2] 在 `src/components/TopBar.tsx`、`src/App.tsx` 接入档位和目录选择；提交前显示尺寸、帧率、路径，取消维持原选择，失败显示可采取的操作；浏览器旧入口保留默认路径，桌面使用宿主句柄。
- [X] T015 [US2] 在 `scripts/verify-002/destination.mjs` 实测中文目录、同名、目标失效、部分发布失败、B-roll 重试；结合 T008、T009 生成 `export/manifest.json`，核实 8 MOV + 8 WebM、两秒对应 48/60 帧及两个旧调用场景。此步可用测试宿主登记目录并标注证据层级。

## 阶段五 · US3 双击 EXE 进入编辑台（P1）

**独立验收**：在项目目录以外启动真实 EXE，通过窗口标题、图标、独立窗口及原编辑布局核实启动；重复启动、退出、端口被其他程序占用均有可观察结果。

- [X] T016 [P] [US3] 在 `scripts/verify-002/desktop.ps1` 编写真实 EXE 的启动、重复启动、外部端口占用、关闭和子进程回收检查；隔离用户配置，保留进程及窗口证据。
- [X] T017 [P] [US3] 在 `desktop/build.ps1` 与 `package.json` 提供 build:desktop，锁定适配本机 Framework 的官方 WebView2 SDK，校验编译器、x64 loader、依赖及图标资源，生成伴随项目使用的 K-Overlay-Studio.exe。
- [X] T018 [US3] 在 `desktop/Program.cs` 和 `vite.config.ts` 完成具名 WinForms 窗口、WebView2 固定 profile、单实例唤醒、本地服务握手与隐藏启动；由 EXE 位置定位项目，在 localhost:5177 禁止自动打开浏览器，保留现有中间件和旧启动入口。
- [X] T019 [US3] 在 `desktop/Program.cs` 连接来自本机顶级受信页面的原生文件夹选择，使用本次服务凭据登记目录并返回 selected/cancelled/error；恢复最近成功目录，失效可重选，默认模式关闭测试调试连接。
- [X] T020 [US3] 在 `desktop/Program.cs` 处理运行依赖缺失、无关进程占端口及导出中退出，允许等待或取消，回收自有服务与导出子进程；用 `scripts/verify-002/desktop.ps1` 验证无关进程不受影响，窗口内有可读提示。
- [X] T021 [US3] 在 `scripts/verify-002/desktop.ps1` 通过实际桌面引擎打开本地验收 HEVC 测试原片并取帧；若不支持解码，在 `vite.config.ts` 与 `src/App.tsx` 接入本机 FFmpeg 临时预览副本，验证时长、音轨、比例、测试原片完整及临时文件回收；若原生通过，记录实测即可。
- [X] T022 [US3] 运行 `scripts/verify-002/desktop.ps1`，用真实 EXE、原生文件夹窗口及 WebView2 编辑台完成本地验收导入、预览、中文目录选择、实际导出和重启；复测取消与路径失效，记录至 `desktop/result.json`，核实 US2 与 US3 的完整交接。

## 阶段六 · 总验收和 剪映交接

- [X] T023 更新公开使用说明 的启动、目录与四档选择说明；依 `specs/002-desktop-export/quickstart.md` 在同一版本重跑 build、check:cards、build:desktop、preview/export/desktop，汇总独立结果、版本、成品位置和待验项至 `acceptance/local.json`。
- [X] T024 在 `scripts/verify-002/g5-handoff.mjs` 实现并执行 g5-handoff；从通过检查的同一批次提取八个新 MOV，按横/竖 × 24/30 配底片、带帧号参考图、轨道偏移/起止时间、操作单和八行结果表，校验哈希与相对路径，在另一目录解包复查。交付一个包，报告路径、大小与 SHA-256，状态为“Windows 剪映待验”。
- [X] T025 在 Windows 剪映按包内 `G5/操作单.md` 集中验证四条剪映时间线，每条放入 720p 和 1080p 两份 MOV；记录剪映版本、透明、构图与进出帧，回传覆盖八档的短成片或带时间码截图。2026-11-21 已收到四份短成片，剪映具体版本号未记录。
- [X] T026 Agent 依据 `G5/结果表.md` 和剪映实机证据逐档对照，写入 `acceptance/g5.json` 并与本机结果汇总；证据缺失保留待验，失败项注明档位、时间点和复测方法。八档透明、构图和时间均通过，进出误差均为 0 帧。

## 依赖、并行和交付顺序

1. T001 → T002、T003 → 三条故事。先落地 US1 的 T004–T007，作为可在旧编辑台独立验收的最小成果。
2. US1 可并行 T004/T005（普通视频与几何基线）；US2 可并行 T008/T009（作业流程与媒体分析）；US3 可并行 T016/T017（窗口验收器与构建准备）。同一个应用配置、服务端口或作业输出目录的写操作串行。
3. US2 的预设、编码和文件验收可以先做；US3 可独立完成宿主启动。T019 接 T012 的目录登记；T022 依赖 T007、T015、T019–T021，补齐真实窗口的跨故事验收。执行 T008/T009 的通过判定在 T015，执行 T016 的通过判定在 T020/T022。
4. T023 → T024 → T025 → T026。Agent 做到可迁移包交付，只有 T025 需要一台装有剪映的 Windows 机器。每阶段结束汇报当前状态、改动文件、验证命令与结果、遗留问题和下一步。
