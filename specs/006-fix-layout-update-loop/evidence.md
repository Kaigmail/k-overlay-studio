# 006 · 复现与证据摘要

日期：2026-12-07；产品基线 a9b5c3a47bab43e39ef25c8a3ab18e771b03e8f1；状态：已自然复现，Dot 审核通过后完成修复与验收。

## 环境与隔离

Windows G5，Node 22.22.3，使用项目现有 withEditor/isolateWorkspace 与 Puppeteer。所有生成源副本、浏览器独立 profile、缓存、合成文档、截图与诊断数据仅保存在本地 Codex 证据目录。未访问现有浏览器存档，未导入原节目素材，未改原工作区源码。
复现脚本为本地 baseline.mjs；诊断脚本 trace.mjs。临时工作副本对 Canvas 增加纯测量记录，无修复或故障注入。
本文件仅保存摘要，不上传诊断日志或原始测量记录。

## 合成复现步骤

1. 新浏览器上下文，视口 1440×1000。
2. 导入 version=1、dark、总长 20 秒合成 JSON，三张卡 start=0/end=20：
   synthetic-pin（pin-board）与 synthetic-stat（stat-proof，value=123，label=合成测试）同 seg=test；
   synthetic-quote（quote-lockup，quote=合成字幕用于布局回归测试）独立。
3. 按三次 ArrowRight；等待字体就绪。
4. 依次循环选中 pin/stat/quote，按 Alt 通过 .card-edit-label 拖动，位移交替 (+11,-5)、(-9,+7) 浏览器像素，每次 5 个移动事件。
5. 每轮检测 React 错误，最多 60 次。未清档、未关闭 CrashGate。

## 结果

| 批次 | 画幅 | 结果 |
|---|---|---|
| 原版自然复现 | 9:16 | 第 12 次拖动后 CrashGate 显示“编辑台出错了”，Maximum update depth exceeded |
| 原版自然复现 | 16:9 | 60 次拖动完成，无捕获错误 |
| 纯记录诊断复现 | 9:16 | 第 15 次拖动后同样崩溃 |

错误堆栈共同路径：Canvas.updateLayout → dispatchSetState → OverlayLayout.measureRef.current → useLayoutEffect 提交阶段。未将第二次的拖动次数当成固定复现阈值。

诊断批次最后 50 次回传全部针对 synthetic-quote：
- scale 恒为 0.8903954802259887。
- width 范围 787.9998092437071–788.0001489170986（跨度约 0.000340 舞台像素）。
- height 范围 203.52482340773787–203.52512402333582（跨度约 0.000301 舞台像素）。
- x/y 在所观察尾部保持不变。

## 当前根因判断与限制

已证明自然操作能触发测量→选中框更新→重渲染的同步反馈循环，循环中肉眼等价的尺寸差异仍被 JSON.stringify 判为不同。竖屏适配/DOM 变换测量涉及亚像素误差；尚未单独归因于某一个 DOM 算法。App.receiveLayout 的 scale 更新也是需排查的旁路，本次尾部 scale 稳定，不能把它当作此次尾部循环的直接驱动。
修复应切断等价测量的状态反馈，同时保留原始测量供手势使用，验证真实内容、尺寸、组元数据和切换卡片仍生效。不能只做延迟回调来推迟崩溃。

## 本地证据定位

Codex 当前聊天的 visualizations 目录：
- baseline-1796652967714：原版两种画幅、合成 JSON、result.json、portrait.png（崩溃页）、landscape.png。
- baseline-1796653059730：诊断复现、result.json（含最后 150 条测量）、portrait.png。
- baseline.mjs / trace.mjs：可重复执行的合成复现驱动。

原始数据及脚本尚未入库，后续将可复跑测试规范化到 motion-playground/scripts/verify-006.mjs。

## 最终修复与验收（2026-12-07）

Dot 已在本 G5 会话审核通过后实施。产品修改仅 Canvas.tsx 和 layoutSelection.ts。
最终根因是卡片测量结果更新 Canvas 内的选中框状态，导致被测卡片树再次渲染并同步重测，形成反馈。精确浮点比较使亚像素噪声触发它；角点缩放中还存在约 1 像素的中间尺寸变化，单加 0.01 像素容差仍能失败。
最终将选中框及状态下移到 CanvasSelection 子组件，使测量回传只更新框，不再重渲染被测卡片树；并在该边界用最近已提交快照进行容差比较。Canvas 原始布局引用和父级回传保持最新，App scale 未修改。详情见 plan.md。

### 验证命令与结果

