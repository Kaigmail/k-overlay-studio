# K-Overlay-Studio

**开源 AI 口播动效工作台 · 501 种动效卡 · v0.3.2**

把口播字幕交给 AI Agent 生成初稿，再在时间轴上改字、拖位置、调节奏。导出的是透明动效层，盖到剪映里的原片上，不用重剪口播。适合财经解读、知识科普、教程和产品介绍。

Turn talking-head subtitles into editable motion graphics and export transparent overlays for your video editor.

[▶ 看 19 秒演示](docs/media/demo.mp4) · [🪟 Windows 快速开始](WINDOWS.md) · [📦 下载 v0.3.2 Windows x64 便携包](https://github.com/Kaigmail/k-overlay-studio/releases/download/v0.3.2/K-Overlay-Studio-v0.3.2-windows-x64.zip)

![真实口播前后对照：左侧添加动效，右侧原片](docs/media/sgr-real/before-after.png)

*真实制作案例：《SGR：企业增速只有一半》。左侧为叠加动效后的画面，右侧为同一帧原片。*

<p>
  <a href="docs/media/sgr-real/SGR-35.jpg"><img src="docs/media/sgr-real/SGR-35.jpg" width="31%" alt="公式药丸"></a>
  <a href="docs/media/sgr-real/SGR-65.jpg"><img src="docs/media/sgr-real/SGR-65.jpg" width="31%" alt="条形数据对比"></a>
  <a href="docs/media/sgr-real/SGR-95.jpg"><img src="docs/media/sgr-real/SGR-95.jpg" width="31%" alt="数值对比信息板"></a>
</p>

*公式解释、条形数据对比、数值对比 · 均为同一期真实成片的截图，点击可看大图。*

## v0.3.2 实战修补

- 混合动效按实际依赖分段，SGR 实战 25 卡独立导出，改一张只重渲染一张（#30）。
- 剪映 12.0 同一精修副本原轨原位替换、重开、备份回退已实战验收（#31）。
- 数据卡长标题智能换行，防止末字溢出底板（#36）。
- 升级后渲染指纹变化时需建立新版母版；旧交付包仍可校验。
[查看 v0.3.2 发布说明](https://github.com/Kaigmail/k-overlay-studio/releases/tag/v0.3.2) · [下载 SHA-256 校验文件](https://github.com/Kaigmail/k-overlay-studio/releases/download/v0.3.2/SHA256SUMS.txt)

## v0.3.0 引入的剪映协作功能

| 想做什么 | 用哪条路 |
| --- | --- |
| 只交出一张卡或一组联动 | **按卡导出（Spec 009）**：生成独立透明 MOV 和时间清单。不安全拆分的卡会按组或整片交付，也可能提示无法拆分。 |
| 在剪映里改字，不连装饰一起重做 | **原生文字与分层（Spec 010）**：仅支持条件满足且逐卡确认的样式；其余建议用整卡 MOV 保留外观。 |
| 已剪好的稿只改一个数字 | **增量返修（Spec 011，CLI）**：对比旧交付和新版，不覆盖原工程，按变动准备候选片段、前后对照和撤回依据。 |

[查看 v0.3.0 发布说明](https://github.com/Kaigmail/k-overlay-studio/releases/tag/v0.3.0) · [查看操作指南](操作指南.md)

## 第一次用：先改一张卡

**不用准备自己的视频，也不用先接入 AI。**

1. **打开示例。** 启动后，在准备页点「打开示例」，把内置编排放上时间轴。
2. **改一张卡。** 选中一张卡，改一句文案或拖一下位置，再播放那一段看看。
3. **叠到剪映。** 导出透明 MOV，把它拖到原片的上方轨道。只会叠加动效，原片透出来。也可以按需要导出 WebM。

想从字幕练起？[示例字幕](release-demo/demo.srt)和[配套编排](release-demo/demo-candidate.json)是一套，可以照 [Windows 快速开始](WINDOWS.md) 导入。

## 安装：自己来，或交给 Agent

- **自己安装：**下载 [Windows x64 便携 ZIP](https://github.com/Kaigmail/k-overlay-studio/releases/download/v0.3.2/K-Overlay-Studio-v0.3.2-windows-x64.zip)，按 [Windows 快速开始](WINDOWS.md) 校验、解压并双击启动。Node.js 与 FFmpeg 已随包提供。只想用软件，不要点 GitHub 的 `Source code`。想改代码，再看[源码安装指南](安装指南.md)。
- **让 Agent 安装：**把下面整段复制给能操作你这台 Windows 电脑的 Agent，例如 Codex 或 Claude Code。

```text
请在这台 Windows 电脑上安装并启动 K-Overlay-Studio，保留我现有的项目、素材和安装目录。

主仓：https://github.com/Kaigmail/k-overlay-studio
发布页：https://github.com/Kaigmail/k-overlay-studio/releases

1. 先看主仓的 WINDOWS.md。选择同一 Release 里的 Windows x64 ZIP 和 SHA256SUMS.txt（优先选正式版），下载后核对 ZIP 的 SHA-256。若主仓还没有可校验的便携包，告诉我并问我是否按《安装指南》从源码启动；不要改用旧公开仓或其他来源。
2. 检查 64 位 Windows、WebView2、.NET Framework 和 Edge。Windows ZIP 已自带 Node.js、项目依赖、FFmpeg 和 ffprobe，不要全局安装它们或改 PATH。在新的可写路径完整解压。遇到提权或重启，先说明原因。
3. 实际启动工作台，用内置或随包示例改一张卡，导出一段透明 MOV。不要拿我的真实项目做测试。
4. 告诉我版本、安装位置、下次如何启动，以及实测结果；如果没跑通，说清楚卡在哪一步。
```

## 用你自己的口播

**SRT 字幕 → AI 编排 → 时间轴精修 → 透明导出**

1. **给 AI 字幕。** 在准备页选择 SRT（字幕文件），写下这期的风格要求，点「复制给 Agent」。可以从 501 种动效卡里做快排；有口播和素材时也可以精编。
2. **拿回可编辑的编排。** Agent 交回 JSON（编排文件）。在准备页读入，核对画幅、卡片和待补素材，再应用到时间轴。
3. **把动效调到贴合台词。** 调文案、位置和出入场时间，逐帧或循环回看。支持 9:16 竖屏、16:9 横屏；竖屏安全区遮罩可以帮你留出平台按钮和字幕的位置。

![准备页：选中字幕后，可以复制编排指令给自己的 Agent。](docs/images/agent-handoff.webp)

![9:16 编辑台：左侧是卡片列表，中间是画布预览，下方是时间轴。](docs/images/vertical-editor.webp)

[操作指南](操作指南.md) · [竖屏示例](motion-playground/public/demo/demo-916-overlay.json) · [更新指南](更新指南.md)

## 如何交给剪映

1. **先选整条还是按卡。** 「导出透明 MOV」适合把整条动效叠在原片上；只想交出一段，在导出面板展开「交给剪映 · 按卡或联动组」，默认选「保真优先 · 整卡」。导出前确认实际包含哪些卡，导入后按清单对齐节目时间。按卡包默认无声。
2. **想在剪映改字，再选分层。** 「文字优先 · 逐卡确认」只在面板支持的构建及卡片上使用。面板列出的已验证构建为 Windows 剪映专业版 **11.9.3.14945**；选「其他或未知」时保留整卡。装饰与文字分开的试验仅支持「单词重点」的指定下划线样式，单行 1–7 个汉字、无关键词、1080p/24 fps。原生文字不会完全还原动画、字体和装饰；如两层需要一起移动，在剪映里同时选中。详见 [Spec 010 验收](specs/010-jianying-layers/quickstart.md)。当前剪映 12.0 按保真整卡回落，不承诺原生文字或分层。
3. **剪完只改一处，走增量返修。** 保留上次完整交付包和剪映手调备份。按 [Spec 011 协议](specs/011-revision-relink/contract.md) 生成替换单，先看变化和冲突，再在剪映副本手工替换。保存、关闭并重开后人工核对；目标已经是新版就不再替换，位置或变换不清楚就保留现场。需要撤回，回到手调备份另存。可编辑归档报告“不完整”时，不应当成已验证的无损恢复包。普通项目请按[落轨、核对与返修指南](docs/剪映普通项目交付与返修.md)操作。

**实测边界：**v0.3.2 在 Windows 剪映专业版 **12.0.0.15020** 完成普通竖屏合成项目及 SGR 精修副本的单段替换、重开和回退验证；横屏通过渲染与协议测试，未做同等长片真机验收。12.0 不属于已验证的「文字优先」构建。软件不会自动改写正式剪映工程，重开后仍需人工核对。

## 反馈与交流

有使用问题、功能建议或 Bug，欢迎在 [GitHub Issues](https://github.com/Kaigmail/k-overlay-studio/issues) 提出。

## 署名与许可

K-Overlay-Studio 基于 Jessie Zhou、茂茂AI 的项目思路进行的二次开发。项目源码采用MIT 许可证，可商用、修改和再开发。

[MIT 许可证原文](LICENSE) · [第三方许可与署名](NOTICE.md)
