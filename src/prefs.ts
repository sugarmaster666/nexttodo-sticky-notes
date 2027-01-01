/** Device-wide display preferences for the notes page and its settings page. */
export type NoteColumns = "auto" | "2" | "3" | "4";
export type EntryHeight = "small" | "medium" | "large" | "custom";
export type NewNoteDefault = "ask" | "entries" | "text";
export type CardHeight = "compact" | "standard" | "relaxed";
export type PinStyle = "text" | "icon";
export type TagLayout = "scroll" | "wrap";

export interface DisplayPrefs {
  columns: NoteColumns;
  entryHeight: EntryHeight;
  entryHeightCustom: number;
  newNote: NewNoteDefault;
  cardHeight: CardHeight;
  pinStyle: PinStyle;
  compactBullets: boolean;
  tagLayout: TagLayout;
  showUntagged: boolean;
}

export const PREFS_KEY = "ui:prefs";

export const DEFAULT_PREFS: DisplayPrefs = {
  columns: "auto",
  entryHeight: "medium",
  entryHeightCustom: 52,
  newNote: "ask",
  cardHeight: "standard",
  pinStyle: "text",
  compactBullets: true,
  tagLayout: "scroll",
  showUntagged: true,
};

const COLUMN_VALUES: NoteColumns[] = ["auto", "2", "3", "4"];
const HEIGHT_VALUES: EntryHeight[] = ["small", "medium", "large", "custom"];
const NEW_NOTE_VALUES: NewNoteDefault[] = ["ask", "entries", "text"];
const CARD_HEIGHT_VALUES: CardHeight[] = ["compact", "standard", "relaxed"];
const PIN_STYLE_VALUES: PinStyle[] = ["text", "icon"];
const TAG_LAYOUT_VALUES: TagLayout[] = ["scroll", "wrap"];

export const MIN_CUSTOM_HEIGHT = 16;
export const MAX_CUSTOM_HEIGHT = 120;

function oneOf<T extends string>(value: unknown, values: readonly T[], fallback: T): T {
  return typeof value === "string" && (values as readonly string[]).includes(value) ? (value as T) : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Reads stored preferences defensively; older or hand-edited values fall back to the defaults. */
export function normalizePrefs(raw: unknown): DisplayPrefs {
  const value = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const custom = typeof value.entryHeightCustom === "number" && Number.isFinite(value.entryHeightCustom)
    ? Math.round(value.entryHeightCustom)
    : DEFAULT_PREFS.entryHeightCustom;
  return {
    columns: oneOf(value.columns, COLUMN_VALUES, DEFAULT_PREFS.columns),
    entryHeight: oneOf(value.entryHeight, HEIGHT_VALUES, DEFAULT_PREFS.entryHeight),
    entryHeightCustom: clamp(custom, MIN_CUSTOM_HEIGHT, MAX_CUSTOM_HEIGHT),
    newNote: oneOf(value.newNote, NEW_NOTE_VALUES, DEFAULT_PREFS.newNote),
    cardHeight: oneOf(value.cardHeight, CARD_HEIGHT_VALUES, DEFAULT_PREFS.cardHeight),
    pinStyle: oneOf(value.pinStyle, PIN_STYLE_VALUES, DEFAULT_PREFS.pinStyle),
    compactBullets: value.compactBullets !== false,
    tagLayout: oneOf(value.tagLayout, TAG_LAYOUT_VALUES, DEFAULT_PREFS.tagLayout),
    showUntagged: value.showUntagged !== false,
  };
}

export async function loadPrefs(): Promise<DisplayPrefs> {
  try {
    return normalizePrefs(await nt.storage.get(PREFS_KEY));
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export async function savePrefs(prefs: DisplayPrefs): Promise<void> {
  await nt.storage.set(PREFS_KEY, normalizePrefs(prefs) as unknown as { [key: string]: string | number });
}

/** The minimum height of one entry row, in CSS pixels. */
export function entryRowHeight(prefs: DisplayPrefs): number {
  if (prefs.entryHeight === "small") return 40;
  if (prefs.entryHeight === "large") return 68;
  if (prefs.entryHeight === "custom") return prefs.entryHeightCustom;
  return 52;
}

/** Line height inside an entry. Custom only changes the row height, keeping the normal reading rhythm. */
export function entryLineHeight(prefs: DisplayPrefs): number {
  if (prefs.entryHeight === "small") return 1.45;
  if (prefs.entryHeight === "large") return 1.9;
  if (prefs.entryHeight === "custom") {
    return Math.min(2.4, Math.max(1.2, 1.2 + ((prefs.entryHeightCustom - MIN_CUSTOM_HEIGHT) / (MAX_CUSTOM_HEIGHT - MIN_CUSTOM_HEIGHT)) * 1.2));
  }
  return 1.65;
}

export function cardHeightPx(prefs: DisplayPrefs): number {
  if (prefs.cardHeight === "compact") return 132;
  if (prefs.cardHeight === "relaxed") return 180;
  return 156;
}

/** Applies the CSS variables the notes page reads. Called by both the page and the settings page. */
export function applyDisplayPrefs(prefs: DisplayPrefs): void {
  const root = document.documentElement;
  root.dataset.columns = prefs.columns;
  root.dataset.entryHeight = prefs.entryHeight;
  root.dataset.cardHeight = prefs.cardHeight;
  root.dataset.pinStyle = prefs.pinStyle;
  root.dataset.compactBullets = String(prefs.compactBullets);
  root.dataset.tagLayout = prefs.tagLayout;
  root.style.setProperty("--entry-row-height", `${entryRowHeight(prefs)}px`);
  root.style.setProperty("--entry-line-height", String(entryLineHeight(prefs)));
  root.style.setProperty("--card-height", `${cardHeightPx(prefs)}px`);
}
