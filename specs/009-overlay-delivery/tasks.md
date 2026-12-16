# 009 开发任务 · 按卡或关联组交付

**已完成首轮合成试剪，待审核。** 依据 [计划](plan.md)、[协议](contract.md) 和 [验收表](quickstart.md)。源码路径相对 `motion-playground/`，新模块路径为建议落点。各阶段依次执行，同阶段标记 [P] 的任务可在共同前置完成后并行。保留现有宿主和编辑台。

| 原任务 | 细化编号 | 可独立核验的产出 |
| --- | --- | --- |
| T1 基准 | T001–T002 | 可复现的横竖屏整片参考 |
| T2 计划器 | T003–T007 | 同一快照的稳定计划与拒绝原因 |
| T3 绘制与采样 | T008–T010、T019 | 串行独立片段及后续并行一致性 |
| T4 交付与 CLI | T011–T014 | 可复核的版本包、命令及失败样例 |
| T5 工作台与便携包 | T015–T017 | 两入口一致、可独立运行的 Windows 包 |
| T6 分阶段验收 | T018、T020–T023 | 首次试剪、完整回归与交接证据 |

独立交付暂时固定串行。36 帧章节条在双页并行时，第 16、17 帧各有一个像素蓝通道差 1，解码后的 MOV 摘要也不同。`scripts/verify-009/parallel.mjs` 检查两次请求并行都明确回退，且全部 PNG 与串行基准严格相同。T019 的真正并行与冷热缓存一致性仍待验证。

## 基准

- [x] T001 按仓库根 `AGENTS.md` 核对最新 main、规格可用性、Issue 与开发分支，记录兼容范围、实际提交和版本。用 Node 22 执行 `npm ci`、`npm run build`、`npm run check:cards`，确认现有 501 卡和四个公共入口。对照 `src/App.tsx`、`src/overlay/refinement.ts`、`scripts/export-frames.mjs` 追踪手调保存至整片导出。
- [x] T002 在 `scripts/verify-009/fixtures.mjs` 生成稳定 ID 的横竖屏测试副本。120 秒节目含常驻条、1–4 秒手调标题、4–7 秒重点卡、100–102 秒两张有真实联动关系的卡及重叠独立图标。记录联动依据、原稿摘要、手调坐标、整片稳定帧与首尾帧、声音摘要。另取短样本供 CI 使用。

## US1 · 选择一张卡，预知哪些成员会一起交付

- [ ] T003 [US1] 在 `src/overlay/delivery/input.ts` 定义 job、计划、单元和诊断，复用 `src/overlay/types.ts`、`handoff.ts`、`refinement.ts`。校验快照、重复 ID、schema、画幅、字幕绑定、字体及素材。测试失效绑定不能改用无字幕绕过，未保存修改可另存快照。
- [x] T004 [P] [US1] 在 `src/overlay/delivery/timing.ts` 复用 `src/overlay/export-preset.ts`。分别从原秒数计算节目与渲染区间，检查非整帧短卡、片尾裁剪、零帧、倒序和旧预设。100–102 秒应分别得到 [2398, 2446) 和 [2400, 2448)。
- [ ] T005 [P] [US1] 在 `src/overlay/delivery/dependencies.ts` 依据 `src/effects/registry.ts`、`src/stage.ts` 和实际分组建立依赖。覆盖共享遮罩、链式布局、手动脱组、循环、跨层合并与相机动作。无法证明可拆时扩大范围并说明，仍不能保真时拒交。
- [ ] T006 [US1] 汇合 T004、T005，在 `src/overlay/delivery/plan.ts` 实现全部、ID、组、范围四选一。输出原选区、完整展开区间、稳定单元和层 ID、替代关系、层序、依赖、合并原因、可编辑范围、预计文件数及各项指纹。
- [x] T007 [US1] 在 `scripts/verify-009/plan.mjs` 验证重复规划稳定，改字、移动时间和重排不改变成员身份。只选联动卡之一应得到一个双卡单元，再选手调标题应得到两个单元。常驻条与独立图标不混入，源文件摘要不变。

## US2 · 得到与整片一致的透明片段

- [x] T008 [US2] 在 `src/ExportView.tsx` 和 `src/components/OverlayLayout.tsx` 增加仅交付模式使用的绘制筛选。保留全片测量、碰撞避让、组变换、手调坐标、缩放与绘制顺序。对照 T002 确认未选成员仍能影响布局但不可见。
- [ ] T009 [US2] 在 `scripts/export-frames.mjs` 串行按全局帧采样，等待字体、图片、视频定位和布局稳定，避免壁钟及网络字体。默认生成无底片、无字幕水印、无混入音效的透明 ProRes 4444 MOV。显式 WebM 和独立音效旁轨分别检验，旁轨标来源与偏移。
- [ ] T010 [US2] 在 `scripts/verify-009/composite.mjs` 对照单元画面并将全选结果按 z 和节目时间重合成。黑底、白底及测试代理均查入场、中段、退场、重叠和最后可见帧。无损逐像素比较，编码结果同机同参数记录差异和人工结论。联动组 48 帧，不得漏帧、重复音效或出现黑边。

