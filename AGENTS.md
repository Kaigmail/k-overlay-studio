# AGENTS.md — K-Overlay-Studio 开发说明(给 Codex / Claude Code 等 Agent)

## 这个仓库是什么

口播动效编辑台 [jeszhou/overlay-studio](https://github.com/jeszhou/overlay-studio)(作者:一页枝鸥)
的私人 fork,已完成 P1–P4 改造:以 **9:16 竖屏(抖音/视频号)** 为主、16:9 兼容。
方法：编辑台内置 501 种动效卡，以 `motion-playground/src/effects/registry.ts` 为准。Agent 根据字幕及可核查素材交付可编辑 JSON；在编辑台微调后，默认导出透明 MOV，可选附加 WebM。

- 项目源码采用 MIT（`LICENSE`），第三方许可和署名见 `NOTICE.md`。许可证不改变仓库可见性；不要把本机偏好和私有工作记录打包发布。
- 面向使用者的说明在 `README-KAI.md`;改造历史与每期验证记录在 `修订计划-9x16竖屏融合.md`。
- 已与上游分叉,**不做上游合并**。确需挑拣上游更新时手工 cherry-pick 并全量回归(见验证协议)。

## 常用命令(在 motion-playground/ 下)

```bash
npm install          # 首次装依赖(会顺带下载导出用的无头 Chrome)
npm run dev          # 编辑台 http://localhost:5177
npm run build        # tsc + vite build,提交前必跑
npm run check:cards  # 卡库自检:默认文案/缓动/四入口 skill 同步,提交前必跑
npm run sync:cards   # 改了卡表或默认文案后同步 skill 四入口
```

环境:Node ≥ 22.12(仓库根有 .nvmrc)、ffmpeg(导出用)。项目路径须纯英文无空格。

Windows 从 `motion-playground/start-k-overlay-studio.bat` 启动、`stop-k-overlay-studio.bat` 停止。macOS 从 `motion-playground/start-k-overlay-studio.command` 启动，终端按 Ctrl+C 停止。旧脚本转到新入口。版权署名、第三方许可、本机存储键和 `Projects/overlay-studio` 交稿路径保留原值。

## 架构地图(改之前先看这里)

| 位置 | 职责 |
|---|---|
| `motion-playground/src/stage.ts` | 画布唯一源头:`STAGE`/`setStage(aspect)`/`aspectOfDoc()`、画板可见区 `VERTICAL_VISIBLE` 和落位区 `VERTICAL_LAYOUT`、**几何入口 `stageGeom()`** |
| `motion-playground/src/effects/hud/hud.css` | 卡的共享锚点 CSS(`.hud-anchor--*`);`.stage.is-vertical` 段是竖屏三带落位覆盖 |
| `motion-playground/src/effects/hud/accent.ts` | 强调色语义(色义 A,见不变量) |
| `motion-playground/src/effects/hud/camGeom.ts` | focus-card 人物框几何(含竖屏分支) |
| `motion-playground/src/fonts.ts` | `src/assets/fonts/` 字体自动注册(文件名「家族名-字重」约定) |
| `motion-playground/src/overlay/` | 编排 JSON 的类型、解析(`parseOverlay` 会把卡定义默认值合并进 params)、lint |
| `motion-playground/src/ExportView.tsx` | 导出视图(无头 Chrome 逐帧渲染的入口) |
| `motion-playground/scripts/export-frames.mjs` | 导出脚本:读 job JSON `{doc, fps, duration, base}`,画布跟随 doc.aspect |
| `.claude/.agents/.codebuddy/.workbuddy/skills/overlay-fx-generator/` | AI 编排 skill 四入口，公共内容必须保持一致；`我的偏好.md` 是仓库主人的定版规则 |

早期 20 张 HUD 卡采用 `selfPosition`：落位由共享锚点和卡内几何决定。现有卡库已扩充；修改布局前以注册表、当前卡实现和 `stage.ts` 为准，不要把早期描述套用到所有卡。

## 不变量(硬规则,不要「优化」掉)

1. **横屏零回归**:16:9 时 `stageGeom()` 的返回值必须与原版常量逐一相等
   (edge 120 / maxRightX 700 / minLeftX 1220 / topEdge 96)。改任何几何先想横屏会不会变。
2. **竖屏安全区以《画板 1》为准**：1080×1920 上，可见区 x=59–1017、y=268–1483；从 y=769 起，右界收至 x=887。
   共享几何在 `stage.ts`；下带底边 y=1350，字幕 y=1370–1460。白模脸在上下带之间。
3. **色义 A 案**:颜色不表涨跌(内容横跨 A 股与美股,红绿含义相反)。
   蓝=数据/中性、红=否定/风险、橙=转变、绿=达成/正向。涨跌只能用文字/箭头。
   `accent.ts` 里 green 映射到 `--hud-green` 是刻意恢复的,别再别名回蓝色。
4. **卡内几何只走 `stageGeom()`**:不许在卡组件里写死 1920/1080/画布边距/人脸线;
   新卡同样处理。竖屏预览和导出都用同一套落位约束，居中卡进脸下带。
5. **改卡必同步**:改卡表、默认文案、卡参数后跑 `npm run sync:cards`,
   并保证 `check:cards` 通过(它会校验四个 skill 入口一致)。
6. **公共 Skill 四入口一致；个人偏好按本机全局同步开关处理**：开启时从 Claude 入口同步，关闭时同步和检查都跳过《我的偏好.md》。保留现有 Git 跟踪规则，不因开关自动移除、提交或推送个人文件。
7. **字体定版**:默认 `--hud-font` 栈思源优先(Noto Sans SC / Source Han Sans SC / 思源黑体 / 苹方 / 雅黑);
   字体文件本身不入库(授权原因),靠使用者放进 `src/assets/fonts/` 或系统安装。
8. **编排内容可信**:skill 生成编排 JSON 时,卡面数字/涨跌幅/排名必须来自字幕稿或可核查来源,
   禁止编造(细则在《我的偏好.md》,这里只作提醒,不要在代码里绕开)。

## 验证协议(改完怎么算过)

1. `npm run build` + `npm run check:cards` 必须全过。
2. 动了几何/落位/画幅:必须实际渲染核对——起 `npm run dev`,用导出视图
   (`?export=1` + 注入 `window.__EXPORT_DOC`)截 9:16 与 16:9 各一帧,确认:
   竖屏卡落在安全区内、横屏与改前一致。只看代码不算验证。
3. 动了导出链:用 job JSON 跑一小段(12 帧即可)`scripts/export-frames.mjs`,
   确认 MOV 为对应画幅(9:16 → ProRes 1080×1920、30fps)。
   本机非 root 用原版脚本;root/容器环境才用 `scripts/export-frames-nosandbox.mjs`。
4. 指向 `main` 的 PR 会自动运行轻量 Linux 检查（`PR Check`，`.github/workflows/pr-check.yml`），普通 `push` 不会单独触发。Windows Release Check（`.github/workflows/release-check.yml`）仍需手动触发，交叉编译随包 FFmpeg 后在 Windows 生成并检查单一自带依赖 ZIP。交付时区分本地测试与 GitHub Actions 实际运行结果，并注明验证的提交 SHA。

## 已知边界(是取舍,不是 bug)

- focus-card 竖屏要点区超高时走滚动模式,这是设计内行为。
- 导出很吃磁盘(1 分钟成片约 4.5GB 中间 PNG)和 CPU:长片导出只在本机跑;
  `exports/` 里除 `output/` 外都是可删的中间产物。
- 内置示例有两份:横屏 `public/demo/demo-overlay.json`(顶栏「示例」按钮加载)
  和竖屏 `public/demo/demo-916-overlay.json`(拖进编辑台用)。

## 提交约定

- 小步提交,提交信息用中文、一句话说清改了什么。
- 不要提交:`node_modules/`、`dist/`、`exports/`、字体文件、视频文件、`.env` 等本地配置
  (根 `.gitignore` 已覆盖大部分,新增大文件前先确认)。
- 二次开发走分支,不要直接往 main 上堆未验证的改动;基线分支 `baseline-p4` 是
  P1–P4 完成时的已知良好状态,只作回滚参照,不要往上提交。

## 项目看板与认领规矩

- 看板：https://github.com/users/Kaigmail/projects/1 （VibeCoding 项目看板）。一个 spec 一张卡，标题格式 `项目 · 事项`。
- 开工前：在看板上找到对应 Issue；没有就先请 Kai 建卡。把「执行者」字段填成自己（Grok-Bot / Dot / Codex / Hermes / Kai / Muse），Status 改为「进行中」，并在 Issue 下评论：分支名 + Agent 链接。Grok-Bot 拉起的 cloud agent 把「执行者」设为 Grok-Bot。
- 交付：PR 描述写 `Closes #<Issue 编号>`，附验证方式与测试结果；PR 开出后 Status 改为「待验收」。
- 合并：只有 Kai 确认后才合并进 main，禁止强推和跳过 hook；合并后卡片进入「已完成」。
- 「进行中」同时不超过 3 张。

## 看板操作速查（gh CLI）

前提：`gh` 已登录 Kaigmail，且有 `project` 权限（没有就先跑 `gh auth refresh -s project`）。

**自动化已经处理的**：新卡片加入看板会自动进「待做」；issue 关闭或 PR 合并会自动进「已完成」。
**Agent 只需要手动改两次**：开工时把「执行者」设成自己、Status 设为「进行中」；交付时把 Status 设为「待验收」。

| 项 | ID |
|---|---|
| Project（owner `Kaigmail`，number `1`） | `PVT_kwHODIaYQ84Bus_6` |
| Status 字段 | `PVTSSF_lAHODIaYQ84Bus_6zhswMms` |
| ↳ 待做 / 进行中 / 待验收 / 已完成 | `741e8d38` / `4bda8a22` / `c2032fbf` / `d57f9046` |
| 执行者 字段 | `PVTSSF_lAHODIaYQ84Bus_6zhswYVA` |
| ↳ Grok-Bot / Dot / Codex / Hermes / Kai / Muse | `9c3500e8` / `8f1f2b03` / `57a2f61f` / `fb8b7526` / `74ccf4a4` / `d1aa3ad3` |
| 优先级 字段 | `PVTSSF_lAHODIaYQ84Bus_6zhswYVI` |
| ↳ P0 / P1 / P2 | `e69eade3` / `4db3f431` / `494efaaf` |
| Spec 字段（文本） | `PVTF_lAHODIaYQ84Bus_6zhswYVE` |

常用命令：

```bash
# 1. 找卡片的 item ID（PVTI_…）：在输出里找 content.url 等于 issue 链接的那一项，取它的 id
gh project item-list 1 --owner Kaigmail --format json --limit 100

# 2. 把 issue 加到看板（输出里的 id 就是 item ID）
gh project item-add 1 --owner Kaigmail --url https://github.com/Kaigmail/<repo>/issues/<N> --format json

# 3. 改单选字段（Status / 执行者 / 优先级）
gh project item-edit --project-id PVT_kwHODIaYQ84Bus_6 --id <PVTI_…> \
  --field-id <字段 ID> --single-select-option-id <选项 ID>

# 4. 改 Spec 文本字段
gh project item-edit --project-id PVT_kwHODIaYQ84Bus_6 --id <PVTI_…> \
  --field-id PVTF_lAHODIaYQ84Bus_6zhswYVE --text 001
```

Windows PowerShell 5.1 会弄乱带中文、空格或引号的参数：上面命令只用 ID，可以直接跑；要传中文时先放进变量或文件，或改用 Git Bash。字段或选项改名后 ID 不变，但新增选项会有新 ID，以 `gh project field-list 1 --owner Kaigmail --format json` 为准。
