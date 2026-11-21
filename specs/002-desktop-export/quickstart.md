# 002 自主验收指南

从仓库根运行以下 PowerShell。选择测试工作盘上全新的输出目录，日志、截图和样片都写在那里。验收只读佩雷斯原始素材。

```powershell
Set-Location motion-playground
node --version
ffmpeg -version
ffprobe -version
npm run build
npm run check:cards
```

阶段一至三使用以下命令。验收脚本负责启动并回收自身服务。普通浏览器回归使用隔离端口和浏览器配置，测试上传写入当次验收工作区。Windows 默认把验收批次放在项目所在盘的 `Codex-acceptance/k-overlay-studio/002`，可通过 `VERIFY_002_ROOT` 指向另一工作盘。若验收浏览器使用本机 Edge，应在本次命令环境中通过 `PUPPETEER_EXECUTABLE_PATH` 显式指定并记录；实际导出浏览器另做验证。

```powershell
$caseDir = 'D:\小米互传接收站\K-Overlay-Studio-佩雷斯真实案例-002开发用'
$fixtures = 'fixture-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
$run = 'preview-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
npm run verify:002 -- --suite fixtures --run-id $fixtures
npm run verify:002 -- --suite preview --case-dir "$caseDir" --run-id $run --fixture-run-id $fixtures
npm run verify:002 -- --suite geometry --run-id $run --fixture-run-id $fixtures
```

对照修改前后时，两次使用同一个 `--fixture-run-id`。复跑时使用新的 `--run-id`，并传入 `--baseline-run-id <修改前批次>`。预览生成对应的原片参考图、截图、差异图和测量记录，导出视图比较同环境的截图哈希。

阶段四调用实际 Puppeteer 渲染器。若匹配版本的 Chrome 置于验收工作盘，可在本次命令环境中用 `PUPPETEER_CACHE_DIR` 指向 Puppeteer 缓存，或用 `PUPPETEER_EXECUTABLE_PATH` 指向已核验的浏览器程序。清单位于本次批次的 `export/manifest.json`。

```powershell
npm run verify:002 -- --suite export --run-id ('export-' + (Get-Date -Format 'yyyyMMdd-HHmmss')) --fixture-run-id $fixtures
```

真实桌面验收使用产品端口，遇到占用时保留现有进程。构建生成 `desktop/bin/K-Overlay-Studio.exe`，日常从该位置双击启动。当前工作站已有验证过的 Puppeteer Chrome 时，可用 `npm run build:desktop -- -RendererPath '浏览器可执行文件的绝对路径'` 写入本机配置。常规构建会沿用此配置或 Puppeteer 缓存。

```powershell
$caseDir = 'D:\小米互传接收站\K-Overlay-Studio-佩雷斯真实案例-002开发用'
npm run build:desktop
npm run verify:002 -- --suite desktop --case-dir "$caseDir"
$exportRun = '<已通过的 export 批次 ID>'
$handoffRun = 'g5-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
npm run verify:002 -- --suite g5-handoff --run-id $handoffRun --export-run-id $exportRun --case-dir "$caseDir"
```

每次生成 run-id，报告含运行环境、实际命令、输入校验值、测试配置、时间点、实测值、证据路径、分项结论。G5 打包阶段读取本轮已通过检查的实际成品清单，可用显式 run-id 重试。PNG、MOV、WebM、临时 profile 和 JSON 证据不入库；保留失败样本直到定位。

## 阶段一至四收尾记录

[T001–T015 已完成](tasks.md)。下列路径均相对于本机验收根目录。

| 记录 | 结果 |
|---|---|
| `20261119T083317711Z-baseline/baseline/environment.json`、`phase3-inputs/fixtures/result.json` | 保留实施前环境、真实案例输入校验和可重复的测试素材。 |
| `phase34-preview-closeout/preview/result.json` | 22 项通过。两种导入顺序均能解码佩雷斯 HEVC 原片并在缩小窗口后看全构图。替换素材保持播放头位置。 |
| `phase34-geometry-final/geometry/result.json` | 16 项通过。聚焦前后恢复完整构图，横竖屏导出视图与各自基线截图一致。 |
| `phase4-acceptance/export/result.json`、`phase4-acceptance/export/manifest.json` | 阶段四完整运行 24 项通过，生成 8 份 MOV 和 8 份 WebM。目录选择由测试宿主完成。 |
| `phase34-audit/after/result.json`、`phase34-audit/fixed-delivery/result.json` | 补漏后复验键盘操作、中文路径和目录失效恢复，并实际导出竖屏 720p／24 fps 的 23 帧 MOV 与 WebM。八档矩阵沿用前一批证据。 |

