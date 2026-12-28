import { armCapture, captureArmed, clearCapture, type CaptureKind } from "./capture";
import { dict, langOf } from "./i18n";
import { loadAll } from "./notes";
import { buildWidgetCard } from "./widgets";

const cards = (nt as { cards?: typeof nt.cards }).cards;

/** Rebuilds the one card from this plugin's notes, including the armed-new-note row when there is one. */
async function putCard(): Promise<void> {
  if (!cards) return;
  const { notes, tags } = await loadAll();
  const strings = dict(langOf(nt.context.language));
  const armed = await captureArmed();
  await cards.set({ quick: buildWidgetCard(notes, tags, strings, { armed }), recent: null });
}

nt.on("card.action", async ({ card, action }) => {
  if (card !== "quick") return;
  const kind: CaptureKind | null = action === "new:entries" ? "entries" : action === "new:text" ? "text" : null;
  if (!kind) return;
  // NextTodo 1.9 opens the editor directly through `data-open`; this path is only for 1.7/1.8,
  // which only know `data-action`. Arm this kind and let the card show the big button. Tapping the
  // already-selected kind again clears it, so the card goes back to the recent list.
  const current = await captureArmed();
  if (current === kind) await clearCapture();
  else await armCapture(kind);
  await putCard();
});

nt.on("card.refresh", () => putCard());
