/** Folder colours NextTodo gives plugins, used here as tag colours. */
export const COLORS = [
  "yellow",
  "green",
  "blue",
  "pink",
  "purple",
  "orange",
  "teal",
  "red",
  "indigo",
  "cyan",
  "lime",
  "amber",
  "brown",
  "gray",
] as const;

export type NoteColor = (typeof COLORS)[number];

/** Entry notes keep one item per line; text notes are one free-flowing piece of Markdown. */
export type NoteKind = "entries" | "text";

export interface Note {
  id: string;
  kind: NoteKind;
  title: string;
  text: string;
  tag: string | null;
  created: number;
  updated: number;
  pinned: boolean;
  archived: number | null;
  deleted: number | null;
}

export interface Tag {
  id: string;
  name: string;
  color: NoteColor;
  created: number;
}

export const MAX_TEXT = 100000;
export const MAX_TITLE = 200;
export const MAX_NAME = 20;

const NOTE_PREFIX = "note:";
const TAG_PREFIX = "tag:";
const EXPORT_FORMAT = "nexttodo-sticky-notes";

function isColor(value: unknown): value is NoteColor {
  return typeof value === "string" && (COLORS as readonly string[]).includes(value);
}

function finite(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function nullableTime(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseNote(raw: unknown, id: string): Note | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || !id) return null;
  const value = raw as Record<string, unknown>;
  if (typeof value.text !== "string") return null;
  const created = finite(value.created, 0);
  return {
    id,
    kind: value.kind === "text" ? "text" : "entries",
    title: typeof value.title === "string" ? value.title.trim().slice(0, MAX_TITLE) : "",
    text: value.text,
    tag: typeof value.tag === "string" && value.tag ? value.tag : null,
    created,
    updated: finite(value.updated, created),
    pinned: value.pinned === true,
    archived: nullableTime(value.archived),
    deleted: nullableTime(value.deleted),
  };
}

function parseTag(raw: unknown, id: string): Tag | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || !id) return null;
  const value = raw as Record<string, unknown>;
  const name = typeof value.name === "string" ? normalizeTagName(value.name).slice(0, MAX_NAME) : "";
  if (!name) return null;
  return {
    id,
    name,
    color: isColor(value.color) ? value.color : "gray",
    created: finite(value.created, Date.now()),
  };
}

function storedNote(note: Note) {
  return {
    v: 1,
    id: note.id,
    kind: note.kind,
    title: note.title,
    text: note.text,
    tag: note.tag,
    created: note.created,
    updated: note.updated,
    pinned: note.pinned,
    archived: note.archived,
    deleted: note.deleted,
  };
}

function storedTag(tag: Tag) {
  return { v: 1, id: tag.id, name: tag.name, color: tag.color, created: tag.created };
}

/** Whether a note says anything at all; a note with only a title is kept. */
export function hasContent(note: Pick<Note, "title" | "text">): boolean {
  return note.title.trim() !== "" || note.text.trim() !== "";
}

async function read(keys: string[]): Promise<unknown[]> {
  return Promise.all(
    keys.map(async (key) => {
      try {
        return await nt.storage.get(key);
      } catch {
        return undefined;
      }
    }),
  );
}

/** Reads every note and tag of this plugin from `nt.storage`, one key per item. */
export async function loadAll(): Promise<{ notes: Note[]; tags: Tag[] }> {
  const keys = await nt.storage.keys();
  const noteKeys = keys.filter((key) => key.startsWith(NOTE_PREFIX));
  const tagKeys = keys.filter((key) => key.startsWith(TAG_PREFIX));
  const [noteValues, tagValues] = await Promise.all([read(noteKeys), read(tagKeys)]);
  const parsedTags = tagValues
    .map((value, index) => parseTag(value, tagKeys[index].slice(TAG_PREFIX.length)))
    .filter((tag): tag is Tag => tag !== null)
    .sort((a, b) => a.created - b.created);
  const tags: Tag[] = [];
  const byName = new Map<string, Tag>();
  const mergedIds = new Map<string, string>();
  for (const tag of parsedTags) {
    const key = tagNameKey(tag.name);
    const kept = byName.get(key);
    if (kept) {
      mergedIds.set(tag.id, kept.id);
      continue;
    }
    byName.set(key, tag);
    tags.push(tag);
  }
  const tagIds = new Set(tags.map((tag) => tag.id));
  const notes = noteValues
    .map((value, index) => parseNote(value, noteKeys[index].slice(NOTE_PREFIX.length)))
    .filter((note): note is Note => note !== null && hasContent(note))
    .map((note) => {
      const nextTag = note.tag ? (mergedIds.get(note.tag) ?? note.tag) : null;
      const tag = nextTag && tagIds.has(nextTag) ? nextTag : null;
      return tag === note.tag ? note : { ...note, tag };
    });
  return { notes, tags };
}

