# k-overlay-studio(Kai 的 9:16 竖屏融合版)

基于 [jeszhou/overlay-studio](https://github.com/jeszhou/overlay-studio)(作者:一页枝鸥)的自用 fork:
把原版 16:9 口播动效编辑台改造成以 **9:16 竖屏** 为主的工作流。原项目授权为 source-available
(可免费使用、成片可商用、允许为自己修改;不得转售软件/搭同类对外服务)——**本仓库务必保持 private**。

## 本地运行

```bash
git clone <本仓库> && cd k-overlay-studio
node extra/restore-assets.mjs   # 先在仓库根目录跑一次:还原默认音效 mp3(见下)
cd motion-playground
npm install
npm run dev                     # 编辑台 http://localhost:5177
```

- 环境:Node ≥ 22、ffmpeg(导出用)。
- 字体:装免费的 **思源黑体(Noto Sans SC)** 后卡面自动走思源;没装回退苹方/雅黑。
- 导出长片请在本机跑(云电脑逐帧导出算力不足,是已知限制)。

## 音效为什么要还原

GitHub 快照推送只接受文本文件,15 个默认音效 mp3 以 base64 存在 `extra/sfx-pack.json`,
clone 后跑一次 `node extra/restore-assets.mjs` 还原到 `motion-playground/public/sfx-default/`。
文档配图(docs/*.png、操作指南图/)同理未入库,不影响运行。

## 改了什么(P1–P4,详见《修订计划-9x16竖屏融合.md》)

- **P1 双画布**:编排 JSON 加 `aspect` 字段(缺省 16:9,零回归),编辑台可切换画布,
  9:16 时导出自动 30fps;编辑台带抖音安全区红框(x70–990 / y275–1470)。
- **P2 三带落位**:新增 `stageGeom()` 统一几何入口;竖屏左锚→上带(y300)、右锚→下带
  (底边 1350,避开字幕 1370–1460),章节条收进安全区,versus 改上下对撞;
  lint 新增居中卡「盖脸」警告。
- **P3 其余卡 + focus-card 重做**:20 张卡几何全改读 stageGeom;居中金句族挂脸下带
  (y1090 起、底边封顶 1470);focus-card 竖版人物框 920×760 居中上半屏、要点区下半屏。
- **P4 色义/字体/偏好**:色义定版 A 案——蓝=数据、红=否定/风险、橙=转变、绿=达成/正向,
  **涨跌不用颜色、只用文字/箭头**;字体定版思源优先;`我的偏好.md`(Kai 版)已写进
  skill 四个入口(`.claude/.agents/.codebuddy/.workbuddy`),AI 编排时自动遵循。

## 注意

- 这是 fork,不跟上游同步(上游更新无法直接合并,换取竖屏改造的完整性)。
- `scripts/export-frames-nosandbox.mjs` 是云电脑 root 环境的导出副本,本机用原版
  `scripts/export-frames.mjs` 即可。