## US3 · 无界面交付和复核同一版本

- [x] T011 [US3] 在 `scripts/delivery/package.mjs` 创建同卷私有暂存区，写入源快照、媒体、清单和报告。核对相对路径、获准媒体根、链接逃逸、保留名及大小写碰撞。记录真实 SHA-256、离线重建限制与部分选择范围。
- [ ] T012 [US3] 在 `scripts/delivery/verify.mjs` 复用 `scripts/media-binaries.mjs`，逐层对照实际流、帧数、时长、alpha、摘要、依赖和源入点。解码检出全透明误片。核验通过才原子发布 ready 包，失败、取消或崩溃不损坏旧包。
- [ ] T013 [US3] 在 `scripts/deliver.mjs` 串接共享的 plan、render、verify，渲染前复核输入和计划。支持无人值守、中文空格路径、进度、取消、逐行 JSON、独立错误日志及脱敏诊断。按协议区分退出码 0、2、3、4、5、130。
- [x] T014 [US3] 在 `scripts/verify-009/cli.mjs` 跑三命令端到端测试。修改 SRT、替换字体、移除图片、篡改媒体、制造路径冲突、渲染异常和强制中断。核对失败阶段、相关单元、错误码、旧包摘要及 incomplete 状态，修复后新目录重试。将可复测命令和恢复步骤补入`使用指南.md`。

## US4 · 工作台确认计划并在剪映完成首次试剪

- [x] T015 [US4] 在 `vite.config.ts` 接入 T013 共用执行逻辑，在 `src/App.tsx` 和 `src/components/DeliveryPanel.tsx` 增加“交给剪映”。默认只显示计划，支持定位源卡、确认展开范围、查看缺项、进度及取消。保留原导出默认值、编排结果读取及撤销栈。
- [ ] T016 [US4] 在 `scripts/verify-009/parity.mjs` 用同一快照跑 GUI、CLI 四种选择，对比单元、范围、层序、拒绝原因和实际媒体参数。核验取消、失败和重试均不修改源稿及手调状态。
- [x] T017 [US4] 沿 `desktop/build.ps1`、`desktop/server.mjs` 及 `scripts/verify-portable-desktop.mjs`核对脚本、运行时、浏览器及媒体工具。脱离源码目录，在中文空格路径启动 WebView2，实际输出 T007 的两个 MOV 并独立 verify。
- [x] T018 [US4] 按 [A5](quickstart.md) 在 Windows 剪映专业版新建隔离测试工程，导入测试底片和 T017 两段，按清单对齐。检查透明、手调构图、首尾及联动，移动和缩放标题后保存、关闭工程并重开。调整须保留，联动组位置、时长、画面不变，无丢失媒体。留存版本、调整前后与重开截图及时间码。未实测保持待验。

## 完整验收 · 首次试剪通过后

- [ ] T019 在 `scripts/export-frames.mjs` 和 `scripts/verify-009/composite.mjs` 比较串行、并行、冷缓存及热缓存。替换同名媒体、取消和渲染器报错后不得串帧或复用错误结果。优化不得改变 T010 的基准。
- [x] T020 [P] 在 `scripts/verify-009/timing.mjs` 执行 A3，覆盖 24000/1001 节目配 24 fps、30 fps 和横屏 1080p 的 30000/1001 旧预设。对照 [002](../002-desktop-export/quickstart.md) 横竖屏 × 720p/1080p × 24/30 八档验证。记录首中尾偏差均小于一节目帧，无累积漂移，拒绝非法组合。
- [ ] T021 [P] 对照 `scripts/verify-007/` 和 [008 验收](../008-overlay-skill-adaptation/spec.md) 跑 A6。重开旧 16:9 稿，验证 AI 再编排与失效来源、换卡撤销、手调保留、普通整片导出。旧存储键、目录及单文件交稿约定不变，不新增必填字段或常驻服务。
- [ ] T022 按仓库根 `.github/workflows/pr-check.yml` 跑构建、卡表、画幅契约和既有回归，接入 009 短测试。长片另跑。按 [002 真机验收](../002-desktop-export/quickstart.md) 完成 Windows 八档实收，并对最终候选版本复核 T018，缺证据的项单列待验。
- [ ] T023 按仓库根 `.github/pull_request_template.md` 汇总 A1–A6、Issue、提交、版本、命令、耗时、字节数、最大偏帧、重建限制、失败样例及未测项。分别报告自动检查、Windows 和剪映结论，不提交私有路径、真实素材或本机记录。009 审核完成后另行决定后续阶段。