## 阶段五收尾记录

T016–T022 已完成。本机桌面验收批次为 `phase5-desktop-verified`，`desktop/result.json` 的 14 项通过。另有 `phase5-browser-smoke/smoke/result.json` 记录旧网页入口冒烟检查。网页构建、卡库检查和桌面构建均通过。

- 从项目外启动与正式产物 SHA-256 一致的 EXE，验证独立窗口、图标、重复唤醒、端口冲突、缺少 Node 的提示和日常模式禁用调试连接。
- 系统弹窗实选中文目录并测试取消。双格式成品发布成功后恢复最近目录，目录被移走时提示重选。
- WebView2 原生预览佩雷斯 HEVC 原片（480×854，约 197.69 秒），对照 12.25 秒原片帧通过构图检查。未触发临时转码。
- 交付验证用原编排开头 2 秒及 0.5 秒尾段，输出竖屏 720×1280／24 fps 的 60 帧 MOV 和 WebM，逐份解码并测得透明背景和可见动效，原片与原编排的校验值一致。整段编排试跑用于观察长导出及取消，未完成整段输出。
- 实测取消导出与等待成品发布后退出，两种流程均回收本次服务、渲染子进程和桌面临时导出目录。

阶段五复查批次 `phase5-audit-close/desktop/result.json` 的 15 项均通过。新增证据覆盖正在抽帧时取消并清理未完成缓存、导出中返回编辑台后再等待退出，以及默认目录导出成功后重启恢复默认目录。桌面服务跳过导出产物和抽帧缓存的文件监听，并通过本地接口按需提供 JPEG。关闭控制请求使用独立连接，服务超时时会要求确认是否强制退出。另有 `phase5-audit-frame-http/result.json` 记录 JPEG 读取，`phase5-audit-browser-final/smoke/result.json` 记录旧网页入口复验。

## 阶段六总验收与交接

本机总验收记录在 `phase6-final/acceptance/local.json`。产品源码对应 `b2b7c51`，三个构建与检查命令 `build`、`check:cards`、`build:desktop` 均通过。以下路径相对于本机验收根目录。

| 记录 | 结果 |
| --- | --- |
| `phase6-preview-baseline/preview/result.json`、`phase6-final/geometry/result.json` | 预览 22 项、构图 16 项通过。历史对照使用原夹具目录，本轮新生成的 7 份夹具与原夹具逐份 SHA-256 一致。 |
| `phase6-export-verified/export/result.json`、`phase6-export-verified/export/manifest.json` | 25 项通过。八档生成 8 MOV 和 8 WebM，也通过旧作业、横屏 29.97 和发布异常检查。保留前两轮超时记录，最终批次独立重跑整套矩阵。 |
| `phase6-final/desktop/result.json` | 真实 EXE 15 项通过。使用佩雷斯原片预览，以及 2.5 秒交付短样，复验原生目录选择、双格式发布、重启记忆与退出回收。 |
| `phase6-final/g5-handoff/result.json` | 已用 `phase6-export-verified` 批次生成 G5 ZIP，解包后核对 55 份文件的路径和 SHA-256，并检查操作单链接。包内含 8 MOV、4 段底片、40 张参考图、操作单、结果表与清单。 |
| `phase6-final/acceptance/g5.json`、`phase6-final/acceptance/G5-结果表.md` | 2026-11-21 收到 Kai 在 G5 的四份剪映成片。八档透明、构图和进退场通过，进退场各与参考相差 0 帧。成片的 24 fps 组各 96 帧，30 fps 组各 120 帧。剪映版本号未记录，横屏深色测试底片上的卡片底色比参考略浅。 |

`acceptance/local.json` 保存交包时的本机验收快照，阶段六最终结论见 `acceptance/g5.json`。回传成片、逐帧测量和画面对照图见 `acceptance/g5-evidence/`。

2026-11-21 收尾复查再次核对原交接 ZIP、清单所列 54 个文件、8 份源 MOV 和 4 份回传成片的 SHA-256。使用 `acceptance/g5-evidence/recheck.py` 从归档成片复算，八档帧号与原报告一致。竖屏 30 fps 的 1080p 段在时间线 F111、F112、F114、F115、F116 触发局部差分，逐帧查看确认五帧均只有底片，动效没有重现。复算命令为 `python <recheck.py 的路径> <新的输出目录>`，依赖 FFmpeg、NumPy 和 Pillow。

打包脚本逐档核对导出通过记录中的作业 ID 和 MOV 路径。`phase6-audit-20261121-120016/g5-handoff/result.json` 记录重打包及解包复验通过，`phase6-altered-20261121-120016/g5-handoff/result.json` 记录作业 ID 不匹配时拒绝打包。G5 实收继续对应原交接 ZIP 的 SHA-256。

