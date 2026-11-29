# K-Overlay-Studio

**给竖屏口播做动效的 AI-native 工作台。** 把 SRT 字幕交给 Agent，它会从现有动效卡里选卡，把数字、观点和步骤排到对应的台词上。拿回编排后，你可以在时间轴上改文案、调时间和位置，再把透明动效层导入剪映，盖在原片上。

![K-Overlay-Studio 的 9:16 编辑界面，含动效预览、时间轴与参数面板](docs/images/vertical-editor.webp)

## AI 原生工作流

工作台内置 501 种卡型，涵盖数字、图表、步骤和字幕等用途。单份 SRT 可以快排，有口播和配套素材时可以精编。Agent 交付的是一份可编辑的编排。卡型、出入场时间、卡面内容都保存在 JSON 里，导入后可以逐张修改。比如讲到一组数据时，Agent 可以用数字卡或趋势卡承接这句口播，你再根据节奏调整它什么时候出现、放在人物上方还是下方。

1. **交给 Agent。** 在准备页选 SRT，填写这期的要求，点击「复制给 Agent」。把交稿指令交给 Codex、Claude Code 等可读写项目文件的 Agent。项目附带编排技能和卡库说明。
2. **把交稿放上时间轴。** 用「读取编排结果」检查画幅、卡片和待补素材，再点「应用到时间轴」。
3. **按口播节奏精修。** 在画布上拖动和缩放卡片，逐帧查看入场和退场，循环回看一句话。9:16 安全区遮罩可用来检查字幕、人物和平台按钮的留白。
4. **输出透明动效层。** 导出透明 MOV 或 WebM，把它放到剪映的原片上方。

![选中示例 SRT 后的 AI 交稿准备页，展示字幕和复制给 Agent 的入口](docs/images/agent-handoff.webp)

## 开始体验

启动后点准备页的「打开示例」，可以直接浏览内置时间轴。也可以导入仓库里的竖屏示例，用一套现成编排试拖卡、改字和回看。

- [安装指南](安装指南.md)
- [使用说明](README-KAI.md)
- [9:16 示例编排](motion-playground/public/demo/demo-916-overlay.json)
- [更新指南](更新指南.md)

## 署名与授权

K-Overlay-Studio 基于一页枝鸥（Jessie Zhou）的 [Overlay Studio](https://github.com/jeszhou/overlay-studio) 获授权二次开发。上游项目最初的思路受茂茂AI 的公开分享启发。署名和使用范围见[发布与署名](DISTRIBUTION.md)、[中文许可](LICENSE)和[英文许可](LICENSE-EN)。
