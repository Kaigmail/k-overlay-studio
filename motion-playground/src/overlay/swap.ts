import { EFFECTS } from "../effects/registry";
import { placementParams } from "./placement";
import { withOverlayCards, type OverlayDoc, type KindState } from "./types";

export function swapKind(doc: OverlayDoc, id: string, kind: string, original = false): OverlayDoc {
  const card = doc.cards.find(c => c.id === id);
  const target = EFFECTS.find(e => e.id === kind);
  if (!card || !target || (!original && card.kind === kind)) return doc;
  const current: KindState = structuredClone({
    kind: card.kind, params: card.params, seg: card.seg, layout: doc.refinement?.byCard?.[id],
  });
  const history = { first: card.history?.first ?? current, previous: card.kind,
    saved: { ...card.history?.saved, [card.kind]: current } };
  const state = structuredClone(original ? history.first : history.saved[kind]);
  const next = { ...card, kind, history, seg: state ? state.seg : card.seg,
    params: state?.params ?? { ...target.defaults, ...placementParams(kind,card.params) } };
  let refinement = doc.refinement;
  if (state) {
    const byCard = { ...refinement?.byCard };
    if (state.layout) byCard[id] = state.layout;
    else delete byCard[id];
    if (refinement || state.layout) refinement = { schema:1, ...refinement, byCard };
  }
  return withOverlayCards({ ...doc, refinement }, doc.cards.map(c => c.id === id ? next : c));
}
