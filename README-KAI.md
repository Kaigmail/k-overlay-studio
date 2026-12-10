# K-Overlay-Studio（Kai 的 9:16 竖屏口播动效工作台）

给口播视频加动效层的编辑工作台,基于 [jeszhou/overlay-studio](https://github.com/jeszhou/overlay-studio)
(作者:一页枝鸥)改造的自用 fork,把原版 16:9 改造成以 **9:16 竖屏(抖音/视频号)** 为主的工作流。

**它的核心方法**(原作者的设计):动效卡提前做好、调好、验证过,躺在卡库里;AI 只负责读你的
字幕稿挑卡和对时间,不再现场生成动效。之后所有修改都在可视化编辑台里做——拖拽、滑杆、
下拉,五秒见效,零 token。最后导出透明动效层,拖进剪映盖在原片上,原片一帧不压。

> 授权:原项目为 source-available——可免费使用、成片可商用、允许为自己修改;
> 不得转售软件、不得搭同类对外服务。**本仓库务必保持 private,不要公开、不要转发源码。**

---

## 开始前必读(原作者的三条,条条都踩过坑)

1. **项目放在纯英文路径下**:不要有中文、不要有空格。Windows 建议 `D:\k-overlay-studio`,
   别放桌面和「我的文档」;macOS 建议 `~/k-overlay-studio`。视频工具链对中文路径兼容差,
   这一条能省掉后面一半的怪问题。
2. **放项目的盘至少留 20GB**:默认导出先出 PNG 序列再合成,1 分钟成片中间产物约 4.5GB、
   3 分钟约 9.6GB。空间不够只会得到一个半截文件,剪映只报「文件损坏」看不出原因。
   成片出来后,`exports/` 里除 `output/` 外的目录都是中间产物,可以整个删掉回收空间。
3. **字体要自己准备**(见下方「字体」一节):字体授权不允许随软件分发,所以仓库不带字体文件;
   不装也能跑,但大标题的排版和粗细会和设计稿不一样。

## 环境与安装

需要 **Git** 和 **Node.js 22 LTS（至少 22.12）**。视频导出还需要 **FFmpeg**，安装后在新终端运行 `ffmpeg -version` 和 `ffprobe -version` 确认两个命令都能用。

```powershell
# Windows 装 ffmpeg(PowerShell):
winget install --id Gyan.FFmpeg -e
```
```bash
# macOS 装 ffmpeg:
brew install ffmpeg
```

首次换机时，用有访问权限的 GitHub 账号登录 Git，再克隆私有仓库。Windows 可以用 GitHub CLI 完成登录和凭据配置，依次运行 `gh auth login`、`gh auth setup-git`。正式交接版本使用 `main`。

```bash
git clone https://github.com/Kaigmail/k-overlay-studio.git
cd k-overlay-studio
git switch main
node extra/restore-assets.mjs     # ① 先还原默认音效(见文末「音效为什么要还原」)
cd motion-playground
npm ci                            # ② 按锁文件安装(首次会下载导出用的 Chrome)
npx puppeteer browsers install chrome  # 确保已安装锁定版本的导出浏览器
npm run dev                       # ③ 启动编辑台
```

- **Windows 桌面启动**。先结束前面运行的 `npm run dev`，在 `motion-playground` 执行一次 `npm run build:desktop`。之后双击 `desktop/bin/K-Overlay-Studio.exe` 打开独立编辑窗口，关闭窗口即可退出。EXE 随项目使用，依赖本机 WebView2、Node.js 和导出环境，请保留在原目录。
- **浏览器启动**。运行 `npm run dev` 后打开 **http://localhost:5177**，也可双击 `motion-playground` 里的 `start-k-overlay-studio.bat`（Windows）或 `start-k-overlay-studio.command`（macOS）。Windows 可双击 `stop-k-overlay-studio.bat` 停止，macOS 在启动终端按 Ctrl+C。
- 旧快捷方式仍可用。新旧文件名对照见[安装指南](安装指南.md#第-5-步启动和停止)。

> npm 下载慢:换国内镜像再装——
> `npm config set registry https://registry.npmmirror.com`,装完可改回。

### 换机交接与验收

1. 在旧电脑用编辑台导出在制编排 JSON。浏览器自动保存的数据留在旧电脑。把编排引用的源视频、卡片素材、自定义字体和音效一起带到新电脑。
2. 在新电脑恢复字体和音效，导入编排 JSON，重新选择源视频。使用过上传卡片素材时，可以把旧电脑的 `motion-playground/public/_media/` 复制到相同位置，保留编排引用的文件名。仍有缺失时，在对应卡片重新选择本地素材。
3. 打开内置横屏示例，再拖入 `motion-playground/public/demo/demo-916-overlay.json`。播放确认落位、字体与音效，然后导出一小段透明 MOV，在剪映里叠到视频上，确认画幅、透明通道与声音。
4. 继续二次开发时，在 `motion-playground/` 运行 `npm run build` 和 `npm run check:cards`。要用 Spec Kit，再在仓库根目录用 Specify CLI 1.2.2 运行 `specify integration status`，确认 Codex 和 Claude Code 两套集成都完整。

日常换电脑时，先在当前电脑提交并推送开发分支，再到另一台切换同一分支后执行 `git pull --ff-only`。依赖锁文件变更后重新运行 `npm ci`。

## 先玩一遍示例(3 分钟)

准备页点 **「打开示例」**，一套 28 秒、17 张卡的演示编排会载入时间轴，按空格播放。
随便点一张卡,在右侧面板改它的颜色、大小、出现时间,就明白这工具怎么回事了,不需要准备任何素材。
竖屏示例另有一份:`motion-playground/public/demo/demo-916-overlay.json`(36 秒、10 张卡),
把这个文件拖进编辑台,就能看到 9:16 三带落位的实际效果。

选卡会暂停在当前帧。选中尚未出场或已退场的卡时，右侧会显示它的时段，点「定位到卡片」可跳到首个可见帧。时间轴的「上一帧」「下一帧」按导出面板所选的帧率步进，左右方向键仍可快移 0.5 秒，按住 Shift 时快移 3 秒。

人物聚焦卡如果指定了视频素材，请保留编排引用的文件。导出遇到无法读取或解码的卡内视频时，会提示对应路径。

## 字体(建议装,影响成片长相)

默认字体栈已定版为思源黑体优先:`Noto Sans SC → Source Han Sans SC → 思源黑体 → 苹方/雅黑`。
两种装法,任选其一:

- **系统安装**:装 Noto Sans SC(思源黑体)到操作系统,编辑台和导出自动生效。
- **丢进项目**(更稳,换电脑不丢):从
  [adobe-fonts/source-han-sans Releases](https://github.com/adobe-fonts/source-han-sans/releases)
  下载 OTF,放进 `motion-playground/src/assets/fonts/`,文件名按「家族名-字重数字」写,
  如 `思源黑体-400.otf`、`思源黑体-700.otf`、`思源黑体-900.otf`——会自动注册成一个字体家族
  (真字重渲染,大标题不糊),并出现在编辑台左栏「全局字体」下拉里;选中后会存进编排 JSON,
  导出同步生效。

## 做你自己的视频(完整工作流)

```
口播视频 → 导出 SRT 字幕 → AI 编排 JSON → Studio 导入微调 → 导出透明 MOV → 剪映置顶轨道
```

1. **准备字幕。** 在剪映识别字幕后导出 SRT，或用 Whisper 转写。在准备页输入本期制作根目录，点「读取目录」扫描 `Word` 下的字幕。也可以点「选择 SRT 文件」打开任意位置的字幕，根目录可留空。
2. **交给 Agent。** 准备页会显示交稿路径，点「复制给 Agent」发给 Codex 或 Claude Code。Windows 桌面端直接选择 SRT 时，Agent 读原始字幕，交稿默认存到 SRT 同级，例如 `口播字幕-动效-Agent-01.json`；需要另存一版时先点「新一轮编排」再复制指令。可在准备页改变本期输出目录。已读取制作根目录时，Agent 稿仍交到本期的 `Projects/overlay-studio/agent/overlay.json`。
3. **确认并微调。** 点「读取编排结果」拿到 Agent 的交稿，也可以点「选择 JSON 文件」打开另存的编排。核对画幅、卡数和待补项后，点「应用到时间轴」。准备页也有「手动编排」和「导入已有编排」入口。
4. **调整与导出。** 预览旁的「安全区遮罩」可随时开关，横竖屏各有一张参考图。拖动卡片可在画布内调整位置，遮罩只显示在预览里。章节条可以先在时间轴选中，再到预览画面拖动；需要归位时，点「落位与大小」里的「恢复编排位置与大小」。导出面板可选清晰度和帧率，核对尺寸与成品路径后点「开始导出」。默认只导出透明 MOV；勾选 WebM 才附加 WebM。Windows 桌面端直接选择 SRT 时，手调 JSON 和成品默认存到原始 SRT 同级目录。可通过「选择文件夹」单独指定成品目录。已读取制作根目录时，MOV 另交付到该期的 `Video/B-roll`，手调 JSON 交付到 `Projects/overlay-studio/edited`。普通浏览器直接选择 SRT 时，手调 JSON 由浏览器下载，成品默认存到 `motion-playground/exports/output/`。
5. **合成。** 把透明 MOV 拖进剪映，放在原片上方的轨道。

也可以直接在仓库根目录请 Agent「根据 SRT 生成动效」。仓库内置 `overlay-fx-generator`，各工具入口如下。

   | Agent | 入口 |
   |---|---|
   | Claude Code | `.claude/skills/overlay-fx-generator/` |
   | Codex 等通用 Agent Skills | `.agents/skills/overlay-fx-generator/` |
   | CodeBuddy / WorkBuddy 企业版 | `.codebuddy/skills/overlay-fx-generator/` |
   | WorkBuddy 桌面版 | `.workbuddy/skills/overlay-fx-generator/` |

   每个入口里都有一份 **Kai 版《我的偏好.md》**(9:16 默认、安全区、色义、数据可信等定版规则),
   AI 编排时自动遵循;想改规则就改这四个文件(内容保持一致),然后在 `motion-playground`
   里跑 `npm run sync:cards` 同步校验。

### 精修、草稿与循环回看

- **停在当前帧改卡。** 点时间轴色块、左侧卡片列表或预览里的卡，播放头会停在当前帧。要跳到该卡开始，点参数面板的「定位到卡片」。时间轴上的「上一帧」「下一帧」按当前成品帧率移动。
- **调整摆放和文字。** 暂停后拖动卡片，或用四角手柄、滚轮和「卡片大小」调整尺寸。默认移动单卡，要一起移动时选「移动整组」。需要单独摆放原组内的卡时，可以选「脱离自动排版」。恢复编排位置与大小会保留后来改过的文字。单行按 Enter 完成，多行按 Ctrl+Enter 或点「完成」。回到工作台后，可以用撤销和重做找回一次完整操作。
- **恢复草稿或交付 JSON。** 准备页的「恢复上次草稿」会显示项目名和保存时间。删掉最后一张卡后，仍可保存原字幕和空编排。保存失败时可点「重试保存草稿」，也可点「导出编排 JSON」单独交付。恢复本机草稿后，如需写入制作目录，按页面提示重新选择目录。
- **反复看一段。** 选中一张卡，再点「循环所选时段」，该时段的口播和所有同屏卡会一起回放。期间可以切换要编辑的卡；点「退出循环」从当前位置继续。

## 9:16 竖屏工作流(Kai 定版,与原版的区别)

- **切画布**:编辑台顶栏切换 16:9 / 9:16,确认后存进编排 JSON 的 `aspect` 字段;
  旧的横屏编排省略这个字段时按 16:9 打开。
- **导出规格**。横竖屏都可选 1080p／24 fps、1080p／30 fps、720p／24 fps、720p／30 fps。横屏尺寸为 1920×1080 或 1280×720，竖屏为 1080×1920 或 720×1280。旧横屏项目也可选 1080p／29.97 fps。选与剪映时间线一致的画幅和帧率。
- **导出选项**。「边渲染边编码」可直接把画面送入编码器，节省中间 PNG 空间。「并行渲染」适用于未分组、未精修且无变浅动画的字幕、章节条时间轴，其他编排自动使用单页渲染。两项默认关闭。
- **安全区**：按《画板 1》取 1080×1920 透明区域，上边 y=268，下边 y=1483，左边 x=59。右边在 y=769 处从 x=1017 收到 x=887，给平台按钮让位。编辑台的遮罩显示这个缺口；白模和遮罩仅用于预览。
- **落位**：章节条占 y=284–338；上带 y=352–690 放主卡，中间留人脸，下带 y=1010–1350 放副卡，字幕用 y=1370–1460。右锚和居中卡进下带。内容太大时会等比缩小，原编排的尺寸和微调参数仍保留。
- **色义 A 案(定版)**:颜色不表涨跌——内容横跨 A 股与美股,红绿含义相反,必然误导一半观众。
  **涨跌只用文字和箭头表达。** 四色含义固定:蓝=数据/中性、红=否定/风险、橙=转变、绿=达成/正向。
- **默认开关**:章节条(chapter-bar)默认开;字幕条(caption-track)默认关——字幕在剪映里
  另加,防止双字幕。
- **数据可信(硬约束)**:卡面上的数字、涨跌幅、排名必须来自口播稿或可核查来源,禁止编造;
  引语必须逐字来自稿件。这一条已写进《我的偏好.md》,AI 编排时会遵守。

## 目录速览

```
k-overlay-studio/
├─ motion-playground/     应用本体(编辑台 + 导出)
│  ├─ src/                源码;assets/fonts/ 放自定义字体
│  ├─ public/demo/        示例编排与字幕;public/sfx-default/ 默认音效(还原后)
│  ├─ scripts/            导出脚本等
│  ├─ exports/output/     导出的成片(透明 MOV/WebM)
│  ├─ 使用指南.md          原作者的详细使用指南
│  └─ package.json
├─ .claude/ .agents/ .codebuddy/ .workbuddy/   skill 四入口(含 Kai 版《我的偏好.md》)
├─ extra/                 音效 base64 包与还原脚本
├─ 安装指南.md / 操作指南.md   原作者文档(图文版,配图未入库)
├─ 修订计划-9x16竖屏融合.md    P1–P4 改造的完整计划与落地记录
└─ README-KAI.md          本文件
```

## 常见问题

- **编辑台打不开/端口被占**:5177 被别的程序占了,先关掉那个程序再 `npm run dev`。
- **导出报「磁盘空间不够」**:脚本会预检空间;腾出地方,或先删 `exports/` 里的旧中间目录。
- **导出失败或没反应**:先确认 `ffmpeg -version` 在终端里能跑(不在 PATH 是最常见原因),
  Windows 装完 ffmpeg 要重开终端。
- **字体没生效**:确认字体文件在 `src/assets/fonts/` 且改完重启了 `npm run dev`;
  或系统装的字体名对不对(思源黑体的英文名 Noto Sans SC / Source Han Sans SC 都在默认栈里)。
- **卡片没声音**:多半是没跑 `node extra/restore-assets.mjs`,或跑完没重启编辑台。
- **想换自己的音效**:把 mp3 放 `public/sfx/`,与默认音效同名即替换。

## 改了什么(P1–P4)

- **P1 双画布**:`doc.aspect` 贯通编辑台/导出视图/导出脚本;安全区红框 guide;9:16 导出 30fps。
- **P2 三带落位**:新增 `stageGeom()` 统一几何入口(横版数值与原版逐一相同、零回归);
  章节条收进安全区、字幕抬高、versus 改上下对撞;lint 新增居中卡「盖脸」警告。
- **P3 其余卡 + focus-card 重做**:20 张卡几何全量适配竖屏;focus-card 竖版人物框 920×760
  居中上半屏、要点区下半屏安全区全宽。
- **P4 色义/字体/偏好**:色义 A 案落码(恢复被原版别名掉的绿色通道);字体定版思源优先;
  Kai 版《我的偏好.md》写入 skill 四入口。

这是 fork,不跟上游同步(上游更新无法直接合并,换取竖屏改造的完整性)。
`scripts/export-frames-nosandbox.mjs` 是供特定容器环境使用的转发入口，不是第二套导出实现。常规本机运行使用 `scripts/export-frames.mjs`。

## 音效为什么要还原

15 个默认 MP3 以 base64 形式保存在 `extra/sfx-pack.json`。克隆后运行 `node extra/restore-assets.mjs`，恢复到 `motion-playground/public/sfx-default/`。生成的 MP3 由 Git 忽略，音效来源与授权说明随仓库保存。

## 验证记录

2026-11-17 已按仓库文件清单做过一次全新 clone 模拟(不带任何本地缓存):
还原音效哈希一致 → `npm ci` 装依赖成功 → `npm run build` 与 `npm run check:cards` 通过 →
编辑台启动正常 → 一份 9:16 测试编排导出成功(12 帧,ProRes 1080×1920,音效烘焙 2 处)。
