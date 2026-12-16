# 010 三卡验收

## G1 实测通过 · 2026-12-16

基于 a2ed21e 的 010 工作区，Windows 剪映专业版 11.9.3.14945。仅测试 1080×1920、24 fps、12 秒的合成工程。交付包清单 SHA-256 为 `fe88101d00b7ff57e78ca3d730aec8e2f2da522c7fbcd0580fc6be00075366f7`。

- 用独立 Python 写入器 pyJianYingDraft 0.3.1 从校验后的包新建本地草稿，未改索引。标题直接来自 kinetic-focus.title，底片、整组 ProRes 4444、文字各一轨。只保留主文字，剪映使用系统字体、粗体、字号 6，位置按实测框中心换算。字形、字号和原动画没有等效还原。
- 在剪映把“效率”改为“效率能衡量所有价值吗？”。剪切并在第 60 帧粘贴透明片段，标题位置不动。第 77 帧分别隐藏文字和媒体，无残字、重影、黑底或截字。恢复两轨，看到本地自动保存后关闭草稿并退出应用。
- 确认进程退出，重新启动并打开同一草稿。第 77 帧可见长标题、独立动效和明暗网格，原生面板仍可选中全文。用下一剪辑点逐次读取底片帧号，标题 [24,96)，透明片段 [60,132)，起止误差均 0 帧。binding.json 仅描述初始组装，剪映内剪切粘贴后不沿用初始片段 ID。
- 本地证据位于 exports/G1b/ 下的 before.jpg、text-off.jpg、motion-off.jpg、saved.jpg、boundary1.jpg 至 boundary4.jpg、reopened.jpg 和 editable.jpg。保留 grid.mp4 和 package/media，草稿引用这些文件。

### 开发复验

在 motion-playground 下使用 Node 22、Windows Arial 和支持 drawtext 的 FFmpeg。每次换用全新输出目录。最后一步需要独立 Python 环境安装 pyJianYingDraft==0.3.1，缺少时仍可验证中立包。不要对已有工程运行。

```text
node scripts/verify-010/fixtures.mjs exports/G1-new
node scripts/deliver.mjs plan --job exports/G1-new/job.json --out exports/G1-new/plan.json
node scripts/deliver.mjs render --plan exports/G1-new/plan.json --out exports/G1-new/package
node scripts/verify-010/package.mjs exports/G1-new/package
node scripts/jianying/assemble.mjs exports/G1-new/package exports/G1-new/grid.mp4 exports/G1-new/draft
```

最后一条只创建离线副本。真机复验需在剪映关闭时将目标指定为本机草稿根目录下的全新子目录，再从首页打开。无可见入口时不得计为通过。测试只覆盖此版本与样本，未做成片导出或横屏验收。

## G2 真机验收通过 · 2026-12-16

基于 a2ed21e 的 010 本地工作区，Windows 剪映专业版 11.9.3.14945。两份全新无声草稿均为 24 fps、16 秒，前 8 秒为四个原生文字片段，后 8 秒为四段独立整卡媒体。只验收 A/C/D，未执行 B/E/F。

| 草稿 | 清单 SHA-256 | 实测 |
| --- | --- | --- |
| K010-G2-V2 | `5f939ae136df6b793920a4876d7590c4a52a36011fd0c68aee5deaa82fd69950` | 9:16，四张卡逐一在文字面板改写并关闭重开，长标题、重点是选择、逐字出现的答案、引语第二行的句号全部保留 |
| K010-G2-H2 | `180e9c978e43103978a280bc8953ade7052c0570d6682e6ef6be22e33987dee2` | 16:9，逐一选中四张卡核对原生文字面板。实改第一张并关闭重开，全屏核对长句完整，编辑器浮钮仅遮挡小预览 |

两画幅均核对了以下结果。

- 无署名引语显示“时间/价值”和“值得思考”两行，标记不进入正文。带署名引语完整保留“测试作者”，未同意简化的逐字卡在第 247 与 271 帧显示不同动画进度。
- 对比卡以 50% 为基准，在 K 源构造 70% 和 75% 两个版本，分别显示高出 20 和 25 个百分点。经典版不显示精修说明，因此将结论明确写入标题。核对原帧与剪映画面，基准柱相对缩短，选中片段仅见视频属性。结论由合成样本同步填写，不提供自动改写结论功能。
- 空主文案、缺失指定字体、未知卡型由自动测试验证拒绝。超宽、未验证版本、手调、标签、副标题、署名、联动组等按条件回退或阻止。浏览器实测强制署名卡可编辑时阻止，立即改为允许回退可重新规划，切换偏好后清空计划。
- 证据保留在本机 exports/G2V2/、exports/G2H2/ 及 exports/010-panel.png。compare.png 是同时间点的 MOV 局部对照，非剪映成片。保留草稿引用的底片和媒体。仅验证上述构建与变体，未执行发布、真实项目写入或成片导出。

