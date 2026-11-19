# 技术调研 · 002

## 预览裁切

静态证据集中在 `App.css` 的两段 .stage-video、`hud.css` 的默认宽高、`Canvas.tsx` 的 stage 与人物框样式。普通视频先铺满容器并 cover，后续规则又指定逻辑宽高；默认变量为 1920×1080，竖屏舞台为 1080×1920。佩雷斯口播为 HEVC 480×854、24 帧，编排为 9:16，宽高比微差本身解释不了严重裁脸。上述是待动态验证的原因，案例本身没有 focus-card。

决定普通视频相对于当前舞台取 100% 宽高、居中 contain，并在导入/替换口播后恢复正常预览倍率；人物框继续使用既有几何和 cover。测实际计算尺寸及像素后再改规则。只改 cover 可能留下横屏外框；全局修改 HUD 变量会影响卡片。用独立夹具覆盖聚焦进入、离开及安全区。

## 导出管线

现有 `App.tsx` 根据画幅选帧率，`ExportView.tsx` 和 Puppeteer 按项目逻辑画布逐帧渲染。采用逻辑画布原尺寸渲染，在 FFmpeg 编码阶段等比缩小至 720；1080 沿用原像素链。这样保留 20 张卡的锚点、字体布局、字幕及安全区。缩小浏览器 viewport 会改变裁切；复用 job.scale 会改变卡片大小。MOV 保留预乘透明、ProRes 4444、BT.709；缩放预乘后的色值和透明度并验证边缘。WebM 保留 VP9 alpha。帧率使用同一分数驱动抽帧、虚拟时钟、进度、编码及音画同步。参考 [FFmpeg 滤镜文档](https://ffmpeg.org/ffmpeg-filters.html#scale)。

## Windows 入口

选用工作区伴随式 WinForms WinExe + 系统 Evergreen WebView2，保留 React 编辑台及本地 Node/Vite 服务。目标是 Kai 已配置的 Windows 工作站；EXE 可配套 SDK DLL、loader 和项目资源，一次构建后双击使用。此项不承诺任意干净电脑开箱即用。已发现本机有 WebView2 Runtime、.NET Framework 编译器、Node 和 FFmpeg，没有发现 dotnet SDK。实施时锁定适配已安装 Framework 的官方 WebView2 SDK，校验目标框架、编译器和 x64 loader，提供可重复构建命令。可执行文件嵌入应用图标，用户目录保存固定 profile。WebView2 官方建议检测运行时；本机缺失时显示可操作提示。[微软分发说明](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution)

没有选择外部浏览器应用模式，因为独立窗口身份和文件夹选择都需要可靠的宿主；Electron 可完成同样工作，但要额外分发浏览器。直接装载 dist 或 vite preview 会绕过 configureServer 中的导出、素材、制作目录和评审接口。采用原配置启动本机服务，桌面模式覆盖 open=false，只监听回环；单实例和端口所有权由宿主管理。WebView2 与用户浏览器各自保存草稿，保留原存储键，现有 JSON 可用于交接。

## 目录与验收

原生目录选择器交付系统实际选中的目录。采用宿主授权、服务登记的会话句柄，输出目录和制作模式的额外交付分开。开发入口继续支持原有作业及输出默认值。现有 production-api.ts 已有安全发布与冲突编号逻辑，优先复用其行为。不能只靠子进程退出码推断成功。

浏览器 DOM、视频解码和文件元数据可由脚本重复检查；剪映的透明解释、时间线对齐须经剪映自身验证。Kai 确认本机无剪映，因此本机只负责自动核验、生成参考画面及打包。剪映端使用 G5 上新建的测试草稿，按画幅和帧率分四组集中检验八份成品。
