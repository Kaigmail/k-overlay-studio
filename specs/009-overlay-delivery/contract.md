# 交付协议 v1

本协议是现行交付接口，由工作台与 `scripts/deliver.mjs` 共用同一份语义。目录与输入都由调用者选择。

~~~text
node scripts/deliver.mjs plan --job job.json --out plan.json
node scripts/deliver.mjs render --plan plan.json --out delivery-v001
node scripts/deliver.mjs verify --package delivery-v001
~~~

- job 含 schema=1、projectId、cutId、source、srt、aspect、programRate、节目帧数 programFrames、preset、selection 及可选 modeByCard。selection.type 为 all、ids、group 或 range；ids 为非空唯一列表，range 为节目帧 [in,out)。只接受一个选择源。source 为已保存 K 工程，独立候选稿先过交稿校验。相对路径以 job 所在目录为根，另设显式批准的只读媒体根映射。无绑定工程 srt=null 且带理由。
- plan 记录输入摘要、请求、解析后的依赖和可编辑能力、引擎版本、工具和字体指纹、渲染单元、拒绝原因。render 必须复核输入与计划，变化要求重新规划。stdout 输出逐行 JSON，事件 type 取 progress、warning、result 或 error，日志到 stderr。result 含 status、manifest 相对路径与统计。退出码 0 成功，2 输入或摘要，3 依赖或不支持，4 渲染或验证，5 冲突或目标已存在，130 取消。含警告可交付时必须提供人工核对项。
- 写入任务私有暂存目录，校验实际媒体、摘要与清单后同卷原子发布；不复用非空输出。崩溃后保留可诊断的 incomplete 状态，重试不得更改旧包。拒绝 .. 越界、绝对写路径、链接逃逸、保留名、大小写碰撞和未知跨版本 schema。媒体名由安全 ID 产生，元数据保留原名。日志不得带用户私有绝对路径。

## 跨卡渲染依赖

在源工程的卡片上可选填 `renderDependencies`，与 `seg` 同级。旧工程无需添加字段。规划器自动读取当前画幅的有效分组（含精修重组与脱组）、绘制层序、时间交集与相机约束。只有需要共同交付的跨卡关系才需声明。例子中图标与另一组的卡 a 不能拆分。

~~~json
{"id":"icon","kind":"kinetic-keyword","start":100,"end":102,"params":{"title":"◆"},"renderDependencies":[{"type":"layout","cardId":"a"}]}
~~~

每项只允许 `type` 和目标卡的持久 `cardId`。类型为 `mask`（共享遮罩）、`sample`（采样）、`layout`（链式版式）、`continuation`（图形延续）或 `transform`（共同变换）。声明可以增加共同交付约束，不能解除保守合并。规划器无法从文案或画面相似性推断工程中未表达的创作意图。

未声明或空数组都要经过 FR04 的拆分判定。先保留完整布局和时钟，再检查注册卡型、实际参数、有效组、层序及口播依赖。新交付默认使用 `local-paint-v3`。清单写入 `dependencyPolicy`；核验时按该字段复算，缺省视为早期 `legacy-v1`。`local-paint-v2` 只用于核验 v0.3.1 期间产出的旧包，不再写入新清单。

