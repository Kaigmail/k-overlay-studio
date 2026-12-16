"""G1/G2 offline writer. Requires pyJianYingDraft==0.3.1. No editor automation."""
import json
import sys
import time
import uuid
from pathlib import Path

import pyJianYingDraft as jy

dest = Path(sys.argv[1])
data = json.load(sys.stdin)
draft = jy.DraftFolder(str(dest.parent)).create_draft(dest.name, *data["canvas"], 24)

for label, items in zip(["Grid", "K MOV", "K Text"], data["tracks"], strict=True):
    native = label == "K Text"
    kind = jy.TrackType.text if native else jy.TrackType.video
    track = draft.append_track(jy.TrackSpec(kind, label))
    for item in items:
        span = jy.Timerange(item["time"]["start"], item["time"]["duration"])
        if not native:
            draft.add_segment(jy.VideoSegment(item["path"], span), track)
            continue
        box = item["box"]
        # Leave room for the G2 short-to-long edit; this is not dynamic reflow.
        limit = 0.36 if data["canvas"][0] == 1080 else 0.56
        x = max(-limit, min(limit, 2*box["x"]+box["w"]-1))
        coords = jy.ClipSettings(transform_x=x,
                                 transform_y=1-2*box["y"]-box["h"])
        # Approximate host units for this build only. Check wrapping after opening.
        style = jy.TextStyle(size=round(item["size"]/10, 1), bold=True, align=1)
        draft.add_segment(jy.TextSegment(item["text"], span, style=style, clip_settings=coords), track)

draft.save()
meta_file = dest / "draft_meta_info.json"
meta = json.loads(meta_file.read_text(encoding="utf-8"))
now = time.time_ns() // 1000
meta.update(draft_id=str(uuid.uuid4()).upper(), draft_name=dest.name,
            draft_fold_path=dest.as_posix(), draft_root_path=dest.parent.as_posix(),
            tm_duration=draft.duration, tm_draft_create=now, tm_draft_modified=now)
meta_file.write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")