export async function saveNote(note: Note): Promise<void> {
  await nt.storage.set(NOTE_PREFIX + note.id, storedNote(note));
}

export async function removeNote(id: string): Promise<void> {
  await nt.storage.remove(NOTE_PREFIX + id);
}

export async function saveTag(tag: Tag): Promise<void> {
  await nt.storage.set(TAG_PREFIX + tag.id, storedTag(tag));
}

export async function removeTag(id: string): Promise<void> {
  await nt.storage.remove(TAG_PREFIX + id);
}

export function newNote(tag: string | null = null, kind: NoteKind = "entries"): Note {
  const now = Date.now();
  return { id: nt.id(), kind, title: "", text: "", tag, created: now, updated: now, pinned: false, archived: null, deleted: null };
}

export function newTag(name: string, color: NoteColor): Tag {
  return { id: nt.id(), name: normalizeTagName(name).slice(0, MAX_NAME), color, created: Date.now() };
}

/** The name a tag is saved under: full-width forms become ordinary ones and runs of spaces become one. */
export function normalizeTagName(name: string): string {
  return name.normalize("NFKC").replace(/\s+/g, " ").trim();
}

/** How two tag names are compared: full-width and half-width alike, runs of spaces alike, case ignored. */
export function tagNameKey(name: string): string {
  return normalizeTagName(name).toLowerCase();
}

/** A colour no tag uses yet, else the next in turn. */
export function pickColor(tags: Tag[]): NoteColor {
  const used = new Set(tags.map((tag) => tag.color));
  return COLORS.find((color) => !used.has(color)) ?? COLORS[tags.length % COLORS.length];
}

/** Markdown reduced to the words it shows, for cards and titles. */
export function plainPreview(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s\[[ xX]\]\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/\*([^*\n]+)\*/g, "$1")
    .replace(/_([^_\n]+)_/g, "$1")
    .replace(/~~(.*?)~~/g, "$1")
    .replace(/^\s*[-*_]{3,}\s*$/gm, "")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

const ENTRY_TASK = /^(\s*)([-*+]|\d+[.)])\s+\[([ xX])\]\s*/;
const ENTRY_ORDERED = /^\s*\d+[.)]\s+/;
const ENTRY_UNORDERED = /^\s*[-*+]\s+/;

/** The start of a note for a card that renders Markdown: a few lines, each kept short, with a bullet on plain entries. */
export function previewMarkdown(text: string, kind: NoteKind = "text"): string {
  const lines = text
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "")
    .slice(0, 6);
  const shorten = (line: string) => (line.length > 200 ? `${line.slice(0, 200)}…` : line);
  if (kind !== "entries") return lines.map(shorten).join("\n");
  const hasTask = lines.some((line) => ENTRY_TASK.test(line));
  const out: string[] = [];
  for (const line of lines) {
    const task = line.match(ENTRY_TASK);
    if (task) {
      // NextTodo draws a list holding checklist items with no markers at all (`list-style: none`).
      // Keep checklist items on `-` and give every other entry a different marker, so the Markdown
      // parser makes them separate lists and the plain entries keep their bullets.
      const marker = /^[-*+]$/.test(task[2]) ? "-" : task[2];
      out.push(shorten(`${task[1]}${marker} [${task[3]}] ${line.slice(task[0].length)}`));
      continue;
    }
    if (ENTRY_ORDERED.test(line)) {
      out.push(shorten(line));
      continue;
    }
    if (ENTRY_UNORDERED.test(line)) {
      out.push(shorten(hasTask ? line.replace(/^(\s*)[-*+]\s+/, "$1* ") : line));
      continue;
    }
    out.push(`${hasTask ? "*" : "-"} ${shorten(line)}`);
  }
  return out.join("\n");
}

