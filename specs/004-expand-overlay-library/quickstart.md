# 004 核心验收指南

以下是实施完成后由 Agent 执行的验收。工作目录为仓库内 motion-playground。准备 Node ≥22.12、锁定依赖、Puppeteer Chrome、ffmpeg 和 ffprobe。选择同一份短 SRT、与它匹配且可识别人物位置的口播片段、可追溯的数据与一份旧编排。使用独立临时工作目录和导出目标，复用 verify-002/editor.mjs 与 verify-003 的无头取帧方式。

## SC-001 · 卡库与风格

实施期间更改注册和默认文案后执行：

```powershell
npm run sync:cards
npm run build
npm run check:cards
```

扩展现有自检，使其比较由指定来源包取得的稳定 ID 集合、实际注册结果及四入口技能卡表。通过标准为唯一 ID 501 个、原 20 个全部可用、无缺项或重复。在编辑台用无头脚本查「瀑布图」、筛财经风，再清空条件确认恢复全量。

## SC-002 · 交稿往返

用上述 SRT 各执行一次快排和精编，按同一指定风格挑新增卡。通过工作台的「复制给 Agent」「读取编排结果」「应用到时间轴」验证字幕身份、画幅、kind、素材缺项和精编检查说明。通过现有导入入口打开旧稿并做一次编辑。可复用 public/demo/demo-overlay.json 作横屏旧稿。证据记录两份交稿文件和实际应用结果。

## SC-003 · 构图与透明 MOV

在短稿中放入 pro-bars、财经图表和字幕，令口播画面在开关切换期间清晰可辨。Agent 在无头编辑台同帧切换 Off/On，保存回读，核对卡点、文案、手调参数和人物位置。在 9:16 与 16:9 导出视图各取一帧核对几何。复用同一工作服务与时间点。

```powershell
npm run dev
```

服务就绪后，在另一进程内写入导出 job（doc 含实际可读的 cam 路径和当前编排，base 指向服务，使用 1080p、30 fps）。调用现有实际入口：

```powershell
node scripts/export-frames.mjs "$jobFile"
ffprobe -v error -show_entries stream=codec_name,pix_fmt,width,height,r_frame_rate -of json "$outputMov"
```

变量由验收程序填入实际路径。短片含关、开及还原后的画面，长度覆盖作者过渡，短段可从现有样稿裁取。用 FFmpeg overlay 将 MOV 叠回同一时间的底片，抽取与预览对应的帧；检查 Off 的底轨原人物、On 的单一缩放人物和过渡结束后的透明区域。K 的画幅、30 fps、ProRes alpha、片长及有声样稿的声音均须符合所选预设。沿用一个短样覆盖人物试点和最终回归，保存代表帧与探测结果。

### Phase 4 沿用 SC-003 验证提速

同机、同源、同设置保留 Phase 3 稳定版短片的耗时与成片。最终阶段用同一短样记录优化后耗时、空白帧复用数、所抽媒体区间和缓存命中；第二次独立导出用于核对跨作业复用。在支持的组合下启用并行与流式编码，记录实际生效项并复查既有代表帧、声音和透明合成。短样未触发的路径标为未验证；耗时没有改善时记录实测值并定位瓶颈，避免据此宣称提速。

## Phase 1 验收记录

2026-11-28 本机通过 T001–T003。阶段起点为 `ce88005`，验证后的改动随本阶段验收记录一并保存在 `codex/004-expand-overlay-library` 的 Phase 1 本地提交中。

- **来源与现有行为**　从 Pro v1.2.0 的 `EFFECT_GROUPS` 展开显式卡组与 pro、fin、scrap、zongyi 四套注册组，解析各注册定义的 `id`。501 项全部唯一，含 K 原有 20 个 ID。[卡型基线](card-baseline.json)保存固定 ID 集、注册入口的 SHA-256 和原有卡的运行时默认参数。
- **编辑和回读**　打开缺省横屏的内置旧稿并修改一张原卡的结束时间。在效果库添加 `pro-bars`、`waterfall-bridge`、`caption-reveal`，修改新卡文案和时段，导出编排 JSON，经准备页重新读入后再次导出。逐张核对 ID、卡型、起止、参数和精修信息。旧稿缺省保持 16:9，既有手调参数与未知卡提示通过检查。
- **画幅与回归**　改前和改后各执行一次 `npm run verify:002 -- --suite geometry --fixture-run-id phase6-final`，两次横竖屏几何检查皆通过，旧卡导出参考截图的 SHA-256 分别一致。首批新卡竖屏编辑预览和导出视图中，两种图表在上带，逐字字幕在字幕带。新卡在 16:9 均处于画布内。返回同一播放时刻时，柱图与字幕截图字节一致，瀑布图位置和内容一致，重复截图在竖屏有 6 个像素、横屏有 1 个像素存在细微通道差异，最大相差分别为 3 和 1。
- **导出与工具**　沿现有 `scripts/export-frames.mjs` 取得 12 帧短 MOV，`ffprobe` 确认为 `1080×1920`、30 fps、ProRes alpha（`yuva444p12le`）。`npm run sync:cards`、`npm run build`、`npm run check:cards`、`npm run verify:003 -- --suite us1`（佩雷斯案例）通过。23 张卡的清单已同步四个技能入口，四份个人偏好文件哈希一致。

