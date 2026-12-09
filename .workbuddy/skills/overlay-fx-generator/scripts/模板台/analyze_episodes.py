"""把 review-logs 按期分组,每期取最后一份的 final(用户导出时的真实状态)做结构分析。"""
import json, glob, os, re, collections, sys

# 仓库根目录 = 本文件往上 5 层(模板台 → scripts → overlay-fx-generator → skills → .claude);realpath 解开 skill 软链
ROOT = os.path.realpath(os.path.join(os.path.dirname(os.path.realpath(__file__)), *[".."] * 5))
LOGS = os.path.join(ROOT, "motion-playground/exports/review-logs")
OUT = sys.argv[1]

BG = {"chapter-bar", "ambient-wash", "glass-pane", "frost-screen", "brand-backdrop", "light-sweep", "dust-field"}
DEMO = {"screen-demo", "demo-tour", "demo-rail", "video-showcase", "clip-parade", "ghost-video", "cam-pan",
        "focus-card", "focus-takeover", "shot-pop", "cam-frame", "project-window", "terminal-3d"}
EVID = {"proof-shot", "proof-wall", "doc-scroll", "stat-proof", "phone-shot", "clip-ring", "fact-stack", "photo-halo",
        "cover-stack", "cover-flow", "page-waterfall-wall"}
TEXT = {"punch-pill", "karaoke-line", "kinetic-words", "quote-lockup", "quote-cite", "blur-text", "char-assemble",
        "stroke-title", "word-spin", "type-shift", "decrypt-text", "true-focus", "word-flank", "formula-pill",
        "duo-title", "warp-title", "caption-track"}
BOARD = {"section-head", "info-board"}


def cat(k):
    if k in BG: return "bg"
    if k in DEMO: return "demo"
    if k in EVID: return "evid"
    if k in TEXT: return "text"
    if k in BOARD: return "board"
    return "graphic"


def chapters_of(doc):
    for c in doc["cards"]:
        if c["kind"] == "chapter-bar":
            out = []
            for seg in c["params"].get("chapters", "").split("|"):
                m = re.match(r"^\s*(.*?)\s+([\d.]+)\s*$", seg)
                if m: out.append((m.group(1), float(m.group(2))))
            return sorted(out, key=lambda x: x[1])
    return []


def dur_of(doc):
    return max((c.get("end", 0) for c in doc["cards"]), default=0) or 1


def summarize(doc):
    C = doc["cards"]; D = dur_of(doc)
    content = [c for c in C if c["kind"] not in BG]
    cats = collections.Counter(cat(c["kind"]) for c in content)
    full = [c for c in C if c["kind"] == "ghost-video" and (c["params"].get("w") or 0) >= 1900]
    fullsec = sum(c["end"] - c["start"] for c in full)
    cam = sum(c["end"] - c["start"] for c in C if c["kind"] == "cam-frame")
    demo_sec = sum(c["end"] - c["start"] for c in content if cat(c["kind"]) == "demo")
    ch = chapters_of(doc)
    secs = []
    for i, (name, s) in enumerate(ch):
        e = ch[i + 1][1] if i + 1 < len(ch) else D
        cs = [c for c in content if s <= c["start"] < e and c["kind"] not in ("section-head", "cam-frame")]
        fs = sum(max(0, min(e, c["end"]) - max(s, c["start"])) for c in full)
        ds = sum(max(0, min(e, c["end"]) - max(s, c["start"])) for c in content if cat(c["kind"]) == "demo")
        secs.append({
            "name": name, "start": round(s, 1), "len": round(e - s, 1), "cards": len(cs),
            "perMin": round(len(cs) / max(e - s, 1) * 60, 1), "fullAnimPct": round(fs / max(e - s, 1) * 100),
            "demoPct": round(min(100, ds / max(e - s, 1) * 100)),
            "kinds": sorted(collections.Counter(c["kind"] for c in cs).items(), key=lambda x: -x[1]),
            "heads": sum(1 for c in content if s <= c["start"] < e and c["kind"] == "section-head"),
        })
    return {
        "dur": round(D), "content": len(content), "perMin": round(len(content) / D * 60, 1),
        "kinds": len(set(c["kind"] for c in content)),
        "cats": dict(cats), "fullAnimPct": round(fullsec / D * 100), "camPct": round(cam / D * 100),
        "demoPct": round(min(100, demo_sec / D * 100)),
        "bg": dict(collections.Counter(c["kind"] for c in C if c["kind"] in BG)),
        "topKinds": collections.Counter(c["kind"] for c in content).most_common(8),
        "sections": secs,
        "headSizes": dict(collections.Counter(c["params"].get("size", "l") for c in C if c["kind"] == "section-head")),
        "accents": dict(collections.Counter(c["params"].get("accent") for c in content if c["params"].get("accent"))),
    }


