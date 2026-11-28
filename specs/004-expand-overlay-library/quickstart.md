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
