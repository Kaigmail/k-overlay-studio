# 004 迁移调研与取舍

> 这是评审前的设计快照，仅供追溯；不是现行工作流。

来源为本机 P 盘原包 Overlay Studio Pro v1.2.0 与 K 的 004 分支。下列路径从各项目的 motion-playground 目录起算。结论来自静态源码，试点实测安排在实施波次 1。

| 议题 | 源码依据、选择及原因 |
| --- | --- |
| 人物构图试点 | Pro 的 `src/effects/hud/pro/ProBars.tsx` 为 pro-bars 推荐 half 档。Pro 的 `src/stage.ts` 计算 effectiveTier、vtierCamGeom 与 vtierWindows。只复制卡组件会丢失作者镜头效果，整套覆盖 stage 又会改变 K 的横屏和竖屏默认布局。选择将作者的时间函数接在 K 的画幅入口后，按已开启的卡实例计算。 |
| 避免底轨双影 | Pro 的 `src/ExportView.tsx` 使用底板和 FxVideo 绘入 doc.cam，显式运镜卡优先。K 的 `scripts/export-frames.mjs` 现按 camSrc 或 focus-card 识别口播。扩展媒体使用区间收集，覆盖人物入场、保持和退出。覆盖原片的时段用不透明底板，其他时段继续透明叠加。只导出人物小窗将露出底轨原人物。 |
| 注册与样式依赖 | Pro 的 `src/effects/registry.ts`、libraryIndex.ts、stylePacks.ts 和 styleRecipe.ts 同时使用单卡 stylePack 与注册组的 set。专业、财经、手账和节目组按套注册。用最终展开的 ID 集合建立名录，按组件导入关系带入 CSS、素材、控件及使用到的运行依赖，审查新版 EffectDef 的 selfExit、媒体区间与交互参数。保留 K 的旧默认值，识别同名项中的可选升级。 |
| 数据图表 | Pro 的 `src/effects/hud/narrative/CandleTicker.tsx` 提供两套红绿涨跌。迁入时提供符合 K 色义的显示，方向、标签与实际数据共同表达涨跌。保留示例数据供浏览；生成正片时从字幕或实际来源填值。 |
| 编排与验证工具 | K 的 `src/overlay/handoff.ts` 校验画幅与字幕身份。Pro 的精编脚本 check-cues.py 会调用 `scripts/cues.ts` 和 card-landing.ts。移植落点计算及卡型使用的 cue、itemCues、cueLand 等参数，核对 Windows 本地命令解析。word-times.py 的 FFmpeg 和 Whisper 路径、估算词时间与精确对齐需区别处理。工具或素材缺失时记录句级精度。 |
| 四入口同步 | K 的 `scripts/sync-agent-skills.mjs` 以 .claude 为来源，跳过个人文件。继续按此方向同步新版公共模板和脚本，另核对四入口公共默认规则一致。技能稿统一引用实际注册名录。 |
| 导出作业 | 上游有 blank-frame-cache、collect-video-uses、video-frame-cache、parallel-frames 和 png-stream 等独立模块。选择在 K 导出入口按功能迁入，保留 resolveExport 的画幅、帧率、stageOnly 暂存及现有交付路径。短稿合成用于检查这些适配；方案选择不依赖性能跑分。 |
