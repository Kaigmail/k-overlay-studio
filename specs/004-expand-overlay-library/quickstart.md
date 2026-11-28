# 004 核心验收指南

以下是实施完成后由 Agent 执行的验收。工作目录为仓库内 motion-playground。准备 Node ≥22.12、锁定依赖、Puppeteer Chrome、ffmpeg 和 ffprobe。选择同一份短 SRT、与它匹配且可识别人物位置的口播片段、可追溯的数据与一份旧编排。使用独立临时工作目录和导出目标，复用 verify-002/editor.mjs 与 verify-003 的无头取帧方式。

## SC-001 · 卡库与风格

实施期间更改注册和默认文案后执行：

```powershell
npm run sync:cards
npm run build
npm run check:cards
```

扩展现有自检，使其比较由指定来源包取得的稳定 ID 集合、实际注册结果及四入口技能卡表。通过标准为唯一 ID 501 个、原 20 个全部可用、无缺项或重复。在编辑台用无头脚本查「瀑布图」、筛财经风，再清空条件确认恢复全量。

## SC-002 · 交稿往返

用上述 SRT 各执行一次快排和精编，按同一指定风格挑新增卡。通过工作台的「复制给 Agent」「读取编排结果」「应用到时间轴」验证字幕身份、画幅、kind、素材缺项和精编检查说明。通过现有导入入口打开旧稿并做一次编辑。可复用 public/demo/demo-overlay.json 作横屏旧稿。证据记录两份交稿文件和实际应用结果。

## SC-003 · 构图与透明 MOV

在短稿中放入 pro-bars、财经图表和字幕，令口播画面在开关切换期间清晰可辨。Agent 在无头编辑台同帧切换 Off/On，保存回读，核对卡点、文案、手调参数和人物位置。在 9:16 与 16:9 导出视图各取一帧核对几何。复用同一工作服务与时间点。

```powershell
npm run dev
```

服务就绪后，在另一进程内写入导出 job（doc 含实际可读的 cam 路径和当前编排，base 指向服务，使用 1080p、30 fps）。调用现有实际入口：

```powershell
node scripts/export-frames.mjs "$jobFile"
ffprobe -v error -show_entries stream=codec_name,pix_fmt,width,height,r_frame_rate -of json "$outputMov"
```

变量由验收程序填入实际路径。短片含关、开及还原后的画面，长度覆盖作者过渡，短段可从现有样稿裁取。用 FFmpeg overlay 将 MOV 叠回同一时间的底片，抽取与预览对应的帧；检查 Off 的底轨原人物、On 的单一缩放人物和过渡结束后的透明区域。K 的画幅、30 fps、ProRes alpha、片长及有声样稿的声音均须符合所选预设。沿用一个短样覆盖人物试点和最终回归，保存代表帧与探测结果。

### Phase 4 沿用 SC-003 验证提速

同机、同源、同设置保留 Phase 3 稳定版短片的耗时与成片。最终阶段用同一短样记录优化后耗时、空白帧复用数、所抽媒体区间和缓存命中；第二次独立导出用于核对跨作业复用。在支持的组合下启用并行与流式编码，记录实际生效项并复查既有代表帧、声音和透明合成。短样未触发的路径标为未验证；耗时没有改善时记录实测值并定位瓶颈，避免据此宣称提速。

## Phase 1 验收记录

2026-11-28 本机通过 T001–T003。阶段起点为 `ce88005`，验证后的改动随本阶段验收记录一并保存在 `codex/004-expand-overlay-library` 的 Phase 1 本地提交中。

- **来源与现有行为**　从 Pro v1.2.0 的 `EFFECT_GROUPS` 展开显式卡组与 pro、fin、scrap、zongyi 四套注册组，解析各注册定义的 `id`。501 项全部唯一，含 K 原有 20 个 ID。[卡型基线](card-baseline.json)保存固定 ID 集、注册入口的 SHA-256 和原有卡的运行时默认参数。
- **编辑和回读**　打开缺省横屏的内置旧稿并修改一张原卡的结束时间。在效果库添加 `pro-bars`、`waterfall-bridge`、`caption-reveal`，修改新卡文案和时段，导出编排 JSON，经准备页重新读入后再次导出。逐张核对 ID、卡型、起止、参数和精修信息。旧稿缺省保持 16:9，既有手调参数与未知卡提示通过检查。
- **画幅与回归**　改前和改后各执行一次 `npm run verify:002 -- --suite geometry --fixture-run-id phase6-final`，两次横竖屏几何检查皆通过，旧卡导出参考截图的 SHA-256 分别一致。首批新卡竖屏编辑预览和导出视图中，两种图表在上带，逐字字幕在字幕带。新卡在 16:9 均处于画布内。返回同一播放时刻时，柱图与字幕截图字节一致，瀑布图位置和内容一致，重复截图在竖屏有 6 个像素、横屏有 1 个像素存在细微通道差异，最大相差分别为 3 和 1。
- **导出与工具**　沿现有 `scripts/export-frames.mjs` 取得 12 帧短 MOV，`ffprobe` 确认为 `1080×1920`、30 fps、ProRes alpha（`yuva444p12le`）。`npm run sync:cards`、`npm run build`、`npm run check:cards`、`npm run verify:003 -- --suite us1`（佩雷斯案例）通过。23 张卡的清单已同步四个技能入口，四份个人偏好文件哈希一致。

机器证据在 `D:/Codex-acceptance/k-overlay-studio/004/phase1-run8/result.json`。旧卡几何报告在同级验收根的 `002/004-p1-before-edge/geometry/result.json` 和 `002/004-p1-after-edge/geometry/result.json`，003 回归报告在 `003/004-p1-us1/result.json`。本阶段短片用于验证现有透明导出。完整卡库、编排模式、人物跟随和提速继续按后续任务验收。