均在 motion-playground/ 执行，输出目录为本地隔离证据目录。

| 命令/检查 | 结果 |
|---|---|
| node scripts/verify-006.mjs --baseline a9b5c3a47bab43e39ef25c8a3ab18e771b03e8f1 --output <新证据目录> | 预期失败：9:16 捕获同一 Maximum update depth exceeded；16:9 全部通过 |
| node scripts/verify-006.mjs --output <新证据目录> | 通过：两种画幅各 60 次拖动、15 次角点缩放、15 次滚轮缩放、15 次时间轴跳转及重复选卡，零错误 |
| 同一脚本的附加检查 | 通过：整组移动、真实尺寸变化、JSON 下载后重导入、效果库往返、卡片退场；选中框与实际锚点误差 ≤1 舞台像素 |
| layout-comparison 单元断言 | 通过：噪声过滤、累计变化、card id/组名/顺序/可见数变化、组 frame/box、无布局 |
| node scripts/verify-006.mjs --desktop --output <新证据目录> | 通过：真实 Windows EXE/WebView2 隔离窗口，同一 9:16 压力与保存恢复检查全部通过；启动及关闭检查通过 |
| npm run build | 通过；仅现有大 chunk 提醒和本机 electron_mirror 配置提醒 |
| npm run check:cards | 通过：498 张默认文案、501 种卡库、缓动和四入口同步检查 |
| node scripts/verify-003.mjs --suite frames --suite document | 通过；帧边界、v1/双画幅精修保存、顺序/组引用及未知版本保护 |
| git diff --check | 通过 |

本机 npm 对带 --suite 的 npm run 参数解析失败，因此既有测试使用直接 node 脚本命令通过；未修改 npm 配置。

### 修复前后画面对照

同一合成卡、1440×1000 视口、字体就绪及 1.5 秒初始画面：
- 9:16 旧/新 PNG SHA-256 均为 E0050AC89EBD46C3DD9F25020A3ADCA4F57E48CD9AA2B2329B225BF635493C98。
- 16:9 旧/新 PNG SHA-256 均为 B3E012001E12CC7B8828CF90EE962CFF5331B163DF356304ECE07DCDF203C37F。
- 已人工查看崩溃页、双画幅编辑后截图及 Windows 编辑后截图，选中框随卡片显示。

### 本地最终结果定位

当前 Codex 聊天 visualizations 目录：
- acceptance-baseline/result.json：旧版失败对照；两画幅 *-initial.png。
- acceptance-browser/result.json：完整双画幅回归及计数，初始/编辑后截图。
- browser-import-awaited/result.json：最终脚本补足异步导入等待后的双画幅全通过。
- windows-import-awaited/result.json：真实 EXE 启停、60 次拖动、15 轮缩放/跳转、整组、实际尺寸变化、下载重导入及库往返全通过。
- existing-003/20261207T143625308Z-a6d6780f/result.json：既有 frames/document 全通过。

Windows 早期测试发现体检浮层遮挡及异步导入尚未完成就选卡的测试竞态，修正为关闭正常浮层并等待导入默认首卡/第 0 帧后，完整通过；没有为此改产品代码。已有桌面宿主二进制未修改，SHA-256 为 03e14a3254695684743f12be79d09bc65e782551bd7e768381e188964b66e6f1，仅复制到临时隔离 workspace 使用。结束后测试服务已退出。

### 未跑项和边界

- 未使用真实 SGR 视频/SRT，未接触 5070Ti 或 release 安装；本次证据基于 G5 合成卡。
- 未运行 verify:003 全套：baseline/us1/us2/us4 依赖真实节目案例，us3 涉及更广文字编辑/导出链；本次运行相关 frames/document，并由新脚本覆盖编辑与保存路径。
- 未跑 MOV 导出、安装包重建、原生输入法或长时间生产剪辑；产品修改不涉及导出或桌面宿主。
- 未单独做字体延迟加载及窗口反复缩放专项。截图比较覆盖本次固定视口样例，不代表全卡库逐卡证明。

PR 仅提交私有仓库并保持草稿；由 Dot 验收后合并，本任务不合并、不发布。原始日志、浏览器 profile、合成下载稿和截图均不入库。

## 交付记录

草稿 PR：https://github.com/Kaigmail/k-overlay-studio/pull/6 。Issue #5 看板状态已改为待验收，等待 Dot 验收。源码提交为 7b612c8f728e8d559486c70aa6137522732858f7；后续仅更新本交付记录。准确最新 head SHA 见 PR。未合并、未发布。
