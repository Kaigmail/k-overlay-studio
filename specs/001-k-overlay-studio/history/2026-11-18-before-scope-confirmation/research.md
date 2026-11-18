# 技术取舍

| 决定 | 理由 | 考虑过的方案 |
|---|---|---|
| 一次制作只选现有根目录 | Kai 每期已经有 Word、Projects 与 Video/B-roll。目录同时确定输入和输出。 | 单独建立工作台项目会重复管理一期视频。 |
| 编排放 Projects/overlay-studio | 模板已有 Projects/remotion，适合按工具并列。agent 与 edited 分开放，可独立更新。 | 与 Word 字幕或 B-roll 视频混放会增加翻找成本。 |
| 保留主动导出 JSON | 当前编排可由现有解析器重新导入，满足偶尔返工。 | 长期存档、素材复制和换机恢复的成本高于当前使用需求。 |
| 本机服务处理目录 | 现有 Vite 服务已支持落盘和导出；从根目录可推导两层子路径。 | 浏览器的普通下载默认位置无法保证 MOV 到达指定 B-roll。 |
| 保留原导出工作目录，完成后交付 MOV | 现有脚本依赖 public 素材、抽帧缓存及 exports 中间文件；输出目的地与逐帧渲染可独立改。 | 将所有中间 PNG 写进 B-roll 会混入剪辑素材。 |

依据：[本地服务](../../motion-playground/vite.config.ts)、[编排格式](../../motion-playground/src/overlay/types.ts)、[导出脚本](../../motion-playground/scripts/export-frames.mjs)。
