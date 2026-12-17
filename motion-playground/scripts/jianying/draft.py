import json
import sys
import time
import uuid
from importlib.metadata import version
from pathlib import Path

import pyJianYingDraft as jy

dest = Path(sys.argv[1])
data = json.load(sys.stdin)
if version("pyJianYingDraft") != "0.3.1" or dest.exists():
    raise ValueError("Requires pyJianYingDraft 0.3.1 and a fresh destination")

draft = jy.DraftFolder(str(dest.parent)).create_draft(dest.name, *data["canvas"], 24)
tracks = data["tracks"]
if tracks and isinstance(tracks[0], list):
    tracks = [
        {"label": label, "type": kind, "items": items}
        for label, kind, items in zip(["Grid", "K MOV", "K Text"], ["video", "video", "text"], tracks, strict=True)
    ]

def duration(value):
    return jy.Timerange(value["start"], value["duration"])

def write_item(kind, item):
    span = duration(item["time"])
    if kind == "text":
        box = item["box"]
        limit = 0.36 if data["canvas"][0] == 1080 else 0.56
        x = max(-limit, min(limit, 2*box["x"]+box["w"]-1))
        coords = jy.ClipSettings(transform_x=x, transform_y=1-2*box["y"]-box["h"])
        style = jy.TextStyle(size=round(item["size"]/10, 1), bold=True, align=1)
        return jy.TextSegment(item["text"], span, style=style, clip_settings=coords)
    media = jy.VideoSegment if kind == "video" else jy.AudioSegment
    source = duration(item["sourceTime"]) if "sourceTime" in item else None
    segment = media(item["path"], span, source_timerange=source, volume=item.get("gain", 1.0))
    if "transition" in item:
        transition = jy.TransitionType["闪黑"]
        if transition.value.resource_id != item["transition"]["resource"]:
            raise ValueError("Transition resource mismatch")
        segment.add_transition(transition, duration=item["transition"]["duration"])
    if "fade" in item:
        segment.add_fade(item["fade"]["in"], item["fade"]["out"])
    return segment

for spec in tracks:
    track = draft.append_track(jy.TrackSpec(getattr(jy.TrackType, spec["type"]), spec["label"]))
    for item in spec["items"]:
        draft.add_segment(write_item(spec["type"], item), track)

draft.save()
content_file = dest / "draft_content.json"
content = json.loads(content_file.read_text(encoding="utf-8"))
for kind in ("videos", "audios"):
    for item in content["materials"].get(kind, []):
        if item.get("path"):
            item["path"] = Path(item["path"]).as_posix()
content_file.write_text(json.dumps(content, ensure_ascii=False), encoding="utf-8")
meta_file = dest / "draft_meta_info.json"
meta = json.loads(meta_file.read_text(encoding="utf-8"))
now = time.time_ns() // 1000
meta.update(draft_id=str(uuid.uuid4()).upper(), draft_name=dest.name,
            draft_fold_path=dest.as_posix(), draft_root_path=dest.parent.as_posix(),
            tm_duration=draft.duration, tm_draft_create=now, tm_draft_modified=now)
meta_file.write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")
