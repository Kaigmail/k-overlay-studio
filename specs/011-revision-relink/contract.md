# 011 变更与保护协议 v1

提议命令为 node scripts/deliver.mjs diff --base r1/manifest.json --plan plan-v2.json --binding binding.json --out delta-v2。缺 binding 时生成待核对清单，禁止猜测匹配。入口只读，所有输出写新目录。CLI 进度及错误码沿用 009。

一条更换指令至少记录 projectId、cutId、baseRevision、baseManifestSha256、nextRevision、unitId、layerId、action、reason、冲突字段、旧媒体指纹、候选相对路径与指纹、节目源区间、宿主实际区间、保留项、可见参考画面、用户检查项和回退引用。每项应用状态和最终确认另存，绝不改写父包。示例见 delta-example.json，使用合成占位摘要。

| K 源相对上版 | 剪映状态 | 建议 |
| --- | --- | --- |
| 无变化 | 字幕或音乐有改动 | 沿用人工结果，不回写 |
| 同长媒体变化 | 目标确认未改 | 新文件替换，检查 alpha、首尾和位置 |
| 改数据 | 该卡移动、裁切、变速或未知 | 提供候选文件与冲突单，核实原时长和变换后在副本操作 |
| 同一文字两端都改 | 任意 | 列两版文本，由人选择，不自动合并 |
| 新增、删除、换组或换节目 | 任意 | 明确列出新增及失效项，人工重绑；retire 从不删除用户文件 |
| 依赖缺失或源失效 | 任意 | 不发 ready 包，提示补源、保留已渲染成片或接受仅复盘 |

对稳定 ID 排序，序列化有语义的字段和实际生效默认值。分开记录媒体、字体、几何、时钟、组件与软件版本摘要，避免把应用 UI 状态、导出时间和绝对磁盘路径纳入重渲依据。复用前始终复核输出摘要。重建后的新位置与来源分别记录。

## 命令与旁文件

在 motion-playground 下运行。先用 009 的 plan 生成新版计划。base 必须是已验完整交付，而新版可以只选部分卡；未被选择不等于删除。

```sh
node scripts/deliver.mjs diff --base r1/manifest.json --plan plan-v2.json --binding binding.json --host-source source.json --host host-check.json --out delta-v2
node scripts/deliver.mjs confirm --delta delta-v2/delta.json --record actual.json --out receipt-v2.json
node scripts/deliver.mjs archive-check --input inventory.json --out archive-report.json
```

- binding 是 010 的初始映射，按 010 口径用原始 manifest.json 的文件字节计算母版指纹。host-source 是 010 组装剪映时传入的原始 source.json，与 K 包里的 overlay.json 分开核验；没提供时只列初始定位线索，不能把现场判为已核对。host 是剪映副本的显式核对记录，不直接读取或写入剪映。记录需有 schema=1、projectId、cutId、baseManifestSha256、build、copy、evidence 和以实际 segment ID 索引的 segments；每项含 unitId、layerId 和 values。range 采用 {start,duration} 微秒，媒体位置用 identity、track、media（SHA-256）、sourceIn、duration、speed、scale、xy、crop、z。文字另核 text 与 style。只填实际核过的字段；缺字段不当作没变。找不到片段可明确标 missing:true；希望锁定可标 locked:true。没有初始映射或核对记录仍可输出候选，但不会给直接替换指令。若更换剪辑结构或字幕正文，先重核 cutId 并重建映射。
- delta.json 记录节目帧、宿主区间、候选摘要与回退。媒体在 candidate/，有媒体的操作采样同一相对时点，优先输出前后均可见且差异最大的参考帧到 review/，记录帧号；纯文字给原始、现场和目标文本，不烧录。needs-review 或退出 5 表示有人工核对项，不能当成已应用。任何情况下都在工程副本中操作，不得全局替换共享素材。
- actual.json 记录 operationKey、copy、status 为 confirmed 或 withdrawn；确认时填写 actual.track、segment、range，以及实测 sha256 或 text。实测的变换字段随记录保存；下一条确认可加 --prior 读旧确认并写新文件。重复生成同一返修时，diff 接受 --previous-delta 和 --prior；只有当前现场与已确认结果重新匹配才跳过。媒体确认须有 sha256、sourceIn、duration、speed、scale、xy、crop、z，文字确认须有 text、style、xy、scale、z。两类都要有 track、segment 和 range。旧确认缺字段、现场不完整、定位不唯一、锁定、片段缺失或值漂移时均保留现场并报 receipt-drift。撤回后按当前输入重新比较。别改旧确认记录或把默认值当实际核对值。
- inventory.json 仅用于归档核对，schema=1，mode 为 review 或 editable，files 每条含 file（相对清单）、role、sha256、permission（retain / external / unknown）和 references（working / previous / other-project / unknown）。代理还要提供 rate、duration、orientation、offset、audioChecked。基础角色必需；额外文件可用布尔字段 required 显式标注。可编辑归档里，引用为 working 或 previous 的依赖必需；声明 retain 的其他材料默认必需，确为可选的预览才标 required: false，不能用它豁免基础角色或在用依赖。必需项缺失、哈希不符或不可留存时，状态为 incomplete，missing 列角色，missingDependencies 列未验证文件；复盘不强制包含仅用于编辑恢复的依赖。报告只记录可用性和权限，不复制、不删除、不上传。完整可编辑目录仍须真机验证重链和重新打开。
