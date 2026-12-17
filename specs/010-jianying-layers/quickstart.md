# 010 三卡验收

## G1 实测通过 · 2026-12-16

基于 a2ed21e 的 010 工作区，Windows 剪映专业版 11.9.3.14945。仅测试 1080×1920、24 fps、12 秒的合成工程。交付包清单 SHA-256 为 `fe88101d00b7ff57e78ca3d730aec8e2f2da522c7fbcd0580fc6be00075366f7`。

- 用独立 Python 写入器 pyJianYingDraft 0.3.1 从校验后的包新建本地草稿，未改索引。标题直接来自 kinetic-focus.title，底片、整组 ProRes 4444、文字各一轨。只保留主文字，剪映使用系统字体、粗体、字号 6，位置按实测框中心换算。字形、字号和原动画没有等效还原。
- 在剪映把“效率”改为“效率能衡量所有价值吗？”。剪切并在第 60 帧粘贴透明片段，标题位置不动。第 77 帧分别隐藏文字和媒体，无残字、重影、黑底或截字。恢复两轨，看到本地自动保存后关闭草稿并退出应用。
- 确认进程退出，重新启动并打开同一草稿。第 77 帧可见长标题、独立动效和明暗网格，原生面板仍可选中全文。用下一剪辑点逐次读取底片帧号，标题 [24,96)，透明片段 [60,132)，起止误差均 0 帧。binding.json 仅描述初始组装，剪映内剪切粘贴后不沿用初始片段 ID。
- 本地证据位于 exports/G1b/ 下的 before.jpg、text-off.jpg、motion-off.jpg、saved.jpg、boundary1.jpg 至 boundary4.jpg、reopened.jpg 和 editable.jpg。保留 grid.mp4 和 package/media，草稿引用这些文件。

### 开发复验

在 motion-playground 下使用 Node 22、Windows Arial 和支持 drawtext 的 FFmpeg。每次换用全新输出目录。最后一步需要独立 Python 环境安装 pyJianYingDraft==0.3.1，缺少时仍可验证中立包。不要对已有工程运行。

```text
node scripts/verify-010/fixtures.mjs exports/G1-new
node scripts/deliver.mjs plan --job exports/G1-new/job.json --out exports/G1-new/plan.json
node scripts/deliver.mjs render --plan exports/G1-new/plan.json --out exports/G1-new/package
node scripts/verify-010/package.mjs exports/G1-new/package
node scripts/jianying/assemble.mjs exports/G1-new/package exports/G1-new/grid.mp4 exports/G1-new/draft
```

最后一条只创建离线副本。真机复验需在剪映关闭时将目标指定为本机草稿根目录下的全新子目录，再从首页打开。无可见入口时不得计为通过。测试只覆盖此版本与样本，未做成片导出或横屏验收。

## G2 真机验收通过 · 2026-12-16

基于 a2ed21e 的 010 本地工作区，Windows 剪映专业版 11.9.3.14945。两份全新无声草稿均为 24 fps、16 秒，前 8 秒为四个原生文字片段，后 8 秒为四段独立整卡媒体。只验收 A/C/D，未执行 B/E/F。

| 草稿 | 清单 SHA-256 | 实测 |
| --- | --- | --- |
| K010-G2-V2 | `5f939ae136df6b793920a4876d7590c4a52a36011fd0c68aee5deaa82fd69950` | 9:16，四张卡逐一在文字面板改写并关闭重开，长标题、重点是选择、逐字出现的答案、引语第二行的句号全部保留 |
| K010-G2-H2 | `180e9c978e43103978a280bc8953ade7052c0570d6682e6ef6be22e33987dee2` | 16:9，逐一选中四张卡核对原生文字面板。实改第一张并关闭重开，全屏核对长句完整，编辑器浮钮仅遮挡小预览 |

两画幅均核对了以下结果。

