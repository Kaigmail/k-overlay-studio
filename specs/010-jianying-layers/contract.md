# 模式扩展与适配器

G4 在 textPolicy.accept 中选择卡片，用可选的 hybrid 数组指定其中要拆装饰的 ID，requiredHybrid 是 hybrid 中不允许回退的 ID。required 约束文字可编辑，允许只交原生文字。未选择分层时保持既有决策。分层单元的 layers 按 media（order 0）、text（order 1）排列，均继承单元的 program、render 和 targetUs。装饰全透明时，允许回退的单元改为 native，保留 requestedMode 和原因，text 的 order 改为 0。剪映合成样片的 binding.json 用 pair 记录单元、两层 ID、未锁定状态和同移说明。

沿用 009 v1 manifest。unit.mode=native 时只有原生层，hybrid 时至少一层 media 与一层 text。保真回退用 flattened。每层必须可独立定位。层的 order 在单元内唯一，跨单元按 z 再按 order；共用时间范围，局部显隐另用相对于节目原点的有效子区间。文本按 SRT 或 K 源明确绑定，不能用屏幕 OCR 代替。

~~~json
{
  "id": "u-title-text",
  "type": "text",
  "order": 1,
  "text": "一小时，交给谁",
  "sourceField": {"cardId":"k1","field":"title"},
  "box": {"x":0.10,"y":0.18,"w":0.75,"h":0.09},
  "style": {"align":"center","font":"Noto Sans SC","weight":600,"sizePx":62,"color":"#FFF8E8"},
  "overflow":"review"
}
~~~

box 相对节目画布左上角，宽高大于 0，右下边界不超过 1。以上例子只示意分层单元的文字层字段（order 1；纯原生文字单元用 order 0），位置来自最终实际布局，遵守 stage 安全区。若宿主采用中心坐标、正 y 向上，中心换算为 x=2×(x+w/2)−1、y=1−2×(y+h/2)，在适配器内实测。字号不得按像素直接写到宿主字号。记录参考画面、字型替代和边界误差。不能假设用户在剪映加长文字时背景会自动延伸。

单元补充 requestedMode、mode、losses、fallbackReason、editableFields、reviewRequired。适配器输出 binding.json，至少含 projectId、cutId、revision、manifestSha256、目标版本、unitId、layerId、目标轨/片段定位、实际时间区间、媒体指纹和原生可改字段。不能取到片段 ID 时使用可见标签、时间、缩略图等做人工定位并标记 unverified，不伪造绑定。导出完成、成功写草稿、剪映实开、实际重开后修改保留是四个状态。

原生转场候选资源 ID 6724239388189921806，名称“闪黑”。使用前按宿主版本核对可用性、权限和真实结果。第三方适配器负责差异，不在公共 K 层依赖固定枚举。处理中立文档时校验路径、输入摘要、时长和文字换行。测试工程最多只引用合成素材。