/** The note's title, else the first line of what it says, for back layers and pinned previews. */
export function noteTitle(note: Note, fallback: string): string {
  const title = note.title.trim();
  if (title) return title.slice(0, 100);
  const line = plainPreview(note.text)
    .split(/\r?\n/)
    .map((part) => part.trim())
    .find((part) => part.length > 0);
  return (line || fallback).slice(0, 100);
}

/** When a note was changed, written the way this device's day reads it. */
export function formatWhen(timestamp: number, lang: "zh" | "en"): string {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  const now = new Date();
  const clock = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(date, now)) return lang === "zh" ? `今天 ${clock}` : `Today ${clock}`;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (sameDay(date, yesterday)) return lang === "zh" ? `昨天 ${clock}` : `Yesterday ${clock}`;
  if (date.getFullYear() === now.getFullYear()) {
    return lang === "zh"
      ? `${date.getMonth() + 1}月${date.getDate()}日`
      : date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  return lang === "zh"
    ? `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
    : date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

/** Roughly what the plugin's data takes of its 1 MB, as UTF-8 bytes. */
export function usageBytes(notes: Note[], tags: Tag[]): number {
  const encoder = new TextEncoder();
  let total = 0;
  for (const note of notes) total += encoder.encode(JSON.stringify(storedNote(note))).length;
  for (const tag of tags) total += encoder.encode(JSON.stringify(storedTag(tag))).length;
  return total;
}

export interface ExportData {
  format: typeof EXPORT_FORMAT;
  version: 1;
  exportedAt: string;
  notes: Note[];
  tags: Tag[];
}

export function buildExport(notes: Note[], tags: Tag[]): ExportData {
  return {
    format: EXPORT_FORMAT,
    version: 1,
    exportedAt: new Date().toISOString(),
    notes: notes.filter((note) => hasContent(note)).map((note) => ({ ...note })),
    tags: tags.map((tag) => ({ ...tag })),
  };
}

export interface ImportData {
  notes: Note[];
  tags: Tag[];
}

/** Reads an exported JSON file, keeping the notes and tags that make sense. Throws when it isn't one. */
export function parseImport(text: string): ImportData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("Invalid JSON");
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid data");
  const data = raw as Record<string, unknown>;
  if (data.format !== EXPORT_FORMAT) throw new Error("Not a sticky notes export");
  if (!Array.isArray(data.notes) && !Array.isArray(data.tags)) throw new Error("No notes in the file");

  const tags: Tag[] = [];
  const tagIds = new Set<string>();
  for (const item of Array.isArray(data.tags) ? data.tags : []) {
    const id = item && typeof item === "object" && typeof (item as Record<string, unknown>).id === "string" ? String((item as Record<string, unknown>).id) : "";
    const tag = parseTag(item, id);
    if (!tag || tagIds.has(tag.id)) continue;
    tagIds.add(tag.id);
    tags.push(tag);
  }

  const notes: Note[] = [];
  const noteIds = new Set<string>();
  for (const item of Array.isArray(data.notes) ? data.notes : []) {
    const id = item && typeof item === "object" && typeof (item as Record<string, unknown>).id === "string" ? String((item as Record<string, unknown>).id) : "";
    const note = parseNote(item, id);
    if (!note || noteIds.has(note.id) || !hasContent(note) || note.text.length > MAX_TEXT) continue;
    if (note.tag && !tagIds.has(note.tag)) note.tag = null;
    noteIds.add(note.id);
    notes.push(note);
  }
  return { notes, tags };
}