- 无署名引语显示“时间/价值”和“值得思考”两行，标记不进入正文。带署名引语完整保留“测试作者”，未同意简化的逐字卡在第 247 与 271 帧显示不同动画进度。
- 对比卡以 50% 为基准，在 K 源构造 70% 和 75% 两个版本，分别显示高出 20 和 25 个百分点。经典版不显示精修说明，因此将结论明确写入标题。核对原帧与剪映画面，基准柱相对缩短，选中片段仅见视频属性。结论由合成样本同步填写，不提供自动改写结论功能。
- 空主文案、缺失指定字体、未知卡型由自动测试验证拒绝。超宽、未验证版本、手调、标签、副标题、署名、联动组等按条件回退或阻止。浏览器实测强制署名卡可编辑时阻止，立即改为允许回退可重新规划，切换偏好后清空计划。
- 证据保留在本机 exports/G2V2/、exports/G2H2/ 及 exports/010-panel.png。compare.png 是同时间点的 MOV 局部对照，非剪映成片。保留草稿引用的底片和媒体。仅验证上述构建与变体，未执行发布、真实项目写入或成片导出。

### G2 复验方式

交付面板默认保真。选择文字优先和目标构建后，逐卡指定只要主文字，可选允许回退或必须可编辑。生成计划时看每个单元的损失与回退原因。未选择简化的卡仍保留整卡。若必需项不支持，修正后重新规划，不能直接确认旧计划。

当前支持 Windows 11.9.3.14945、1080p 横竖屏、默认倍率。按真实变体和参数限制以下范围，仍需通过依赖组、字体和实测布局校验。

| 卡 | 可交付字段 | 已测变体 |
| --- | --- | --- |
| kinetic-focus | title | underline |
| kinetic-keyword | title | pop |
| kinetic-reveal | title | rise |
| quote-lockup | quote | right，无署名。竖线换行，斜杠原样保留，去除配对的强调与删除线标记 |

主文案仅按静态文字交付，剪映系统字体替代原字体，字重、字号、位置、色彩与动效不等效。测试写入器限制文字中心距画面边缘的最小间距，给改长文字留出空间。文本每行超过 10 个字符或超过两行时保守回退。修改后仍需检查缺字、断行和出画，必要时缩小字号或手动挪动。用户项目可生成中立包，独立写入器只验收规定的合成样本。

在 motion-playground/ 运行以下检查。生成样本时，第二套将 G2-test-V 换成全新目录，画幅换为 16:9。组装前按 G1 准备独立依赖。不要复用草稿目录。

```text
node scripts/verify-010/text.mjs
node scripts/verify-010/groups.mjs
node scripts/verify-010/panel.mjs
node scripts/verify-010/four.mjs exports/G2-test-V 9:16
node scripts/deliver.mjs plan --job exports/G2-test-V/job.json --out exports/G2-test-V/plan.json
node scripts/deliver.mjs render --plan exports/G2-test-V/plan.json --out exports/G2-test-V/package
node scripts/jianying/assemble.mjs exports/G2-test-V/package exports/G2-test-V/grid.mp4 exports/G2-test-V/draft
```

## G3 工程完整性 · 离线及 Windows 剪映真机通过

只用两份 24 fps、12 秒的合成工程（9:16、16:9），宿主目标仍为 Windows 剪映专业版 11.9.3.14945。组装器读取合成源清单和经过验证的 009/010 交付包，写全新目录。不会导入或改写个人草稿，不改剪映索引。保留两段主轨、两条独立声音轨、三条字幕片段、一个可编辑标题和一段跨切点的透明动效。已存在的原生字幕优先，同文案、同区间的输入不重复加轨；冲突不覆盖。没有显式剪辑计划时不加转场或音频包络。

离线验证四种情况：正常计划在前一主轨片段尾挂 12 帧原生闪黑候选，在配乐尾部附一个 24 帧淡出，不改人声或两段主轨各 6 秒的时长；无计划不添加；资源未声明、片段太短/余量不足则不挂转场并列人工项，绝不插黑片。媒体缺失阻止组装。资源清单是测试输入，不是剪映实际已安装的证明；剪映未能加载闪黑时不可标通过。

每个草稿的 binding.json 按包摘要、源指纹、目标构建和图层定位，读回轨道、片段 ID、节目区间及媒体摘要；缺 ID 用可见名称和时间并标 unverified。离线时只有「包已生成」「草稿已写入」能通过，「剪映实开」「重开修改保留」待真机，不得根据 JSON 字段把后两项打勾。剪映剪切粘贴可更换片段 ID，重开后须用真实结果核对，不能沿用旧绑定标已验。

当前 G5 本地样片在 motion-playground/exports/G3V 和 exports/G3H。每组有 draft-normal、draft-plain、draft-short、draft-missing-resource 和合成音视频；不要移动它们依赖的素材。若需重新生成，在 motion-playground/ 下用新目录（横屏把画幅改成 16:9）：