机器证据在 `D:/Codex-acceptance/k-overlay-studio/004/phase1-run8/result.json`。旧卡几何报告在同级验收根的 `002/004-p1-before-edge/geometry/result.json` 和 `002/004-p1-after-edge/geometry/result.json`，003 回归报告在 `003/004-p1-us1/result.json`。本阶段短片用于验证现有透明导出。完整卡库、编排模式、人物跟随和提速继续按后续任务验收。

## Phase 2A 验收记录

2026-11-28 在 Windows 本地完成 T004–T013，阶段起点为 Phase 1 提交 `e6aec5b`。人物跟随开关和导出提速按后续阶段验收。

- **SC-001 卡库和检索。** 固定来源、运行时注册和四入口生成卡表均有 501 个唯一 ID。原 20 张 K 卡的定义继续使用，默认参数与基线逐项相同。四套完整风格的注册数为专业 57、财经 57、手账 57、节目 58。无头编辑台搜索「瀑布图」找到 `waterfall-bridge`，筛财经风得到 57 张，清空恢复 501 张，原时间轴内容和位置保持，随后从库内添加了 `fin-bars`。横屏旧稿可编辑，未知卡仍有提示。
- **SC-002 交稿。** 用同一份内置 `demo.srt` 和财经风分别完成快排、精编。快排从单 SRT 入口交付 `fin-quote`，精编从制作目录交付 `fin-ticker`。两份稿均核对了 SRT 摘要并成功应用到 9:16 时间轴。精编附有流程节拍表，工作台显示录屏缺项。`lint:overlay`、精编语义和来源检查通过。样稿只有 SRT，按句级对齐。词级通路另用固定时间样本核对，关键动作落在 4.000 秒，估算词时间按句级处理。本机未用匹配口播和 Whisper 验证识别质量。
- **画幅和导出。** 横、竖屏全量挂载各 501 张卡，未发现运行时错误或无效坐标。有几张卡需视频、背景或可见字幕内容才会出画。实帧抽查了 K 线、财经柱图、专业标题和字幕，另在编辑预览测量了竖屏柱图，默认落在上带。旧几何回归 14 项通过，Phase 1 的两张参考导出图与本阶段对应图 SHA-256 相同。现有导出入口生成了 12 帧透明 MOV 和 WebM；MOV 经 ffprobe 确认为 1080×1920、30 fps、ProRes 4444 alpha（`yuva444p12le`）。
- **定位和素材。** `npm run verify:003 -- --suite us1` 佩雷斯案例通过，20 张原卡、Phase 1 的 3 张代表卡及新段标题通过实际导出视图来回取帧检查，报告在 `003/004-p2a-us1-final6/result.json`。新增演示窗的竖屏 MOV 也用测试录屏复核，报告在 `004/p2a-screen-media3/result.json`。
- **工程检查。** `npm run sync:cards`、`npm run build`、`npm run check:cards` 通过。四份《我的偏好.md》哈希一致。Vite 报告主包超过默认体积警告阈值。

机器证据位于 `D:/Codex-acceptance/k-overlay-studio/004/phase2a-run8/result.json`，同目录保留两份交稿、精编节拍表、画面和短片。旧卡几何证据在验收根的 `002/004-p2a-geometry-final3/geometry/result.json`，词级工具样本在 `004/p2a-cues`。

### Phase 2A 补漏复验

2026-11-28 复查范围为 T004–T013。

