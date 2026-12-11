# K 版兼容约定

将来源方法用于当前 K-Overlay-Studio 时先读本文件。本期明确指令优先；实际接口、可信内容及安全区不是可被作者预设覆盖的审美选项。

## 固定约束

- 默认 9:16，显式写 `aspect:"9:16"`；用户选横屏才用 16:9。竖屏可见区 x=59–1017、y=268–1483，从 y=769 起右界收至 x=887。
- 普通卡上带 x=79–997、y=352–690；下带 x=79–867、y=1010–1350；章节条 y=284–338；字幕 y=1370–1460；脸带 y=712–962。位置由共享几何和自动缩放处理，不能搬用来源的横屏双列坐标。长文案仍需检查可读性和裁切；不能把自动安全带当成全卡视觉验收。
- 蓝=数据/中性，红=否定/风险，橙=转变，绿=达成/正向。涨跌用文字、数值和箭头，不用红绿编码。整期主色、同段配色沿用个人偏好；不要把作者的 pink 或章节 hue 轮换设为默认。
- 数字、排名、比例与引语来自对应口播或可核查来源，禁止补造数据。默认字体 `Noto Sans SC`，保留思源优先字体栈。
- 默认不生成字幕卡，字幕在剪映添加。本期启用且本机《我的偏好.md》存在时，章节条、密度、单卡尺寸和 dimAt 可按其中已确认的规则；否则采用中性默认和本期明确要求。关闭本期个人偏好时不读《我的偏好.md》或《经验规则.md》，只按中性默认和本期明确要求；K 的安全区、财经色义和交稿协议仍有效。编排模板只借结构，不指定密度、风格、比例或几何。

## 运行时与人物构图

| 项目 | 当前 K 支持方式 |
|---|---|
| 作者构图 | 单卡 `params.followCardComposition:true`，仅 9:16 且注册表 vTier 为 half/full 时生效；默认不写，用户主动选择后才开启 |
| vTier | 建议档位，单写不移动人物；支持卡可用 half/full，其他卡不臆造 |
| 构图口播 | 必须提供可读取的本期 cam；没有口播时列缺项，不声称已验证人物移动或剪映底片联动 |
| 独立运镜卡 | 核对真实 controls、素材与当前实现。不要把“支持作者构图”和“有独立人物运镜卡”混作同一开关 |
| 呼吸感 | 新稿可显式写顶层 `breath:true`，细读图表可用 `params.breath:false`；已有手调稿保持原值，用户不喜欢则关闭 |
| 顶层 emph / 卡片 inSlot | 不纳入 008 的 AI 交稿；不得从来源照搬或依赖未注册参数。普通旧稿保留原有读取路径，不据此承诺可新建槽位编排 |
| layout-shot 的 params.chainNext | K 已注册的单卡布尔开关，默认关闭；可衔接首尾相差不超过 0.15 秒的下一张 layout-shot。仅明确要求且核实素材和布局后启用，不用于其他卡型或顶层 |
| rel / relWhy | 记录在节拍表或检查稿；最终卡片顶层不会保存，不能宣称导入后仍可复盘这些注解 |
| cue / itemCues / cueLand / atCues | 仅作检查稿注解供 cues.ts 与 check-cues.py 使用；规范化前完成检查，最终不依赖它们往返 |
| 真实参数 | 以 K 卡表、controls/defaults 和必要源码为准；来源例句里的精修版、数量、动作与参数要再次核对，不能照搬成能力承诺 |

新稿开启 breath 是编排选择，不改变运行时缺省。人物作者构图仍默认关闭，不为“变化更多”擅自开启。

## 单文件交稿

准备页复制指令列出的字幕路径、原始字节 SHA-256、aspect、输出路径是当前协议。通常输出 `Projects/overlay-studio/agent/overlay.json`；不能硬编码来源的 exports/当前编排.json，也不覆盖 edited 终稿。