```powershell
node scripts/verify-010/tracks.mjs generate exports/G3-repro 9:16
node scripts/deliver.mjs plan --job exports/G3-repro/job.json --out exports/G3-repro/plan.json
node scripts/deliver.mjs render --plan exports/G3-repro/plan.json --out exports/G3-repro/package
node scripts/verify-010/tracks.mjs verify exports/G3-repro
```

最后一条需要能导入 pyJianYingDraft 0.3.1 的本地 Python，G5 先前的隔离依赖可用 `$env:PYTHONPATH="exports/G1a/deps;exports/010-tools"`。若只有本地离线草稿，使用其包、source.json 和 edits.json 调用 `node scripts/jianying/assemble.mjs --g3 <package> <source.json> <全新剪映样片目录> <edits.json>`。缺资源及短片用相应的 edits-missing-resource.json、edits-short.json，且换新目标目录。省略 edits.json 即为无剪辑计划对照。只写全新的合成样片目录，不覆盖、改索引、搬动个人项目或联网取效果。

离线结果：两画幅各四套草稿写入并回读通过；旧 G1/G2 入口、009 计划与时钟、009 CLI 异常、010 字段/绑定/面板、构建和 501 卡检查通过。FFmpeg 合成对照成片验证了导出检查器（288 帧，12 秒，配乐尾部约 0.14 倍，人声约 0.99 倍）；这不是剪映导出证据。

### 真机步骤（T018）

1. 在 Windows 剪映 11.9.3.14945 中各打开一份正常样片。核对主轨与字幕前后段、独立透明 MOV、原生标题、原人声/配乐轨。6 秒切点原生面板显示闪黑、时长约 0.5 秒、透明动效跨切点仍正常，无新增黑色片段、意外延时或黑底。检查短片、资源缺失对照的人工项与无转场结果。
2. 把原生标题改成较长句；可将这条 2 秒标题向右移 12 **帧**（不是 12 秒）并保留独立透明段和节目总长不动。在只读对照中，初次打开时标题是 [48,96)，改后 [60,108)，MOV 仍 [120,168)。保存、退出剪映、重开同一个样片，再验证字幕不重、可继续编辑、没有素材离线。
3. 两画幅分别导出 1080p、24 fps 的完整 12 秒成片。用 `node scripts/verify-010/export-check.mjs <实际导出文件> <9:16或16:9>` 检查 288 帧、画幅、时长、配乐尾音减弱而人声测试音仍在；再对照画面帧号（节目 0、180、287 对应 left 12、right 60、right 167），首中尾偏差都小于一节目帧。近 6 秒另观测渐暗再渐亮以及上层动效。检查语音包络用本例 440 Hz 脉冲测试音，配乐为 220 Hz；不能以静态读回代替真正导出或听辨。
4. 记录构建、实际提交、两种画幅的包摘要、开/改/存/重开证据、三个帧点的差异、音轨检查和导出结果。证据文件留本地，只有确认实测才更新 T018；有失败先报告，不进入第四关。

### T018 真机结果（2026-12-17）

G5，Windows 剪映专业版 11.9.3.14945，提交 `7ab9e53a454a05a9f55cd93ba65f1168cca64fd9`。仅验证本构建的合成样片，其他端和真实口播素材未测。

| 画幅 | 包 SHA-256 | 导出尺寸 | 节目帧 0 / 180 / 287 实读 | 偏差（帧） | 220 / 440 Hz 尾段与前段幅度比 |
| --- | --- | --- | --- | --- | --- |
| 9:16 | `d8093c974793215eee6dd390e8f2dc6be8ae7b94f103e22a1d5bb4163f45942b` | 1080×1920 | left 12 / right 60 / right 167 | 0 / 0 / 0 | 0.21945 / 0.99563 |
| 16:9 | `792a4fb82976dc49525761422877a48e258068517a66afbbd3443db52932c56e` | 1920×1080 | left 12 / right 60 / right 167 | 0 / 0 / 0 | 0.21945 / 0.99563 |

