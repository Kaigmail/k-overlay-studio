# 006 · 修复计划

日期：2026-12-07；分支：codex/006-fix-layout-update-loop；对应 [spec.md](spec.md)。
技术环境为 React 19、TypeScript 6、Vite 8、Puppeteer 与既有 verify:003 框架。

## 证据和根因

旧版合成卡在 9:16 两次自然复现，堆栈为 OverlayLayout 测量 → Canvas.updateLayout → setSelection → Canvas 重渲染 → 卡片重新测量；交付记录见 [PR #6](https://github.com/Kaigmail/k-overlay-studio/pull/6)。
循环尾部存在小于 0.0004 舞台像素的尺寸抖动；扩展角点缩放中还观测到约 1 像素级中间尺寸变化。JSON.stringify 精确比较放大了前一类抖动，但仅加小容差仍不能解决后一类反馈。
App.receiveLayout 的 scale 旁路已检查，相关失败记录中 scale 恒定，没有修改它的依据。

## 最终实施方案

1. 在 Canvas.tsx 内将选中框及其状态拆为 CanvasSelection 子组件。测量结果只更新这个子组件，避免反馈重渲染兄弟卡片层。保留 OverlayLayout、VerticalCardFit 的测量机制与真实尺寸通知。
2. Canvas 始终保存并向父级回传最新原始测量，手势和保存不使用取整数据。
3. 在选中框提交边界比较最近已提交快照。位置/尺寸容差为 0.01 舞台像素：约为观察到的初始抖动上界的 25 倍，仅百分之一像素；scale/fit 是无量纲值，另用 0.000001 容差。
4. card id、组名、顺序及可见成员数量精确比较。小幅真实变化相对最近提交值累计，达到容差后更新。
5. 子组件挂载及选卡后读取最新布局，覆盖效果库往返；退场、取消选择及播放状态保留原行为。

## 宪法与范围检查

使用独立分支实施 [Issue #5](https://github.com/Kaigmail/k-overlay-studio/issues/5)。产品变更仅 Canvas.tsx 与 layoutSelection.ts；没有改变几何、卡表、默认值、数据格式、错误保护、App scale、导出链或安装版本，无新依赖。未混入 005。
卡库未变无需 sync:cards，交付前仍必须 build 和 check:cards。方案无宪法例外。

## 验证顺序

- scripts/verify-006.mjs --baseline <SHA> 在隔离源副本替换旧 Canvas，必须捕获自然崩溃；同脚本在当前代码通过。
- 两画幅各 60 次拖动，15 轮角点缩放/滚轮/切卡/时间轴跳转；独立核对可见锚点和选中框误差 ≤1 舞台像素。
- 整组移动、真实 DOM 尺寸变化、JSON 下载重导入、效果库往返与卡片退场。
- layoutSelection 单元断言覆盖容差、累计变化、id/组名/顺序/数量、组 frame/box 及有无布局。
- npm run build、npm run check:cards、node scripts/verify-003.mjs --suite frames --suite document。
- Windows 使用隔离 workspace/profile 和已有未修改桌面宿主进行同一编辑 smoke，并核实启动/关闭；不访问原安装或用户存档。
- 比较旧/新双画幅初始卡面截图；原始证据仅留本地，入库仅保存脱敏结果摘要。
- 未改变导出链，不新增 MOV 导出验收；既有需要真实节目素材的用例明确列为未跑。

## 交付

PR 关联 Issue #5，记录准确 head SHA、验证命令与未跑项；发布独立于代码合并。
