# 实施后轻量验证

沿用[环境说明](../../README-KAI.md)，在 motion-playground 下运行：

```sh
npm run build
npm run check:cards
npm run dev
```

1. 复制一套空白制作目录做测试，在 Word 放一个短 SRT。打开工作台，选本期目录，确认只放字幕即可复制指令；再放第二份字幕，检查可点选，指令引用正确路径。
2. 按[Agent 约定](contracts/agent-handoff.md)用固定样稿测读取与确认；最终分别用 Codex、Claude Code 各粘贴一次真指令。将同名字幕改一句或故意损坏清单，确认读取提示原因并保留手改。
3. 改一句文案、移动一张卡一秒，重复读取不会覆盖。点击「导出编排 JSON」，在 edited 看到文件。重复导出保留旧文件。重新开始，导入该 JSON 核对文案与时间。
4. 试切画幅、取消、确认，再导入缺省画幅的旧 JSON。按[回归协议](../../AGENTS.md)对照横竖各一帧；用本机 scripts/export-frames.mjs 和短 job（30fps、0.4 秒）验渲染，再从正常编辑台导出核对 MOV 实际到达 Video/B-roll。用剪映抽看透明叠加和声音。测试目标不可写时应能保留本次内容并重试。
5. 走查常规启动、关于、旧草稿恢复、示例、现行产品名及四个技能入口。以上是实施后的功能验证，本次规划只做文档检查。