顶层可保存字段：`version`、`aspect`、`theme`、`glow`、`breath`、`cam`、`font`、`inkColor`、`cards`、`refinement`、`handoff`。卡片可保存字段：`id`、`kind`、`start`、`end`、`seg`、`lintOff`、`params`。已有 refinement 和用户手调内容要保持；未授权不修改其他卡和文件。

`handoff` 必须包含 `srt`（准备页提供的相对标识，手工选入时可能是文件名）、`srtSha256`（读取原文件原始字节计算）、`missing`（字符串数组，无缺项为 []）。同一份字幕不能读成文本后重编码来算摘要。

完成后提示用户回准备页“读取编排结果”。当前不假设存在来源的“同步给 AI”“取回”“完成本期”、INI.json 或自动 review-logs；007 规划不代表已实现。需要局部改稿先取得当前已导出的手调 JSON；不得用上一轮旧稿覆盖。

## 检查命令

以下从仓库根目录执行，Windows 使用 `python`，Node ≥22.12。参数中的路径均使用本期真实值。依赖已装时直接用本地 tsx，不使用依赖 shell 的 npx；不自动安装 Whisper 模型。

```powershell
python .claude/skills/overlay-fx-generator/scripts/recommend-template.py "字幕.srt"
python .claude/skills/overlay-fx-generator/scripts/word-times.py "口播.mp4" --srt "字幕.srt" --out "词时间.json"
```

在 motion-playground 目录运行，snap 的输出仍是检查稿：

```powershell
node node_modules/tsx/dist/cli.mjs --tsconfig tsconfig.app.json scripts/cues.ts snap "检查稿.json" "词时间.json" --out "对时检查稿.json"
```

回仓库根目录运行，语义检查的 --no-media 只在用户明确没有素材，或本期明确仅用字幕/图形时使用；素材尚未到位不等于没有素材。没有独立节拍表时省略该路径；不得把未运行的检查报为通过。

```powershell
python .claude/skills/overlay-fx-generator/scripts/check-cues.py "字幕.srt" "对时检查稿.json" --words "词时间.json"
python .claude/skills/overlay-fx-generator/scripts/check-semantics.py "对时检查稿.json" "节拍表.md" --no-media
```

只有 SRT 时省略 --words，并如实报告句级精度；不要求创建无法核准的词时间。语义工具是部分规则检查，不能替代来源核实、全库能力核对或有声回放；新卡的关系表达也需实际核对，不靠静态名单宣称全部通过。

在 motion-playground 目录，将检查稿规范化为最终交稿，并独立核对字幕路径与摘要：

```powershell
npm run check:handoff -- "对时检查稿.json" --srt "字幕绝对路径.srt" --srt-relative "指令中的字幕相对标识.srt" --aspect "9:16" --draft --out "准备页指定的overlay.json"
npm run check:handoff -- "准备页指定的overlay.json" --srt "字幕绝对路径.srt" --srt-relative "指令中的字幕相对标识.srt" --aspect "9:16"
npm run lint:overlay -- "准备页指定的overlay.json"
```

检查稿只能多出已知关系和 cue 注解；其他未知字段仍报错。规范化只去除这些注解，不接受 emph 等来源独有能力，也不靠丢弃未知参数修复交稿。输出文件不能与检查稿相同，以保留校验依据。只允许一份落盘文件时使用工作区临时检查稿，最终仅向本期目录写那一份交稿。

## 复盘与同步

历史不存在时报告无基线，不借用来源作者日志。只有用户发起复盘才更新已确认偏好。公共技能四入口同步。「同步偏好到其他 Agent」默认开启，由本机全局设置控制；关闭时本机同步和本机偏好检查跳过《我的偏好.md》，不删除现有副本。公共校验始终不读取或比较个人文件。经验规则始终不自动覆盖。此设置与「本期应用我的偏好」独立，不提交到 Git。修改卡表后执行 `npm run sync:cards`，交付前执行 build 与 check:cards。只调整本机偏好时启用同步后运行 `npm run sync:agent-skills`，可用 `npm run check:local-preferences` 自检。
