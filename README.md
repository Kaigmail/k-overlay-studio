# K-Overlay-Studio

**把口播字幕变成能叠到剪映里的动效。** 用 AI 先排一版，你再在时间轴上改字、拖位置、调节奏。导出的是一条**透明动效层**，盖到剪映里的原片上，不用重剪口播。

Turn talking-head subtitles into editable motion graphics and export transparent overlays for your video editor.

[▶ 看 19 秒演示](docs/media/demo.mp4) · [🪟 Windows 快速开始](WINDOWS.md) · [📦 查看发布页](https://github.com/Kaigmail/k-overlay-studio/releases)

[![同一段口播的前后对比：左侧为原片，右侧加上手调后的动效。点击观看实机演示。](docs/media/before-after.png)](docs/media/demo.mp4)

## 第一次用：先改一张卡

**不用准备自己的视频，也不用先接入 AI。**

1. **打开示例。** 启动后，在准备页点「打开示例」，把内置编排放上时间轴。
2. **改一张卡。** 选中一张卡，改一句文案或拖一下位置，再播放那一段看看。
3. **叠到剪映。** 导出透明 MOV，把它拖到原片的上方轨道。只会叠加动效，原片透出来。也可以按需要导出 WebM。

想从字幕练起？[示例字幕](release-demo/demo.srt)和[配套编排](release-demo/demo-candidate.json)是一套，可以照 [Windows 快速开始](WINDOWS.md) 导入。

## 安装：自己来，或交给 Agent

- **自己安装：**先看[发布页](https://github.com/Kaigmail/k-overlay-studio/releases)有没有 Windows x64 ZIP。有的话，按 [Windows 快速开始](WINDOWS.md) 完整解压后双击启动。**还没有安装包时**，按[源码安装指南](安装指南.md)启动，不用去旧仓找预览版。
- **让 Agent 安装：**把下面整段复制给能操作你这台 Windows 电脑的 Agent，例如 Codex 或 Claude Code。

```text
请在这台 Windows 电脑上安装并启动 K-Overlay-Studio，保留我现有的项目、素材和安装目录。

主仓：https://github.com/Kaigmail/k-overlay-studio
发布页：https://github.com/Kaigmail/k-overlay-studio/releases

1. 先看主仓的 WINDOWS.md。选择同一 Release 里的 Windows x64 ZIP 和 SHA256SUMS.txt（允许预览版），下载后核对 ZIP 的 SHA-256。若主仓还没有可校验的安装包，告诉我并问我是否按《安装指南》从源码启动；不要改用旧公开仓或其他来源。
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

[使用说明](README-KAI.md) · [竖屏示例](motion-playground/public/demo/demo-916-overlay.json) · [更新指南](更新指南.md)

## 署名与许可

K-Overlay-Studio 基于一页枝鸥（Jessie Zhou）的 [Overlay Studio](https://github.com/jeszhou/overlay-studio) 获授权二次开发。上游项目最初的思路受茂茂AI 的公开分享启发。项目源码采用 [MIT 许可证](LICENSE)，可商用、修改和再分发。版权署名及第三方许可见 [NOTICE.md](NOTICE.md)。
