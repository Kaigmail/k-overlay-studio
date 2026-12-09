"""最近几期用过哪些卡 —— 新鲜感的基线,每期现算,不手写名单。

用法:  python3 recent-kinds.py [--eps 6] [本期.json]

给出两样东西:
  老面孔   最近 N 期里反复出现的内容卡 —— 同档候选里该让位的就是这些
  没露面   库里最近 N 期一次都没用上的卡 —— 同档候选里优先考虑

给了本期 JSON 就再算一行换血率,可以直接抄进交付说明。

为什么不用固定名单(2026-09-12 用户本人定的方向):
  「我说不喜欢某张卡,首先是它在当下那个视频里不合适;其次是这张卡已经用过很多次了,
   想换换口味,倒也不是真的不喜欢。适配度高还是最主要的。」
  固定名单是「当时用腻了」的快照,会过期 —— 实测原来那份降权名单上的六张最近 6 期都是
  0/6(本来就没在用),而真正的老面孔一张都不在名单上,其中两张还在升权名单里。

⚠️ 这个脚本只给**弱线索**,不给结论。选卡顺序永远是:
   语义关系能否成立 → 卡点/可读性/素材能否实现 → 两个方案都适配、表达没明显差距,
   才拿新鲜感破同分。**不贴的卡再新鲜也不用。** 见 卡库优先与扩展.md。
"""
import json, glob, os, sys, collections

HERE = os.path.dirname(os.path.abspath(__file__))
# 从 .claude/skills/overlay-fx-generator/scripts/ 回到项目根
LOGS = os.path.normpath(os.path.join(HERE, "../../../../motion-playground/exports/review-logs"))

# 每期都该出现的骨架/常驻卡,不参与新鲜感 —— 底幕、段头、章节条本来就该期期都在,
# 把它们算进「老面孔」会把名单塞满,真正该换的反而看不见。
# (两组和 check-semantics.py 的 RESIDENT / HEADS 保持一致,改那边记得改这边)
SKELETON = {
    "chapter-bar", "caption-track", "glass-pane", "ambient-wash", "frost-screen",
    "light-sweep", "dust-field", "letter-glitch",
    "section-head", "duo-title", "stroke-title",
    "info-board",          # 一段一板的主力,期期都在
}


def kinds_of(doc):
    """一份 overlay JSON 里出现过的内容卡种类。"""
    return {c.get("kind") for c in (doc.get("cards") or []) if c.get("kind")} - SKELETON


def load_episodes():
    """按期读 review-logs。

    同一期会被反复保存(改一版存一次),所以用「日期 + 卡型种数」去重 ——
    实测 68 份日志其实只有 27 期,不去重会把一期当五期,老面孔全是假的。
    """
    seen, eps = {}, []
    for f in sorted(glob.glob(os.path.join(LOGS, "*.json"))):
        try:
            doc = json.load(open(f, encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        ks = kinds_of(doc.get("final") or {})
        if len(ks) < 8:          # 单卡试验、半成品,不算一期
            continue
        key = (os.path.basename(f)[:10], len(ks))
        if key in seen:
            continue
        seen[key] = True
        eps.append((os.path.basename(f)[:10], ks))
    return eps


def main(this_path=None, n_eps=6):
    if not os.path.isdir(LOGS):
        print(f"ℹ️  没有历史记录目录:{LOGS}")
        print("   没有历史就没有基线 —— 这一期不必报老面孔,交付说明里写「首期,无基线」")
        return 0

    eps = load_episodes()
    if not eps:
        print("ℹ️  历史记录里还没有整期级的编排,这一期是基线的第一期")
        return 0

    window = eps[-n_eps:]
    n = len(window)
    used = collections.Counter()
    for _, ks in window:
        used.update(ks)

    print(f"📊 基线:最近 {n} 期({window[0][0]} → {window[-1][0]}),共 {len(eps)} 期在册\n")

    # 老面孔:出现在几乎每一期。窗口小的时候别用比例,直接要求「差一期以内」
    thresh = max(2, n - 1)
    # 同票按名字排 —— most_common 对平票不定序,跨进程会变,而这行要粘进交付说明
    old = sorted(((k, c) for k, c in used.items() if c >= thresh),
                 key=lambda kc: (-kc[1], kc[0]))
    print(f"  老面孔(出现 ≥ {thresh}/{n} 期) —— 同档候选里该让位的:")
    print("    " + (" · ".join(f"{k}({c}/{n})" for k, c in old) if old else "(无)"))

    print(f"\n  这 {n} 期一共用过 {len(used)} 种内容卡")
    print(f"  只露面 1 期的:{sum(1 for c in used.values() if c == 1)} 种 —— 这些还算新鲜")

    if this_path:
        if not os.path.exists(this_path):
            print(f"\n❌ 找不到本期文件:{this_path}")
            return 2
        this = kinds_of(json.load(open(this_path, encoding="utf-8")))
        fresh = sorted(this - set(used))
        pct = round(100 * len(fresh) / len(this)) if this else 0
        repeats = sorted(k for k, c in old if k in this)
        print("\n── 抄进交付说明的那一行 ──")
        print(f"换血率 {len(fresh)}/{len(this)} = {pct}%"
              + (f" · 新用上的:{' · '.join(fresh)}" if fresh else " · 本期没有新卡"))
        if repeats:
            print(f"本期仍在用的老面孔:{' · '.join(repeats)}")
        print("\n（不设下限。数字给用户看,换不换用户自己说 —— 见 经验规则.md「每期换血」）")

    return 0


if __name__ == "__main__":
    args = [a for a in sys.argv[1:]]
    n = 6
    if "--eps" in args:
        i = args.index("--eps")
        n = int(args[i + 1])
        del args[i:i + 2]
    sys.exit(main(args[0] if args else None, n))