- **搜索与交稿。** 用无头编辑台复测 `constructor` 和 `__proto__`，均正常显示无匹配。`npm run check:cards` 另通过实际交稿校验，确认 501 张卡的默认参数可读，含 `demo-tour` 和 `demo-rail` 的默认数字倍速。
- **旧稿导入。** 混合样本中保留可读卡片和旧稿的数字滑杆值。未知卡型生成跳过提示，已知卡片的错误参数回退到默认值并给出提示。带字幕身份的 Agent 交稿仍校验参数类型。
- **精编词对齐。** 混合词时样本中，可靠落点对齐至 4.000 秒，估算词按句级检查。只有估算项的样本明确回报没有可靠词时间。此次使用固定时间样本，Whisper 识别质量未实测。
- **回读与导出。** 无头编辑台重新通过 SC-001 和 SC-002，快排、精编成功应用到 9:16 时间轴。两份稿通过 `npm run lint:overlay`，精编通过语义检查。重新检查横竖屏代表帧，并复核 12 帧的 1080×1920、30 fps ProRes 透明 MOV 与 VP9 透明 WebM。`npm run verify:003 -- --suite us1` 的佩雷斯旧稿和编辑器回归通过。`npm run build` 和 `npm run check:cards` 通过，Vite 仍提示主包超过默认体积阈值。

证据在 `D:/Codex-acceptance/k-overlay-studio/004/phase2a-audit/result.json`，词级检查记录在同级 `p2a-audit-cues/check.log`，佩雷斯回归报告在验收根的 `003/004-p2a-audit-us1/result.json`。

## Phase 2B · T014 单卡开关验证

无头编辑台验证了 9:16 下的 `pro-bars` 与 `pro-cover` 开关。两张 `pro-bars` 独立保存状态，同帧切换、撤销和重做保持播放头，卡片时间、标题、数据、偏移与缩放值随编排往返。草稿刷新恢复和编排 JSON 重新导入均能恢复开关。缺省值、`false` 和字符串 `"true"` 均显示关闭，横屏和无作者让位档的卡隐藏开关。

`npm run build`、`npm run check:cards` 通过。验证报告在 `D:/Codex-acceptance/k-overlay-studio/004/p2b-t014-run4/result.json`。人物镜头计算、导出和 SC-003 合成验收依次由 T015–T017 完成。

## Phase 2B · T015 人物镜头预览验证

用佩雷斯案例的十秒竖屏口播片段在无头编辑台取帧。同一源时间 2.200 秒切换 `pro-bars`，关闭时人物框为 1080×1920，开启时移至 y=700 并缩至 1080×1220。入场、重叠换档、短空档衔接、`focus-card` 优先、退场恢复、跳回同帧和横屏保持原位均通过。共享计算另核对了全让自定义窗口、实例档位覆盖以及关闭实例不参与衔接。

`npm run build`、`npm run check:cards` 和 `npm run verify:002 -- --suite geometry --fixture-run-id phase6-final` 通过。14 项旧几何检查通过，横竖屏默认导出参考图与 P2A 的 SHA-256 一致。预览实帧与数值见 `D:/Codex-acceptance/k-overlay-studio/004/p2b-t015-run2/result.json`，几何回归见验收根的 `002/004-p2b-t015-geometry/geometry/result.json`。

## Phase 2B · T016–T017 透明导出与叠回原片

2026-11-29 在 Windows 本地完成 SC-003。样稿使用佩雷斯案例的 4.2 秒有声竖屏片段，含两张分别关闭和开启构图的 `pro-bars`、`fin-bars` 与字幕。原片自带硬字幕，取证画面也保留了本次编排的字幕。

- 在 1.867 秒同帧切换时，人物框从 1080×1920 变为 `y=700`、1080×1220。9:16 导出视图使用相同人物框，只绘制一个人物，读取的源帧为 `f_00057.jpg`。同稿的 16:9 导出视图保持 1920×1080，跟随构图区间为空。撤销、重做、草稿恢复和 JSON 回读均通过，卡点、标题、偏移与缩放值保留。
- 实际导出生成 126 帧、30 fps、1080×1920 的 ProRes 4444 MOV（`yuva444p12le`）和带 alpha 标记的 VP9 WebM。合成说明标出自动覆盖底轨的区间为 0.667–3.367 秒。用 FFmpeg 按预乘 alpha 把 MOV 同步叠回原片，抽验关闭、入场、开启、退场和恢复五帧。构图期间整帧不透明，画面只保留一个人物。关闭及恢复帧的无动效区域重新透出原片，原片 AAC 音轨数据逐包保留。
- 将口播路径分别换成不存在和损坏的文件，导出均停止并报告路径与受影响时段 0.667–1.200 秒。恢复有效素材后重新导出成功。
- `npm run build`、`npm run check:cards`、`node --check scripts/export-frames.mjs` 和 `npm run verify:003 -- --suite us1` 通过。用本机 Edge 执行 `npm run verify:002 -- --suite geometry --fixture-run-id phase6-final`，14 项通过，默认横竖屏导出图与 T015 的 SHA-256 一致。Vite 仍提示主包超过默认体积阈值。

