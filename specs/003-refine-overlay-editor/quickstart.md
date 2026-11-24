# 003 实施后的验收手册

本页为待执行的验证步骤。运行位置为仓库下的 `motion-playground/`。使用 Node ≥22.12、仓库依赖、可用的 Puppeteer 浏览器、FFmpeg 与 ffprobe。Windows 桌面用新构建的 EXE 复核普通用户入口。测试材料和输出使用独立目录，保存基线版本、构建版本、输入稿、手调稿、截图、抽帧和操作时间。

## 基线与基础检查

1. 改代码前，用普通编辑台读取仓库横屏及竖屏示例、佩雷斯 9:16 编排和配套 MP4。记录 22 秒同组双卡的尺寸、组原点和帧号，留一张无手调横屏构图。记录帧率、字体、画幅和预览倍率，后续使用同一配置。
2. 完成实现后执行以下命令。涉及卡参数、默认文案或卡表时先执行 `npm run sync:cards`，核查同步文件。用独立测试配置恢复草稿，以免覆盖正在使用的本机草稿。

```powershell
npm run build
npm run check:cards
npm run dev
```

阶段 1–2 的验收入口在 `motion-playground/` 运行。基线使用独立的编辑服务和浏览器配置，案例目录须包含 MP4、SRT 和编排 JSON。默认在项目盘的 `Codex-acceptance/k-overlay-studio/003` 写入批次报告，也可设置 `VERIFY_003_ROOT`。Windows 可在本次命令环境中用 `PUPPETEER_EXECUTABLE_PATH` 指定本机 Edge。

~~~powershell
npm run verify:003 -- --suite baseline --case-dir "<佩雷斯案例目录>"
npm run verify:003 -- --suite frames --suite document
npm run verify:003 -- --suite all --case-dir "<佩雷斯案例目录>"
~~~

使用 `--suite` 选择要复跑的场景。汇总报告中的 `pending` 表示对应故事尚待接入。保留改产品代码前通过的基线批次，供后续构图对照。

2026-11-23 本机记录。改前基线为 `phase1-verified-baseline/result.json`，使用提交 `4835d50` 的隔离副本和本机 Edge。阶段二计算与文档断言见 `phase2-closeout/result.json`。普通导入、草稿恢复、版本提示及透明短样见 `phase2-integration-closeout/result.json`。短样使用缓存 Chrome，得到 12 帧 1080×1920、30 fps 的 ProRes 4444 MOV，抽帧核对了透明背景与动效像素。选卡留帧及同帧构图对照在后续用户故事验收。

## 第一波 · 从编辑台到成片

阶段三可单独复跑。验收以成品帧号为准，界面从第 1 帧显示，报告索引从 0 开始。

~~~powershell
npm run verify:003 -- --suite frames --suite document --suite us1 --case-dir "<佩雷斯案例目录>"
~~~

| 当前卡库的计时路径 | 卡型与取样方式 |
|---|---|
| 节目绝对时间 | ChapterBar、CaptionTrack。章节点和字幕仍按节目秒切换。 |
| 卡内相对时间 | PinBoard、StatProof、RingMetric、Odometer、RankBars、GrowthCurve、VersusCard、QuoteLockup、PunchPill、StepTimeline、Checklist、TermCard、UICallout、BlurText、TypeShift、EntityChips、FocusCard、Terminal3D。预览与导出都传入当前帧时间及卡片起止，保留卡内编排的节拍与退场窗口。 |
| 共享动画与布局 | 20 张卡的可选呼吸层共用卡内时间，全局和单卡倍率各应用一次。时间轴内的 CSS 关键帧按卡龄取样，组内让位及整卡淡出用当前帧计算。效果库继续由自身时钟播放和重放。 |
| 卡内视频 | FocusCard。预览等待最新定位的实际解码帧，导出按同一素材秒查原素材帧时间戳，等待目标帧图像就绪再截图。 |

