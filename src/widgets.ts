import type { Card } from "@nexttodo/plugin";
import { hasContent, type Note, type NoteColor, type Tag } from "./notes";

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

/** The one card the phone's “plugin card” widget shows: a shortcut to Notes with recent titles. */
export function buildWidgetCard(notes: Note[], tags: Tag[], strings: {
  title: string;
  emptyNotes: string;
  cardNoTitle: string;
}): Card {
  const list = widgetNotes(notes);
  const tagColors = new Map(tags.map((tag) => [tag.id, tag.color]));
  // A 2×2 plugin card fits five text lines under its title; keep exactly five so the last one is
  // not cut off with a second ellipsis by the widget.
  const recent = list.slice(0, 5);
  const lines = recent.map((note) => {
    const color = note.tag ? tagColors.get(note.tag) : undefined;
    return `${color ? TAG_DOTS[color] : "•"} ${summary(note, 15, strings.cardNoTitle)}`;
  });
  return {
    // The title slot is the only place that stays at the top-left like NextTodo's own widgets; a
    // value would put a large line below the required title and push the heading down.
    title: clip(strings.title, 20),
    text: joinLines(lines, strings.emptyNotes),
  };
}
