import type { Card } from "@nexttodo/plugin";
import { hasContent, type Note, type NoteColor, type Tag } from "./notes";
import { isNoteColor, nearestPreset, type TagColor } from "./color";
import type { CaptureKind } from "./capture";

const TAG_DOTS: Record<NoteColor, string> = {
  red: "🔴",
  orange: "🟠",
  amber: "🟠",
  yellow: "🟡",
  lime: "🟢",
  green: "🟢",
  teal: "🟢",
  cyan: "🔵",
  blue: "🔵",
  indigo: "🔵",
  purple: "🟣",
  pink: "🔴",
  brown: "🟠",
  gray: "⚪",
};

/** Roughly how wide text is in the widget: a CJK character takes twice the room of a Latin one. */
function widthOf(text: string): number {
  let width = 0;
  for (const char of text) width += /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/.test(char) ? 2 : 1;
  return width;
}

function clip(text: string, maxWidth: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (widthOf(clean) <= maxWidth) return clean;
  let out = "";
  for (const char of clean) {
    if (widthOf(out + char) > maxWidth - 1) break;
    out += char;
  }
  return `${out}…`;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** A note's title, or its first real line without Markdown list markers. */
function summary(note: Note, maxWidth: number, fallback: string): string {
  const title = note.title.trim();
  if (title) return clip(title, maxWidth);
  const line = note.text
    .split(/\r?\n/)
    .map((value) =>
      value
        .replace(/^\s*(?:[-*+]|\d+[.)])\s+\[[ xX]\]\s*/, "")
        .replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "")
        .replace(/^\s*#{1,6}\s+/, "")
        .trim(),
    )
    .find(Boolean);
  return clip(line || fallback, maxWidth);
}

function widgetNotes(notes: Note[]): Note[] {
  return notes
    .filter((note) => note.deleted === null && note.archived === null && hasContent(note))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated - a.updated || b.created - a.created);
}

function joinLines(lines: string[], fallback: string): string {
  const text = (lines.length > 0 ? lines : [fallback]).join("\n");
  return text.length <= 200 ? text : `${text.slice(0, 199)}…`;
}

export interface WidgetStrings {
  title: string;
  emptyNotes: string;
  cardNoTitle: string;
  kindEntries: string;
  kindText: string;
  kindEntriesShort: string;
  kindTextShort: string;
  newEntryNote: string;
  newFreeNote: string;
  cancelEntryNote: string;
  cancelFreeNote: string;
}

/** The one card the phone's “plugin card” widget shows: recent titles, with buttons for an entry or free note.
 *
 * NextTodo 1.9 reads `data-open`/`data-item` and opens the notes page straight at that item, so the type
 * buttons start a new note in one tap. Older NextTodo (1.7/1.8) only knows `data-action`: the same type
 * buttons then arm the chosen kind in device storage and turn the list into a big "new note" button;
 * tapping the card then opens that editor. While a kind is armed the type buttons keep their old arm/cancel
 * behaviour, so the fallback still works even on a newer host. */
export function buildWidgetCard(notes: Note[], tags: Tag[], strings: WidgetStrings, options: { armed?: CaptureKind | null } = {}): Card {
  const list = widgetNotes(notes);
  const tagColors = new Map<string, TagColor | null>(tags.map((tag) => [tag.id, tag.color]));
  const armed = options.armed ?? null;
  const goText = armed === "text" ? strings.newFreeNote : strings.newEntryNote;
  // A 2×2 plugin card fits five text lines under its title; keep exactly five so the last one is
  // not cut off with a second ellipsis by the widget. While a new note is armed, the list is cleared
  // and the whole area becomes one big "new note" button.
  const recent = armed ? [] : list.slice(0, 5);
  const lines = recent.map((note) => {
    const color = note.tag ? tagColors.get(note.tag) : undefined;
    return `${color ? TAG_DOTS[nearestPreset(color)] : "•"} ${summary(note, 15, strings.cardNoTitle)}`;
  });
  const fallbackLines = armed ? [goText] : lines;
  const rows = recent
    .map((note) => {
      const color = note.tag ? tagColors.get(note.tag) : undefined;
      const dot = color && isNoteColor(color) ? `sn-dot c-${color}` : "sn-dot";
      const style = color && !isNoteColor(color) ? ` style="background:${color}"` : "";
      return `<div class="sn-row"><span class="${dot}"${style}></span><span class="sn-text">${escapeHtml(summary(note, 15, strings.cardNoTitle))}</span></div>`;
    })
    .join("");
  const body = armed
    ? `<div class="sn-go" data-open="notes" data-item="new:${armed}">${escapeHtml(goText)}</div>`
    : rows
      ? rows
      : `<div class="sn-empty">${escapeHtml(strings.emptyNotes)}</div>`;
  // When a kind is armed (only older NextTodo arms now), keep data-open off the type buttons so the
  // selected one can still cancel through `card.action`, and the other one can switch kinds.
  const typeButton = (kind: CaptureKind, label: string, aria: string, cancel: string) => {
    const open = armed ? "" : ` data-open="notes" data-item="new:${kind}"`;
    return `<span class="sn-type${armed === kind ? " on" : ""}"${open} data-action="new:${kind}" aria-label="${escapeHtml(armed === kind ? cancel : aria)}">${escapeHtml(label)}</span>`;
  };
  const html =
    `<div class="sn"><div class="sn-head"><span class="sn-title">${escapeHtml(clip(strings.title, 20))}</span>` +
    `<span class="sn-types">${typeButton("entries", strings.kindEntriesShort, strings.kindEntries, strings.cancelEntryNote)}` +
    `${typeButton("text", strings.kindTextShort, strings.kindText, strings.cancelFreeNote)}</span>` +
    `</div><div class="sn-list">${body}</div></div>`;
  return {
    // The title slot is the only place that stays at the top-left like NextTodo's own widgets; a
    // value would put a large line below the required title and push the heading down.
    title: clip(strings.title, 20),
    text: joinLines(fallbackLines, strings.emptyNotes),
    html,
  };
}