| 核对点 | 操作与可判定结果 |
|---|---|
| SC-01 播放头 | 正常入口导入素材和编排，停在第 22 秒。逐一点击左栏、时间轴和画布中的数字卡，再从列表选择 50 秒后才出现的卡。四次选择的帧号偏移均为 0；后者有状态与定位入口。 |
| SC-01 动效与素材 | 进场、数字滚动及退场各选一帧。分别顺播暂停、从前/后方定位、步进退回。暂停两秒再取一帧；遮去编辑辅助层，在同大小背景上比较卡的外框、字形内容、滚动位、透明边界及素材画面。真实 MOV 用同一源帧索引对照，计入编码/抗锯齿误差但不接受一帧错位。补一个含卡内媒体的样例，验证快速往返 seek 后显示最后一次请求的画面。 |
| SC-02 单卡手调 | 手柄、滚轮和面板分别把同一张卡调到相同倍率。比对舞台单位下的外框，观察另一张卡尺寸。跨过安全线、触及画布边缘、导出 JSON、重开、再导 MOV，越界结果均应一致，成片无选框。默认纵向自动排版仍在安全区；横屏未精修样张与基线对齐。 |
| SC-03 分组与基准 | 取双卡副本，让首卡提前结束，第二张卡继续显示。跨相邻两帧读取组原点，允许顺排收紧。试组内外换层、移动整组、脱组后移动单卡，改三处文案后恢复摆放。导回后复验恢复基准。 |
| SC-04/05 操作与数字 | 依次拖动（中间停一秒）、缩放、改字、换型、恢复摆放，各撤销和重做一次。Esc 取消半途拖动。单行、多行、中文选词、点击空白及跨卡提交分别检查作用对象与后续空格播放。旧数值 -12,345.60 在支持该精度的字段显示 -12345.60，曲线/排名的名称和单位对照原稿。 |

自动化优先复用现有 `scripts/verify-002/` 的普通编辑台驱动、媒体解码与几何取证。输入法候选确认和桌面窗口焦点以真实 Windows WebView2 行为收口，合成键盘事件仅验证事件处理。

### 阶段三验收记录

2026-11-23 使用 Windows Edge 和 FFmpeg。003 报告位置为 `D:/Codex-acceptance/k-overlay-studio/003/phase3-us1-accepted/result.json`。002 的横竖屏运镜、透明导出视图及基线对照见 `D:/Codex-acceptance/k-overlay-studio/002/003-phase3-geometry-final/geometry/result.json`。

- 佩雷斯 22 秒（30 fps，索引 660）通过左栏、时间轴按下和松开、画布、方向键及跨时段共六次选卡，偏移均为 0 帧。单独定位未出场的卡到索引 1510。当前帧截图为 `us1/perez-22s-selection.png`。
- 20 张注册卡均通过可见区间和倒退取样。StatProof 在效果库可自走并重放。原卡相对时序平移为 5 秒样片，取样索引 11、39、135，逐项保留顺播、直接定位、倒退和暂停两秒后的截图。透明 ProRes 4444 MOV 为 1080×1920、30 fps，共 150 帧。三处 MOV 抽帧与预览的 alpha 外框偏差均为 0。
- 卡内媒体另用 24 fps 的红蓝标记视频，在 30 fps 节目内带 0.11 秒偏移快速往返定位。确认实际解码的源时间戳是 0.25 和 1.25 秒，并对照节目帧 12 和 42 的 MOV。边界偏差为 0，按 0–255 计的预乘 RGB 平均差为 12.30 和 4.99。截图、解码结果、两份 MOV 的路径均在报告中。桌面 EXE 和剪映证据由后续对应验收项采集。

### 阶段 1–3 收尾记录

2026-11-24 完成 T001–T008 复核。佩雷斯原案例再跑 `verify:003` 的 `frames`、`document` 和 `us1` 均通过。播放中选卡原帧暂停，播放中进入效果库再返回仍停在切换帧，可继续播放。缺少人物聚焦卡的活动视频素材时，导出失败并提示素材路径。报告见 `D:/Codex-acceptance/k-overlay-studio/003/phase1-3-browser-final-20261124/result.json`。横竖屏构图、运镜、透明导出视图及基线比对见 `D:/Codex-acceptance/k-overlay-studio/002/003-closeout-final-geometry-20261124/geometry/result.json`。

在隔离工作区启用桌面服务，忽略生成帧目录的文件监听。新的源时间戳缓存名和旧缓存名均可按需读取 JPEG，实际导出含卡内媒体的 12 帧 1080×1920、30 fps、带 alpha 的 ProRes 4444 MOV。报告见 `D:/Codex-acceptance/k-overlay-studio/003/phase1-3-desktop-frames-20261124/result.json`。桌面宿主在隔离目录编译通过。桌面模式下整套 US1 曾等待超时，桌面专项覆盖服务取帧和实际 MOV。原生桌面取消导出、中文输入法和剪映交付仍待实际验证。本轮 `npm run build` 和 `npm run check:cards` 均通过。