- 两份 normal 主轨均为两段各 6 秒，剪映转场面板显示可调的闪黑 0.5 秒。导出帧 138、141、144、147、150 依次为蓝底、渐暗、黑、渐亮、红底，独立透明 MOV 跨切点可见，无额外黑片或黑底。两画幅的 short、missing-resource 均实开为硬切，人工项分别为 `transition_insufficient_handles`、`transition_resource_unavailable`。
- 两份标题均由“效率”改为“效率提升，看得见”。临时锁定字幕轨，将标题从 [48,96) 剪切粘贴至 [60,108)，再解锁，避免剪映把标题并入字幕轨。MOV 保持 [120,168)，竖屏 X 改为 64，横屏为 -64。自动保存并退出剪映，重新启动打开同一草稿，文字面板与位置参数保留，字幕 A、C、B 各出现一次，无素材离线。
- 两份重开后的 MP4 均经 `node scripts/verify-010/export-check.mjs` 按对应画幅检查通过。24 fps、288 帧，视频 12 秒，容器 12.003991 秒。工程人声、配乐各一轨，仅配乐尾部淡出。成片各一条混合音轨，听辨两份完整测试音，尾段脉冲仍在。上表幅度来自 1.76 和 11.76 秒起各 0.2 秒的检测窗。
- 本机证据在 `motion-playground/exports/G3V/` 与 `G3H/`，包括 open、cut、short、missing、shift、move、reopen、retext、remov、settings、export、check 的 JPG。check 按行依次为帧 0、60、138、141、144、147、150、180、287。成片为 T018-V-normal.mp4 和 T018-H-normal.mp4。

## G4 单卡分层 · 2026-12-17 Windows 真机通过

基于 7ab9e53 的 010 本地改动，G5，剪映专业版 11.9.3.14945，pyJianYingDraft 0.3.1。各建一份 1080p、24 fps、12 秒无声网格样片。只测 kinetic-focus 的 underline，主文字系统粗体、居中。合成包清单 SHA-256 如下。

| 草稿 | 画幅 | 真机使用的包摘要 |
| --- | --- | --- |
| T022-V-focus | 9:16 | `275cd2a50a91820b12bedaeca9a3010f9fd3f9ba7953446ece13afa69230dbc4` |
| T022-H-focus | 16:9 | `7167b708edec2bf75a6e0596e024cd2afb7bda1d64c6ddfafd36242be64db1bd` |

1. 两份草稿均为底片、独立透明 MOV、原生文字三轨。分别隐藏标题、隐藏装饰，看到无残字的底板和单独的“效率”。恢复两轨后，在文字面板改成“效率提升看得见”。两画幅均未越出底板，装饰没有随文字变形。
2. 临时锁住唯一底片，同时选中标题和装饰，剪切后在 00:00:01:12 粘贴，解除底片锁定。两层一起从 [24,96) 移至 [36,108)。自动保存后关闭工程并退出剪映。重启再打开同一草稿，核对两层起止仍一致，长标题、底板和箭头保留，文字面板可继续编辑。
3. 两层没有自动锁定，须同时移动。标题不继承淡入淡出，首帧会先看到字，底板随后渐显。需要同步淡入、跟字强调或多行时，选整卡。测试仅覆盖上述合成草稿，未验证其他构建、真实项目写入或 G4 成片导出。

两画幅的 both、plate-only、text-only、long、selected、shift、moved、reopen、result、editable 截图留在本机 exports/G4 下的 V 和 H 目录。真机之后将清单对齐字段明确为 center，补充透明通道回退和交付面板入口。原始实测包和草稿不覆盖。

最终代码另用 G4-final 重渲染，两份均通过配对、72 帧标题区残字和异常清单检查。文字框与真机包一致，竖屏 MOV 的 SHA-256 一致，横屏淡出段局部帧 59、61、63、65、67、69、71 的亮度及透明度存在微差（FFmpeg 逐帧 PSNR 最低 99.18 dB）。不承诺逐像素复现。真机证据对应上表两份包，未将重渲染包再次写进剪映。

面板规划、G1 包校验、G2 文字及联动、G3 计划、009 计划与计时、画幅契约、npm run build 和 npm run check:cards 均通过。完整交付复核另列 T023–T024。

在 motion-playground 下复测，使用全新目录。V 和 H 分别执行计划、渲染与组装。组装仅在有指定 Python 依赖时执行，使用全新目标。

