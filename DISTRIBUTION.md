# K-Overlay-Studio 发布与许可

## Kai 自有内容：MIT

[标准 MIT 许可](LICENSE-KAI)仅适用于下列由 Kai 创作、在仓库中明确标识版权归属的独立文件。可商用和再分发，并须保留 MIT 版权及许可声明。

- [横屏安全区图片](motion-playground/src/assets/safe-area-169.png)
- [竖屏安全区图片](motion-playground/src/assets/safe-area-916.png)

## 整套软件：不是 MIT

K-Overlay-Studio 基于一页枝鸥（Jessie Zhou）的 [Overlay Studio](https://github.com/jeszhou/overlay-studio) 二次开发。同一文件可能混有上游和新增实现。上游版权及许可原文保持不变：[中文](LICENSE)、[英文](LICENSE-EN)。仓库现有记录显示，二开源码公开与 Windows 构建免费分发按原授权范围处理，整套发布版限非商业用途。MIT 清单不扩大该范围，不改变历史版本的许可，也不改变视频输出条款。

## 其他组件

- [默认音效](motion-playground/public/sfx-default/来源与授权.txt)沿用各自来源说明。
- npm 依赖按各包许可；Windows 包保留 WebView2 SDK 的 `LICENSE.txt` 和 `NOTICE.txt`。
- 用户自行安装的字体、FFmpeg 或添加的素材不由本项目重新授权。

开发者可查看[许可审计与整仓迁移清单](docs/license-audit.md)。
