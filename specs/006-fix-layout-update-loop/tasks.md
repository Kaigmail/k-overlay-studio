# 006 · 布局循环修复任务

## 阶段一：基线与审核

- [x] T001 核实私仓 main 基线、保留原工作区，建立隔离 codex/006-fix-layout-update-loop 分支，创建并认领 Issue #5。
- [x] T002 阅读 motion-playground/src/components/OverlayLayout.tsx、Canvas.tsx、VerticalCardFit.tsx 及 src/App.tsx，记录反馈路径于 plan.md。
- [x] T003 使用合成文档在隔离浏览器运行旧基线复现，证据结论写入 specs/006-fix-layout-update-loop/evidence.md。
- [x] T004 将 specs/006-fix-layout-update-loop/spec.md、plan.md、tasks.md 与复现证据交 Dot 审核并记录结论。

## 阶段二：US1 连续精修稳定（审核后）

- [x] T005 [US1] 增加 motion-playground/scripts/verify-006.mjs 等价失败回归，证明旧基线失败。
- [x] T006 [US1] 根据证据最小修复 motion-playground/src/components/Canvas.tsx 及必要布局测量路径，验证收敛且真实布局变化继续生效。
- [x] T007 [US1] 在 motion-playground/scripts/verify-006.mjs 完成两种画幅各 60 次拖动、缩放、切卡和时间轴操作，核对框跟随、组元数据和真实内容变化，保存本地截图。

## 阶段三：US2 保存恢复

- [x] T008 [US2] 在 motion-playground/scripts/verify-006.mjs 检查精修 JSON 保存后重导入，位置尺寸一致且既有存档不受影响。

## 阶段四：交付

- [x] T009 运行 motion-playground/package.json 中 build、check:cards 及相关 verify:003 既有测试；执行 Windows smoke，结果及未跑项写 specs/006-fix-layout-update-loop/evidence.md。
- [x] T010 复核仅包含本次修复，中文提交，向私有仓库创建草稿 PR（Closes #5），记录 head SHA，将看板改待验收；不合并、不发布。

依赖：T001–T004 → T005–T007 → T008 → T009–T010。单人顺序执行，无并行 agent。MVP 为 US1，但本次交付须 US1+US2 全部完成。



Dot 于 2026-12-07 在本 G5 会话审核通过，授权实施 T005–T010。

交付：私有草稿 PR #6 已创建，看板已改待验收。准确最新 head SHA 以 PR 为准；仅 Dot 验收后合并。