~~~sh
node scripts/verify-010/decor.mjs
node scripts/verify-010/hybrid.mjs exports/G4-new
node scripts/deliver.mjs plan --job exports/G4-new/V/job.json --out exports/G4-new/V/plan.json
node scripts/deliver.mjs render --plan exports/G4-new/V/plan.json --out exports/G4-new/V/package
node scripts/jianying/assemble.mjs exports/G4-new/V/package exports/G4-new/V/grid.mp4 exports/G4-new/V/draft
# 将以上三条的 V 换为 H 再运行，然后核对两个包
node scripts/verify-010/hybrid.mjs verify exports/G4-new
~~~

## 收尾验证 · Windows，2026-12-17

验收代码基线 `e0972c9`。本次收尾只调整测试脚本与文档，不改剪映交付逻辑。剪映真机证据见上面的 G1–G4；P0 的编辑、重开与 12 秒导出和 P1 的分层编辑、重开是不同验收项。未验证真实口播草稿、剪映 12.0 或 P1 成片导出。

- Linux PR Check 运行 010 的原生文字包校验、文字与联动组规划、分轨规划及分层决策，不启动浏览器或剪映，也不需要真实素材。
- 运行 `node scripts/verify-010/review.mjs --samples exports --render` 汇总 010、009 和画幅回归；不需要复查留存的合成包时可不传 `--samples`。运行 `npm run build`、`npm run check:cards`。
- Windows 运行 `node scripts/verify-010/desktop.mjs`：用隔离的 K-Overlay EXE/WebView2 会话导入合成编排，选择 1080p/24fps 和 24 节目帧率，在交付面板规划并生成交付包，核对一个分层单元和一个原生文字单元。用的是工作台界面，不写入剪映。
- Spec 002 使用同机 Edge 159.0.4402.55 和同一组合成素材，对照 `a2ed21e`。横竖屏 14 个构图和导出检查通过，输出尺寸、画幅安全区和元素坐标完全一致。严格 PNG 哈希对照仍不一致；比较解码后 RGBA，竖屏 7 个像素、最大通道差 2，横屏 1 个像素、最大通道差 1（各 2,073,600 像素）。同一候选重跑也有竖屏 2 个、横屏 1 个像素差，最大通道差 1。此处未降低旧测试阈值，也不宣称逐像素一致。

人工替代：文字需要保留原动画或带署名时用整卡透明 MOV；不能原生交付转场时保留硬切，或在剪映手动加转场。图表数据只在工作台回源编辑。分层样片要移动时同时选中两层；需要同步淡入、跟字强调或多行时改用整卡。

## 验收场景

用合成素材、同一套 009 样例 ID。卡片均从当前运行时选出，明确填入文案和空置的非必要示例项。下列数值只用于测试。

| 场景 | 用户操作 | 必须结果 |
| --- | --- | --- |
| A 原生 | u-title 主文案从“效率”改为“效率能衡量所有价值吗？” | 可在剪映文字面板直接编辑。预览无第二份旧字，重开保留。超宽时给人工处理方案，不能承诺宿主动态重排 |
| B 分层 | u-focus 的无字底层与标题分别开关，改字，成对右移 12 帧 | 关闭文字层后无文字像素残留；背景几何不塌陷，移动后同步。未找到合格卡时标 P1 未通过，P0 整卡回退可验收 |
| C 整卡 | u-proof 把图表测试值 70 改为 75 | 引导回源；计数、柱长、单位、结论一起更新。剪映中不能单独改一个错误的数字副本 |
| D 降级 | 用空主文案、未安装字体、带署名引语、必须保留逐字动画、未知 kind | 按各自条件拒绝、人工确认或保真回退，报损失。不输出占位、缺署名或双重音效。无法渲染的未知类型拒绝 |
| E 转场 | 相邻两段中间请求闪黑，前后均有余量；另测短片、缺资源、配乐淡出与上层跨切点 | 确认原生面板可改、渐暗再渐亮、无插黑素材或意外延时；不足条件显式报告；人声未被意外淡出 |
| F 工程 | 将输出放入新工程，保存重开，再导出 12 秒片段 | 素材无离线、画幅无旋转错误、无透明黑底，音轨不重复，首中尾小于一节目帧偏差。输出差异表，不用 JSON 字段存在代替实测 |

分别记录 9:16 和 16:9 的兼容结果。若暂时只有 Windows 环境能实测，其他端明确标未验证。