### G2 复验方式

交付面板默认保真。选择文字优先和目标构建后，逐卡指定只要主文字，可选允许回退或必须可编辑。生成计划时看每个单元的损失与回退原因。未选择简化的卡仍保留整卡。若必需项不支持，修正后重新规划，不能直接确认旧计划。

当前支持 Windows 11.9.3.14945、1080p 横竖屏、默认倍率。按真实变体和参数限制以下范围，仍需通过依赖组、字体和实测布局校验。

| 卡 | 可交付字段 | 已测变体 |
| --- | --- | --- |
| kinetic-focus | title | underline |
| kinetic-keyword | title | pop |
| kinetic-reveal | title | rise |
| quote-lockup | quote | right，无署名。竖线换行，斜杠原样保留，去除配对的强调与删除线标记 |

主文案仅按静态文字交付，剪映系统字体替代原字体，字重、字号、位置、色彩与动效不等效。测试写入器限制文字中心距画面边缘的最小间距，给改长文字留出空间。文本每行超过 10 个字符或超过两行时保守回退。修改后仍需检查缺字、断行和出画，必要时缩小字号或手动挪动。用户项目可生成中立包，独立写入器只验收规定的合成样本。

在 motion-playground/ 运行以下检查。生成样本时，第二套将 G2-test-V 换成全新目录，画幅换为 16:9。组装前按 G1 准备独立依赖。不要复用草稿目录。

```text
node scripts/verify-010/text.mjs
node scripts/verify-010/groups.mjs
node scripts/verify-010/panel.mjs
node scripts/verify-010/four.mjs exports/G2-test-V 9:16
node scripts/deliver.mjs plan --job exports/G2-test-V/job.json --out exports/G2-test-V/plan.json
node scripts/deliver.mjs render --plan exports/G2-test-V/plan.json --out exports/G2-test-V/package
node scripts/jianying/assemble.mjs exports/G2-test-V/package exports/G2-test-V/grid.mp4 exports/G2-test-V/draft
```

## 验收场景

用合成素材、同一套 009 样例 ID。卡片均从当前运行时选出，明确填入文案和空置的非必要示例项。下列数值只用于测试。

| 场景 | 用户操作 | 必须结果 |
| --- | --- | --- |
| A 原生 | u-title 主文案从“效率”改为“效率能衡量所有价值吗？” | 可在剪映文字面板直接编辑。预览无第二份旧字，重开保留。超宽时给人工处理方案，不能承诺宿主动态重排 |
| B 分层 | u-focus 的无字底层与标题分别开关，改字，成对右移 12 帧 | 关闭文字层后无文字像素残留；背景几何不塌陷，移动后同步。未找到合格卡时标 P1 未通过，P0 整卡回退可验收 |
| C 整卡 | u-proof 把图表测试值 70 改为 75 | 引导回源；计数、柱长、单位、结论一起更新。剪映中不能单独改一个错误的数字副本 |
| D 降级 | 用空主文案、未安装字体、带署名引语、必须保留逐字动画、未知 kind | 按各自条件拒绝、人工确认或保真回退，报损失。不输出占位、缺署名或双重音效。无法渲染的未知类型拒绝 |
| E 转场 | 相邻两段中间请求闪黑，前后均有余量；另测短片、缺资源、配乐淡出与上层跨切点 | 确认原生面板可改、渐暗再渐亮、无插黑素材或意外延时；不足条件显式报告；人声未被意外淡出 |
| F 工程 | 将输出放入新工程，保存重开，再导出 12 秒片段 | 素材无离线、画幅无旋转错误、无透明黑底，音轨不重复，首中尾小于一节目帧偏差。输出差异表，不用 JSON 字段存在代替实测 |

分别记录 9:16 和 16:9 的兼容结果。若暂时只有 Windows 环境能实测，其他端明确标未验证。
