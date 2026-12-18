# Windows 快速开始

## 1. 下载、核对、解压

从[项目发布页](https://github.com/Kaigmail/k-overlay-studio/releases)选择同一版本的 Windows x64 ZIP 和 `SHA256SUMS.txt`。不要选 GitHub 自动生成的「Source code (zip)」。可以用 PowerShell 核对下载：

```powershell
Get-FileHash .\K-Overlay-Studio-v0.3.0-windows-x64.zip -Algorithm SHA256
```

把结果与清单里同名 ZIP 的哈希比较。完整解压到有写权限的目录，例如 `D:\KOverlayStudio`，保留目录结构。升级时解压到新目录，先别覆盖旧版或项目。

## 2. 双击启动

双击 `motion-playground\desktop\bin\K-Overlay-Studio.exe`。便携包自带 Node.js、项目依赖、FFmpeg 和 ffprobe，不需要运行 npm 或更改 PATH。

本机仍需 64 位 Windows、.NET Framework 4.6.2 或更新版本、[WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) 和 [Microsoft Edge](https://www.microsoft.com/edge)。Edge 仅在本机用于渲染。启动器未做代码签名。

## 3. 用内置示例试导出

1. 准备页点「打开示例」，选一张卡改文案或挪位置。
2. 点「导出透明动效」，先选 `720p · 24 fps` 和一个可写成品目录。默认只出透明 MOV；需要 WebM 时在导出前勾选。
3. 把透明 MOV 放到剪映的原片上方，确认没被动效覆盖的地方还能看到原片。首次试用不需要自己的视频或 Agent。

要从字幕练起，可以配对导入[示例字幕](release-demo/demo.srt)和[示例编排](release-demo/demo-candidate.json)。

## 4. 继续制作与升级

先用内置示例验证导出，再把自己的字幕交给 Agent 编排（也可以手工制作）。需要按卡导出时，在导出面板展开「交给剪映 · 按卡或联动组」。原生文字只在面板支持的构建和卡片上使用；增量返修只在工程副本里操作，重开后人工核对。

详见[在线操作指南](https://github.com/Kaigmail/k-overlay-studio/blob/main/操作指南.md)和[升级与回退](https://github.com/Kaigmail/k-overlay-studio/blob/main/更新指南.md)。