验收报告、导出作业、实帧、合成视频与失败日志保存在 `D:/Codex-acceptance/k-overlay-studio/004/p2b-t017-run1/`。佩雷斯旧稿和画幅回归报告分别在验收根的 `003/004-p2b-us1/result.json` 与 `002/004-p2b-final-geometry-chrome/geometry/result.json`。

### Phase 2B 补漏复验

2026-11-29 复查编辑台主视频与全局运镜素材分开设置的情况。跟随构图改用编辑台主视频；原有运镜仍按编排选择素材。设置不同颜色的两条视频，从编辑台实际导出 720×1280、24 fps 的 42 帧 MOV。像素核对确认跟随构图使用主视频，卡片退场后的末帧已恢复透明。仅有全局运镜素材时，跟随构图导出会提示导入主视频并列出受影响时段。另在导出视图实查 `focus-card` 重叠时继续优先使用其运镜素材，前后正确交还给跟随构图。

双素材实片和显式运镜检查报告分别位于验收根 `D:/Codex-acceptance/k-overlay-studio/` 下的 `004/p2b-review-run1/result.json` 和 `004/p2b-review-priority-run1/result.json`。002 的 14 项画幅检查全部通过，横竖屏默认导出图的 SHA-256 与补漏前一致，报告为 `002/004-p2b-review-geometry/geometry/result.json`。

原 4.2 秒佩雷斯样稿从旧命令行作业再次导出，并按预乘 alpha 叠回原片。五个代表帧以及原片音轨数据复验通过，结果见 `004/p2b-review-t017-run1/result.json`。003 的佩雷斯旧稿及编辑器回归通过，报告为 `003/004-p2b-review-us1/result.json`。`npm run build`、`npm run check:cards` 和导出脚本语法检查通过。

## Phase 3 · T018 功能联验与提速基线

2026-11-29，使用本机佩雷斯案例开头的两条字幕和 4.5 秒有声竖屏样片联验。短样、SRT 原始摘要、编辑后的项目出片作业和冷缓存耗时均随基线留存。

- **SC-001 卡库。** 固定来源和运行时注册 501 个唯一 ID，卡库自检验证四入口同步。原 20 张卡默认项与固定基线一致，瀑布图搜索、57 张财经风筛选和清空恢复全量通过。旧横屏稿可编辑并添加新卡。
- **SC-002 交稿与草稿。** 快排从单 SRT 入口交付 `fin-quote`，精编从制作目录交付 `pro-bars`、`fin-bars` 和字幕轨。两份稿使用相同原始字幕摘要并成功应用。联验修复了应用交稿后丢失字幕路径、摘要和待补项的问题，核对了编辑稿和草稿中的完整交稿信息，以及恢复、重新导入后的人物构图选择、文案、卡点、偏移和缩放。含合法交稿信息的 16:9 稿也保留显式画幅，过期摘要仍由 Agent 交稿入口拒绝。
- **精编检查。** 本样没有可靠逐词时间，按句级验收。柱图的 1.916 秒和 1.959 秒由两条 SRT 起止相减，源文匹配提醒已按时间码人工复核。样本只有主口播，语义检查按无额外卡内媒体执行。编排检查无错误，精编保留两条短时长提醒及硬字幕重复提醒，字幕轨用于验证既有导出流程。
- **SC-003 成品。** 在 1.867 秒同帧检查 9:16 与 16:9。竖屏人物框从 1080×1920 缩至 1080×1220、下移 700，横屏未触发人物构图。编辑台真实导出 135 帧、30 fps、1080×1920 的 ProRes 4444 MOV 与带 alpha 标记的 VP9 WebM。制作目录 `Video/B-roll` 的交付副本与发布 MOV 的 SHA-256 一致。FFmpeg 按预乘 alpha 合成复验五个代表帧及全透明末帧，原片音轨数据逐包一致。剪映实测单独留待实际使用时确认。
- **提速对照。** 基线从空抽帧缓存启动，编辑台从 `POST /api/export` 发出到响应解析耗时 **105.45 秒**，包含成品发布和 B-roll 复制。样片和作业固定为 4.5 秒、1080p、30 fps；合成验证另计。Phase 4 复用同一素材、导出预设和计时口径。本阶段的本地提交为稳定版本。

主报告、短样、`baseline-job.json`、横竖屏实帧、草稿、成品路径及 `replay.md` 位于 `D:/Codex-acceptance/k-overlay-studio/004/phase3-baseline/`。含规则路径及主口播相对路径的两份工作台指令另存在同级 `phase3-handoff-evidence/`，两次验收的原始交稿、字幕与视频 SHA-256 一致。

