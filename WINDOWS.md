# Windows 快速开始

## 1. 下载、核对、解压

下载 [v0.3.2 Windows x64 便携 ZIP](https://github.com/Kaigmail/k-overlay-studio/releases/download/v0.3.2/K-Overlay-Studio-v0.3.2-windows-x64.zip) 及同版 [SHA256SUMS.txt](https://github.com/Kaigmail/k-overlay-studio/releases/download/v0.3.2/SHA256SUMS.txt)。其他版本从[项目发布页](https://github.com/Kaigmail/k-overlay-studio/releases)选择。不要选 GitHub 自动生成的「Source code (zip)」。可以用 PowerShell 核对下载：

```powershell
Get-FileHash .\K-Overlay-Studio-v0.3.2-windows-x64.zip -Algorithm SHA256
```

把结果与清单里同名 ZIP 的哈希比较。完整解压到有写权限的目录，例如 `D:\KOverlayStudio`，保留目录结构。升级时解压到新目录，先别覆盖旧版或项目。

## 2. 双击启动

双击 `motion-playground\desktop\bin\K-Overlay-Studio.exe`。便携包自带 Node.js、项目依赖、FFmpeg 和 ffprobe，不需要运行 npm 或更改 PATH。

本机仍需 64 位 Windows、.NET Framework 4.6.2 或更新版本、[WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) 和 [Microsoft Edge](https://www.microsoft.com/edge)。Edge 仅在本机用于渲染。启动器未做代码签名。

## 3. 用内置示例试导出

1. 准备页点「打开示例」，选一张卡改文案或挪位置。
2. 点「导出透明动效」，先选 `720p · 24 fps` 和一个可写成品目录。默认只出透明 MOV；需要 WebM 时在导出前勾选。
3. 把透明 MOV 放到剪映的原片上方，确认没被动效覆盖的地方还能看到原片。首次试用不需要自己的视频或 Agent。

要从字幕练起，可以配对导入包内的 `release-demo/demo.srt` 和 `release-demo/demo-candidate.json`。想修改代码，请看[源码安装指南](安装指南.md)。

## 4. 下一步：用自己的字幕、按卡导出

- 在准备页导入 `.srt`，用「复制给 Agent」生成编排，读入返回的 JSON 后再精修。首次试用不用 AI。
- 只想交出单卡或联动组，在导出面板展开「交给剪映 · 按卡或联动组」；先用默认的「保真优先 · 整卡」，查看实际选区和联动范围，再按清单对齐剪映时间轴。
- 想改原生文字或返修单段，先看[操作指南](操作指南.md#剪映协作v030)。重开后仍要人工核对，不要在正式剪映工程里直接覆盖。

遇到「5177 已占用」时，先保存旧工作台的工作，再手动关闭旧实例后重开；别为了起新版直接杀掉不明进程。升级和回退见[更新指南](更新指南.md)。
