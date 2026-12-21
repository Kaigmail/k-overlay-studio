# 011 · 实施与验收清单

本次按人工核对收尾，功能已合入主分支。依据 [计划](plan.md)、[协议](contract.md) 和 [验收](quickstart.md)。脚本路径相对 motion-playground/，文档相对本目录。下列为原计划，按验收结果跟踪。脚本已合并，实际入口和限制如下。

- T001–T007 的夹具、差异、重放集中在 scripts/verify-011/revision.mjs、native-cli.mjs、preview.mjs 和 cli.mjs。T007 的自动跳过限有完整可核现场的协议测试。剪映 12 重开后按人工核对单决定是否停止。
- T008 用损坏的交付媒体、缺源、未知 schema、链接、碰撞、实际取消及渲染启动失败验证隔离。另有模拟编码异常。没有独立的 011 缓存可供清理，不把故障注入当作对所有编码器的测试。
- T009–T010 由 revision.mjs 复读隔离目录内的合成投影并检查归档。T011 的 007 仅覆盖 CI 短回归，普通导出用合成短包验证。具体真机范围见 quickstart.md。
- T012–T013 以副本重开和人工复核为准，不主张片段 ID 连续或宿主自动确认。T014 缺源复盘和异路径重链已有记录，独立盲测先定稿后核对；归档清单新增缺恢复依赖与可选预览回归。

## 准备与基础（云端）

- [x] T001 在 scripts/verify-011/fixtures.mjs 读取 [三卡用例](revision-case.json) 与 [替换单](delta-example.json)，将层元组按 layerId、track、segment 展开。先写四例断言，真实短包另由 scripts/verify-010/fixtures.mjs 生成，禁止把占位摘要送入正式校验。
- [x] T002 在 scripts/delivery/revision/input.mjs 复用 scripts/delivery/package.mjs 验证 ready、scope、版本、源与父摘要。测试错项目、错母版、重剪、未知 schema 和越界路径均不产生可套用建议。

## C1 · US1 定位与保护（云端，FR01–04）

- [x] T003 [P] [US1] 在 scripts/delivery/revision/binding.mjs 对照 scripts/jianying/binding.mjs 解析初始绑定和显式现场记录。覆盖缺记录、未核字段、重复 ID、剪切换 ID、目标已删、轨道换序，要求零猜测匹配，输出定位依据和未知项。
- [x] T004 [P] [US1] 在 scripts/delivery/revision/impact.mjs 复用 scripts/delivery/planner.mjs 计算规范摘要与新旧依赖闭包。用同名换图、全局字体、组拆并、布局连带、常驻条、局部选择、SRT 换行与改字验证精确受影响集合和 oldIds/newIds。
- [x] T005 [US1] 在 scripts/delivery/revision/diff.mjs 合并两路差异，scripts/verify-011/diff.mjs 断言六类动作、绝对区间和稳定排序。主例只重做 k3+k4，三种变体分别报移动变速、两版文字、未知绑定，保留人工值。纯移动独立卡可 retime，依赖全局时钟则重渲。键序变化零重渲。

## C2 · US2 增量包与恢复（云端，FR05）

- [x] T006 [US2] 在 scripts/deliver.mjs 接 diff，在 scripts/delivery/revision/package.mjs 输出替换单、冲突、前后预览和撤回引用。scripts/verify-011/package.mjs 验主例恰好一段新 MOV，透明、帧数、首尾与全量参考一致，纯文字零 MOV，缺 binding 仍有人工候选。
- [x] T007 [US2] 在 scripts/delivery/revision/receipt.mjs 实现独立确认记录与操作键。scripts/verify-011/replay.mjs 验部分确认、重复打开、重复确认、现场漂移、撤回再核对，未确认不推进绑定，已完成重跑零新增层、零偏移、零重渲。
- [x] T008 [US2] 在 scripts/verify-011/package.mjs 注入坏缓存、缺源、取消、编码失败、同名输出、链接逃逸和大小写碰撞。核对退出码，旧包、手改副本与媒体树摘要不变，零错误 ready，换新目录重试结果一致。

## C3 · US3 归档与接手（云端，FR06–08）

- [x] T009 [US3] 在 scripts/delivery/revision/archive.mjs 和 scripts/verify-011/archive.mjs 验两种清单、代理参数、授权外链、跨项目引用和未知状态。缺成片复盘不完整，缺原片不能标可编辑恢复，报告无删除、迁移或上传副作用。
- [x] T010 [US3] 在 scripts/verify-011/handoff.mjs 仅用新目录内合成文件复算母版、保护项、唯一目标、回退和未知项，与样例逐项相等。检查无绝对私有路径、凭据、真实素材、缓存和未授权字体。

## 集成与 G5 真机（所有故事）

- [x] T011 在 ../../.github/workflows/pr-check.yml 接入 011 轻量测试。Node 22 下运行 npm ci、npm run build、npm run check:cards、node scripts/verify-stage-contract.mjs、009/010 相关短回归及 C1–C3，全部退出 0。按 007 验旧稿往返、手调保留和普通导出。长片与 Windows 专项另记。
- [x] T012 G5 H1 按 quickstart.md 第 1 项用双画幅 12 秒合成副本实际打开。改长 A 原生字，B 装饰与文字同移 12 帧，调合成测试声轨增益，记录字幕、轨道、变换与 C 入出点。保存、关闭工程、重开，确认字仍可编辑、两层同移且增益保留，再另存返修副本并核实绑定。
- [x] T013 G5 H2 按 quickstart.md 第 1–3 项只改 C 的 70 为 75，实际按单在副本替换，保存、关闭、重开。首中尾核对 C 等长、透明、误差小于一节目帧，A/B 和声音保持 H1 值，其他素材、字幕、轨序与层数不变。重看替换单无二次操作。另对 C 移动变速、同字双改和缺绑定试验，必须明示冲突且不覆盖，再从手改备份重开核实 70 和 H1 全部保留。
- [x] T014 G5 H3 按 quickstart.md 第 4–5 项在空目录模拟缺原片，实播复盘成片并定位旧卡，确认可编辑恢复被阻止。补齐合成源后异路径重链、保存关闭重开，无离线素材且声画一致。另一人无聊天记录独立指出五项接手信息，记录打开次数、耗时、重渲数及复用依据。
- [x] T015 在 quickstart.md 分列云端、Windows/WebView2、剪映实开、重开与恢复结果。按 ../../.github/pull_request_template.md 记录候选提交、版本、命令、摘要、偏帧和失败项，截图与现场日志仅本机保留。授权、额度、版本或工具阻塞时标待验及续测步骤。

依赖为 T001 → T002 → T003 与 T004 并行 → T005 → C2 → C3 → T011 → H1 → H2 → H3 → T015。C2 可交首轮试验包，完整验收须过全部关卡。