工程检查覆盖 `npm run build`、`npm run check:cards`、两份 `npm run lint:overlay` 以及精编语义和句级卡点检查。002 几何回归 14 项通过，默认横竖屏参考帧的 SHA-256 与 P2B 一致。003 的文档、草稿和编辑器回归通过，佩雷斯旧稿首次复测续播超时，单独重跑通过。报告位于验收根的 `003/004-p3-handoff-drafts/result.json` 和 `003/004-p3-baseline-us1-retry/result.json`。Vite 仍提示主包超过默认体积阈值。


## Phase 4 验收记录

2026-11-29 在 Windows 本机执行。T019–T021 的常规优化提交为 `60894e8`。Phase 3 的 105.45 秒是历史基线。本轮在 Phase 4 开工前从 `be86189` 按相同素材、预设和交付口径复跑，耗时 88.70 秒。以下耗时是单次观测，渲染和编码耗时随机器负载变化。

| 同一佩雷斯短样 | 端到端耗时 | 实际生效 |
| --- | ---: | --- |
| 提速前复跑 | 88.70 秒 | 135 次逐帧截图 |
| 默认优化，冷缓存 | 82.14 秒 | 118 次实际截图，复用 17 帧。构图请求 0.667–3.367 秒，含边界余量抽取 0.167–3.867 秒 |
| 默认优化，第二次独立导出 | 99.67 秒 | 命中 110 帧缓存。抽帧阶段从 287 毫秒减至计时取整后的 0 毫秒，本次端到端耗时波动 |
| 边渲染边编码，冷缓存 | 98.01 秒 | 135 帧正常编码，未生成 PNG 序列。本次口播样片没有显示端到端提速 |

- **并行与流式。** 字幕和章节条短样中，单页、双页、流式、双页加流式的耗时依次为 11.68、10.81、7.02、10.23 秒。四个组合的 MOV、WebM 各 30 帧逐帧像素与时间戳一致，MOV 音轨校验一致。PNG 峰值从 437,481 字节降至 0。带卡内录屏的作业请求并行时回到单页，流式仍实际启用。两个设置均默认关闭。
- **抽帧、命中与重试。** 录屏短样请求 2.000–2.500 秒，区间抽出 36 帧，对照整段 120 帧。第二次独立导出命中，修改起播点后重新抽帧。与整段结果帧序和 alpha 一致，部分复跑的文字边缘每通道最大差 3 个色阶。损坏素材返回卡内视频文件名，清理本次中间文件和暂存成品后，替换素材可重试。编码器输出路径失败与后续重试也通过专项检查。
- **透明合成。** 默认、流式两次竖屏出片均为 1080×1920、30 fps、135 帧，保留 MOV ProRes 4444、WebM VP9 alpha 以及原有 2 个烘焙音效。复核人物进入、在位、离开、恢复与片尾透明，原口播音轨叠回后逐包一致。默认路径的横竖屏同帧参考图与基线 SHA-256 一致。
- **取证路径。** 验收根为 `D:/Codex-acceptance/k-overlay-studio/004/`。复跑基线、默认优化、流式实片、开关与录屏对照分别见 `phase4-baseline-replay-20261129-100427/result.json`、`phase4-final-default-20261129-101140/result.json`、`phase4-final-stream-20261129-101648/result.json` 和 `phase4-modes-check-20261129-102200/result.json`。其中默认及流式的合成结果由 `verify-p3-composite.py` 解析，复跑脚本为 `verify-p4.mjs` 和 `verify-p4-modes.mjs`。剪映实测留待实际使用时确认。
- **Windows 桌面取消。** 用实际 EXE 配合独立验收工作区分别在视频抽帧和流式渲染期间取消。已观察到未完成抽帧缓存的所有权标记及两个运行中的流式编码器。退出后相关进程、未完成缓存和桌面暂存目录均已回收，没有发布成品。专项报告为 `phase4-desktop-cancel-20261129-102600/result.json`，复跑脚本为 `verify-p4-desktop.mjs`。扩展的 002 桌面全套回归仍有旧位置断言与抽帧用例未通过，本阶段的取消结论来自以上独立专项。
- **工程检查。** `npm run build`、`npm run check:cards`、`npm run build:desktop` 均通过。执行 `npm run verify:002 -- --suite geometry --fixture-run-id phase6-final --run-id 004-p4-geometry-102626`，14 项通过。Vite 继续提示主包较大。