### 阶段四验收记录

2026-11-24 复用佩雷斯原案例。阶段四实现和阶段三回归使用同一批次，在 `motion-playground/` 执行下面的命令。Windows 浏览器使用本机 Edge。

```powershell
npm run build
npm run check:cards
npm run verify:003 -- --suite frames --suite document --suite us2 --suite us1 --case-dir "<佩雷斯案例目录>" --run-id phase4-final-20261124
npm run verify:002 -- --suite geometry --fixture-run-id phase3-inputs --baseline-run-id 003-closeout-final-geometry-20261124 --run-id 003-phase4-geometry-final
npm run verify:003 -- --suite us2 --case-dir "<佩雷斯案例目录>" --run-id phase4-complete-20261124
```

- SC-02 通过四角手柄、滚轮和滑杆测量同倍率外框。手调卡可到达画布右、下边缘，同组另一卡大小不变。拖到边缘附近仍可吸附，按 Alt 可以关闭本次吸附。通过编辑台下载实际 JSON 并重开，对照位置和大小。
- SC-03 在节目帧索引 659、660、659 核对首成员的退场与回退。组原点保持一致，后续成员按序补位。另验证跨组换层、移动整组、脱组原位接管和分画幅恢复。恢复后保留三处改过的文案。
- SC-04 核对拖动中途停一秒仍可一步撤销。Esc 和指针取消均回到起点。验证滚轮连续事件、恢复摆放与换型的撤销和重做，并在滑杆获得焦点时验证 Ctrl+Z。字段输入和原生中文候选操作由阶段五覆盖。
- 使用重开的手调稿导出 12 帧透明 ProRes 4444 MOV，1080×1920、30 fps，和同一节目帧的预览抽图比较。横竖屏默认导出样张与阶段三收尾样张的 SHA-256 一致。
- 最终交互报告与截图见 `D:/Codex-acceptance/k-overlay-studio/003/phase4-complete-20261124/result.json`。合并回归见 `D:/Codex-acceptance/k-overlay-studio/003/phase4-final-20261124/result.json`，横竖屏基线见 `D:/Codex-acceptance/k-overlay-studio/002/003-phase4-geometry-final/geometry/result.json`。本阶段使用普通编辑台和实际本机导出，原生 EXE 焦点及剪映交付留待对应验收。

### 阶段四补充复核

把佩雷斯首张组内卡的开始时间改到第二张之后，验证撤销和重做、草稿恢复后的组顺序和手调坐标。另核对未改过的卡点击恢复不会新增精修覆盖，下一次手势长按时草稿仍能保存上一笔已提交的编辑。通过准备页选择隔离制作目录，实际写入 JSON，再从交稿文件重开核对精修数据与位置。

```powershell
npm run verify:003 -- --suite frames --suite document --suite us2 --case-dir "<佩雷斯案例目录>" --run-id phase4-audit-closeout-20261124
```

报告见 `D:/Codex-acceptance/k-overlay-studio/003/phase4-audit-closeout-20261124/result.json`。

### 阶段五验收

在 `motion-playground/` 运行。US3 使用隔离的数字与多行文本样稿。桌面扩展启动真实 EXE，使用独立草稿目录和 WebView2 连接。运行时需空出端口 5177。系统中文候选使用本机键盘输入并记录可信的合成事件、候选提交后的字段值和焦点。

```powershell
npm run build
npm run sync:cards
npm run check:cards
npm run build:desktop
$env:PUPPETEER_EXECUTABLE_PATH = (Get-Content desktop/bin/renderer-path.txt -Raw).Trim()
npm run verify:003 -- --suite us3 --desktop
npm run verify:003 -- --suite frames --suite document --suite us2 --case-dir "<佩雷斯案例目录>"
```

2026-11-24 本机验收记录