- 各策略都允许单独输出的局部绘制卡：`kinetic-focus`、`kinetic-keyword`、`stat-proof`、`chapter-bar`、`caption-track`。它们在现有实现中使用自身参数和时间绘制，经过分组和层序检查后允许单独输出。修改其绘制方式时需重新核对这一条件。
- `legacy-v1`：`formula-pill` 仍按未证明可拆处理。这是 009 初版策略，只用于核验无 `dependencyPolicy` 的旧包。
- `local-paint-v2`（[#30](https://github.com/Kaigmail/k-overlay-studio/issues/30) / [PR #33](https://github.com/Kaigmail/k-overlay-studio/pull/33)）：在上列五卡之外，允许 `formula-pill` 单独输出。
- `local-paint-v3`（[PR #37](https://github.com/Kaigmail/k-overlay-studio/pull/37)）：在 v2 基础上再允许 `bar-race`、`blur-text`、`info-board`、`term-card`、`punch-pill`、`pin-board`、`type-shift`。这些卡若与其他卡时间重叠，按 `localOverlap` 合并；若绑定口播且 `followCardComposition` 为真，拒绝独立交付并提示改用整片导出。
- 文字交付且无口播底片时，单独出现、无时间重叠的 `kinetic-reveal`、`quote-lockup`、`compare-split` 也可独立输出。此条不扩大默认整卡保真路径。
- `glass-pane` 模糊为零时只绘制自身。其余情况按 `backdrop` 合并与它同帧出现的所有下层卡及其依赖。绑定口播底片时若无法复现模糊，拒绝并提示关闭模糊或使用整片导出。
- 其他未证明可拆的卡型以 `uncertain` 扩大到全节目动效。此时即使只选一张卡，也可能得到与节目同长的整组，确认前须核对连带范围。若无法排除底片依赖，拒绝交付并给出卡 ID 和恢复建议。此判定只用于独立交付，不改变默认整片导出。

选择任一端会展开到整个连通分量，包括反向引用、链和环。按单元最低层排序后，若同一时刻上层成员会被另一单元错误覆盖，合并并重复检查。对已证明可独立绘制的卡，仅时间重叠不合并；`local-paint-v3` 新增卡若与其他卡时间重叠，按 `localOverlap` 合并。类型不明、结构错误、目标缺失或自引时拒绝规划，显式依赖口播画面的成员不能作为透明片段交付。修复后重新规划。

单元内的 `dependencies` 逐条记录 `from`、`to` 卡 ID 和类型，自动合并另用 `group` 和 `order`。必须一起绘制的卡已经在同一个单元内，`dependsOn` 仅放其他交付单元的 ID，009 完全合并后为空。验包从源快照复算选择、成员、层序、依赖与时间。未声明跨卡关系的早期 v1 包可省略 `dependencies`，仍须通过成员和时序检查。

## 清单

目录含 manifest.json、media/、source/、report.json。manifest 按 [example.json](example.json) 字段实现。示例内摘要为占位测试值，无真实媒体。正式包禁止占位摘要。输入和成品分别计算 SHA-256，字节摘要与用于局部失效的语义摘要分开。

| 字段 | 含义与不变量 |
| --- | --- |
| schema、projectId、cutId、revision、parent、status | 固定版本 1。父版本可空。ready、partial、failed 中只有 ready 可正式使用。部分选择可 ready，但 scope 明示不含全片。 |
| dependencyPolicy | 新包写 `local-paint-v3`。核验接受 `local-paint-v2`、`local-paint-v3`；字段缺省按 `legacy-v1` 复算。未知策略拒绝。 |
| source、srt、engine | 文件相对路径、原始字节摘要、K 版本或提交、字体/素材/渲染环境指纹。可再编辑时存可重建快照及依赖定位，未获准分发的外链只列逻辑 ID 和摘要，标注不可离线重建。 |
| canvas、programRate、programFrames、renderRate | 画布宽高，帧率用正整数分子与分母，总帧数为正整数。帧号从 0 开始，所有区间左闭右开。 |
| units[].id、cardIds、z、mode、reason | 唯一单元、源卡集合、稳定绘制层级、flattened / native / hybrid、合并或降级说明。009 只需 flattened。独立绘制时段重叠需层序可决。 |
| program、render、layers | program 为节目帧目标范围，render 为全局渲染帧范围。每层含唯一 id、类型、顺序及内容或文件。media 层须有 file、sha256、帧数、alpha 模式、媒体入点 sourceIn。首版不加手柄，sourceIn=0。原生层无媒体引用。 |
| fingerprints、dependsOn | layout、paint、timing、assets 分项摘要及依赖单元 ID。依赖必须可解析，循环先归并。完整输入变更触发重检，局部缓存依据分项摘要与闭包决定。 |

## 时钟和误差

保留 OverlayDoc 的原始 start/end 秒数，以可见帧规则处理边界。节目与渲染分别从同一绝对秒数取第一个不早于边界的帧，调用现有 frameAtOrAfter / visibleFrameRange，并裁到有效节目范围。禁止先量化节目帧再换算渲染帧。渲染局部第 i 帧用 (render.in+i)/renderRate 秒驱动，媒体长度等于 render.out−render.in。剪映目标按节目帧边界独立换算微秒后相减，不累计舍入。不同帧率用真实播放时长对齐，尾部不足一帧可透明补齐或裁掉，记录误差，不能拉伸动画或漏掉最后可见帧。空区间报错。

例如 24000/1001 节目与 24 fps 渲染，100.000 到 102.000 秒对应节目 [2398,2446)、渲染 [2400,2448)。不得逐段简单复制帧号。按 0.2.4 预设，30000/1001 仅适用横屏 1080p；不支持的组合明确拒绝。旧自定义任务走旧逻辑。