def fingerprint(doc):
    ch = chapters_of(doc)
    return "|".join(n for n, _ in ch) or f"dur{round(dur_of(doc) / 5) * 5}"


logs = []
for f in sorted(glob.glob(f"{LOGS}/*.json")):
    try:
        d = json.load(open(f, encoding="utf-8-sig"))
    except Exception:
        continue
    if not (isinstance(d, dict) and isinstance(d.get("final"), dict) and d["final"].get("cards")):
        continue
    logs.append((os.path.basename(f)[:16], d))

groups = collections.OrderedDict()
for name, d in logs:
    fp = fingerprint(d["final"])
    # 日志自带 episode(从归档补建的)就按它分期,不走下面的近似合并
    # (10-14 demo1 和 10-15 demo2 时长差 2s、日期差 1 天,近似规则会把两期并成一期)
    if d.get("episode"):
        groups.setdefault("ep:" + d["episode"], []).append((name, d))
        continue
    # 同一期不同版本 SRT 章节名会变:日期相近(同一周内)且时长接近也并进来
    key = None
    for k, members in groups.items():
        if k.startswith("ep:"):
            continue
        last_name, last_d = members[-1]
        same_dur = abs(dur_of(last_d["final"]) - dur_of(d["final"])) <= 12
        same_week = abs(int(last_name[5:7]) * 31 + int(last_name[8:10]) - (int(name[5:7]) * 31 + int(name[8:10]))) <= 3
        if (fingerprint(last_d["final"]) == fp) or (same_dur and same_week):
            key = k; break
    if key is None:
        key = name
        groups[key] = []
    groups[key].append((name, d))

episodes = []
for key, members in groups.items():
    name, d = members[-1]
    fin, ori = d["final"], d["origin"]
    if len(fin["cards"]) < 5:
        continue
    sf, so = summarize(fin), summarize(ori)
    kf = collections.Counter(c["kind"] for c in fin["cards"])
    ko = collections.Counter(c["kind"] for c in ori["cards"])
    deleted = {k: ko[k] - kf.get(k, 0) for k in ko if ko[k] > kf.get(k, 0)}
    added = {k: kf[k] - ko.get(k, 0) for k in kf if kf[k] > ko.get(k, 0)}
    episodes.append({
        "id": key, "finalLog": name, "versions": len(members), "chapters": [n for n, _ in chapters_of(fin)],
        "final": sf, "origin": {"content": so["content"], "perMin": so["perMin"], "kinds": so["kinds"]},
        "deletedKinds": deleted, "addedKinds": added,
    })

# 合并写回:review-logs 只留最近几期,往期数据只在 OUT 里 —— 覆盖写会把往期全冲掉(2026-10-15 踩过)
if os.path.exists(OUT):
    old = json.load(open(OUT, encoding="utf-8-sig"))
    fresh = {e["id"] for e in episodes}
    episodes = [e for e in old if e["id"] not in fresh] + episodes
json.dump(episodes, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
for e in episodes:
    f = e["final"]
    print(f"\n■ {e['id']} → 终版 {e['finalLog']}(共 {e['versions']} 份) · {f['dur']}s · 内容卡 {f['content']} · {f['perMin']}/分 · 卡种 {f['kinds']}"
          f" · 初版 {e['origin']['content']} 张/{e['origin']['perMin']}/分")
    print(f"  构成 {f['cats']} · 录屏类占时 {f['demoPct']}% · 全屏动画 {f['fullAnimPct']}% · 小圆 {f['camPct']}% · 底层 {f['bg']} · 段头 {f['headSizes']}")
    print(f"  章节: {' / '.join(e['chapters'])}")
    for s in f["sections"]:
        print(f"    {s['name'][:8]:8s} {s['len']:5.1f}s {s['cards']:2d}张 {s['perMin']:4.1f}/分 录屏{s['demoPct']:3d}% 动画{s['fullAnimPct']:3d}% 段头{s['heads']} | {', '.join(k for k, _ in s['kinds'][:6])}")
    print(f"  用户删掉(初版→终版): {e['deletedKinds']}")
    print(f"  用户加上: {e['addedKinds']}")