- SC-05 覆盖单行 Enter、多行 Ctrl+Enter、完成按钮、Tab、点击画布和时间轴。合法数字即时更新当前帧，单独的负号留在输入框，原数字保持显示。用撤销和重做核对单次文字编辑，验证点击另一张卡时原卡收到已完成的文字。
- StatProof、RankBars、RingMetric 和 GrowthCurve 各导出 12 帧 1080×1920、30 fps 的透明 ProRes 4444 MOV。带分组符的源值及排名独立数值编辑均对照定格显示，四个样片的预览和解码帧边界偏差均为 0。每个样片的色差、透明度差、MOV 和抽帧路径见 `D:/Codex-acceptance/k-overlay-studio/003/phase5-browser-mov-20261124/result.json`。
- 本版 EXE 实测选框的缩放角点、文字输入后的焦点和空格续播。用本机拼音输入 `huoche`，键盘选中「火车」并保留焦点和原帧。再按 Enter 结束，核对撤销和重做。候选截图、系统合成更新和确认后的字段值见 `D:/Codex-acceptance/k-overlay-studio/003/phase5-native-ime-final-20261124/result.json`。只复跑桌面可用 `npm run verify:003 -- --suite us3-desktop`。
- SC-04 使用佩雷斯编排验证移动、缩放、恢复摆放和换型的一步撤销及重做。手动移动和缩放后换型，仍保留时段、摆放记录和倍率，撤销恢复原卡及文字。报告见 `D:/Codex-acceptance/k-overlay-studio/003/phase5-us2-final-20261124/result.json`。

阶段五补充复核。增长曲线点位 `.50` 显示为 `0.50`，普通标签标点保留。曲线字段收到 `-12.` 时保持上一合法画面，Tab 离开后保留输入，再补齐可提交并撤销。覆盖窄不换行空格分组的旧数字、失焦后的修正入口和字段内 Ctrl+Z。复跑四张卡的透明 MOV、佩雷斯摆放回归与真实 Windows 拼音候选确认。

- 浏览器和 MOV 报告见 `D:/Codex-acceptance/k-overlay-studio/003/phase5-audit-browser-20261124/result.json`。
- 桌面和原生中文输入报告见 `D:/Codex-acceptance/k-overlay-studio/003/phase5-audit-native-final-20261124/result.json`。
- 布局、撤销和换型复跑见 `D:/Codex-acceptance/k-overlay-studio/003/phase5-audit-us2-20261124/result.json`。

### 真实导出短样

保持 dev 服务运行，在同目录另开 PowerShell。以下命令以仓库示例生成独立 12 帧管线样片。真实案例的同帧比对另从佩雷斯编排复制所需时段：同步平移卡时段和卡内绝对事件，使用同一剪取的口播作两端对照；含绝对时间且难以裁切的卡直接按原时间导出至目标帧。

```powershell
$sampleDoc = Get-Content -Raw public/demo/demo-916-overlay.json | ConvertFrom-Json
$sampleJob = Join-Path ([IO.Path]::GetTempPath()) ("overlay-003-" + [guid]::NewGuid() + ".json")
$jobText = @{ doc=$sampleDoc; fps=30; duration=0.4; base='http://localhost:5177'; keepFrames=$true } | ConvertTo-Json -Depth 64
[IO.File]::WriteAllText($sampleJob, $jobText, [Text.UTF8Encoding]::new($false))
node scripts/export-frames.mjs $sampleJob
```

读取本次输出报告的 mov 路径，以该路径替换下列命令的参数。应得到 12 帧、1080×1920、30/1、ProRes 4444 以及带 alpha 的像素格式，同时检查透明区域与卡片可见像素。对照索引从第 0 帧开始。编辑台采用与作业一致的成品预设，24 fps 与横屏 1080p 30000/1001 的逐帧步长另按各自分数验证。

```powershell
ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,profile,width,height,r_frame_rate,pix_fmt,nb_frames -of json "<本次 MOV 路径>"
```

## 第二波 · 保存与回看

- **SC-06** 在新的测试配置内写一份正式稿，等保存成功，关闭后恢复。删除最后一张卡再保存、重开，断言原字幕及零张卡，主动导出 JSON 后仍可读回空编排。模拟存储写入失败，失败状态下先导出 JSON，再恢复存储重试，核对成功时间与最近编辑。检查恢复本机稿和交付 JSON 的反馈各自对应实际结果。
- **SC-07** 对有口播及纯编排分别循环一张卡，至少两轮。记录起末帧号，检查同屏卡及口播随回环对齐。循环中切换选区、主动退出、删除目标及目标结束于片尾分别验证。退出后可连续播放越过原区间终点。
- 将两波操作记录与对应 SC 编号放在同一验收目录。桌面焦点、浏览器检查、无头样张、真实 MOV 各注明入口；记录未执行项目及原因。