验收脚本遇到已确认结束的渲染页导航超时会重新提交一次同档位，并在成功条目里记录首次失败。最终八档批次无此重试。

### 1. 预览和构图（FR-01）

1. 修复前后都从普通编辑台导入佩雷斯 MP4 与 JSON，两种顺序各跑一次。等待视频解码、seek 完成，选择没有叠卡或遮挡的时刻。用 FFmpeg 从原片取同一帧，按应有居中缩放对齐后比较可见区域。保存预期图、实图和差异图，排除 UI 及色彩解码误差。无法解码必须报错，换测试片不能代替真片。
2. 自动生成带不同颜色四边和中心圆的高分辨率短片，覆盖同画幅与横竖相反、两种窗口大小；测四边标记都可见、留边对称、中心圆保持比例、时间线及侧栏可操作。另用 focus-card 片段记录进入前、框内及退出后帧，验证回到完整构图。
3. 经导出视图注入真实 doc 并截横竖各一帧，对照同环境基线，核对 stageGeom 横屏四个基准数值及竖屏落位；720 按同一比例映射至输出尺寸。

### 2. 八档成品（FR-02、FR-03）

生成带可测透明背景、半透明边缘和定时标记的两秒编排，另以实际卡测布局。由正常导出请求顺序跑八个短作业，每档均生成 MOV 和 WebM。24 fps 应为 48 帧，30 fps 应为 60 帧。另跑旧无预设作业和横屏 30000/1001，记录回归。前台至少通过真实面板实际触发各种预设选项，核对送出字段；保留一条完整桌面点击链。

```powershell
ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=codec_name,profile,width,height,avg_frame_rate,nb_read_frames,pix_fmt,color_space -of json "$mov"
```

用实际生成的路径赋值给 $mov。逐份解码，MOV 校验 ProRes 4444、BT.709、alpha 实值；VP9 以支持 alpha 的 libvpx-vp9 解码。用两种已知底色合成同一帧，按 MOV 预乘方式比较透明区、实体和羽化边缘；不能只读像素格式。按同一时刻对齐 720/1080，检查卡片边界（归一到 720 后允许 2 像素栅格差）及标记起止（最多一帧）。有音效时核对音轨和时间位置。自动报告实际尺寸、帧率分数和误差。

### 3. 真实桌面与目录（FR-04、FR-05）

由脚本从项目以外的目录启动构建出的 EXE。以窗口进程、标题和可访问控件确认主窗出现；日常模式不打开外部浏览器。用隔离 profile 和仅测试时启用的 WebView2 调试连接执行真正的导入/导出操作；系统文件夹框用 Windows UI Automation 选择中文目录并测试取消。用佩雷斯原件完成一次从桌面启动到实际成品落盘的完整流程。长导出先检查工作盘余量；空间不足明确报告，独立短矩阵继续执行。

重启检查上次成功路径；依次测试不可写或失效目录、同名成品、重复提交和额外交付失败后的重试。验证已存在的同名文件不被覆盖、成品路径和界面反馈一致。模拟已有实例/端口占用，验证外部进程存活；退出后验证属于本实例的子进程均已回收。替身测试只覆盖故障分支；至少一次实测原生目录选择器。

### 4. 本机备包，G5 剪映实收（规格成功标准 2）

**Agent 在本机完成**：从同一验收批次收集八份新导出的短 MOV，按横屏 24、横屏 30、竖屏 24、竖屏 30 分为四组。每组放入 720p 和 1080p 各一份、与该组匹配的参考底片，以及标明帧号和时间码的预期合成画面。竖屏底片取自佩雷斯原片，横屏用标为测试用的横向底片。案例自带旧成品只作参考。包内另附操作单和结果表，列明每个样本的轨道放置位置、检查帧、预期起止点及一帧容差。由本机脚本先校验八份文件、清单哈希、参考图及相对路径，再在不同目录解包检查。交付时提供包位置、大小和校验值，Kai 只需迁移一个包。

**Kai 在 G5 完成一次集中操作**：解包，在剪映按操作单建立四条匹配的测试时间线。每组底片与两份 MOV 按操作单分段对齐，检查底片透出、构图和动效起止。记录剪映版本；每组保存一段覆盖两份样片的剪映短成片，或保存覆盖两档及检查时间码的时间线截图。回传证据后由 Agent 对照参考画面和时间点，填写八档结果。证据不足的项目保留待验，仅补缺失项。

交包时分别列出本机自动检查结果和“G5 剪映待验”；实际收到对应证据后再更新剪映结果。
