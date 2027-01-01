import "./style.css";
import {
  COLORS,
  MAX_NAME,
  MAX_TEXT,
  MAX_TITLE,
  buildExport,
  compactUnordered,
  formatWhen,
  hasContent,
  loadAll,
  mergeCheckboxChange,
  newNote,
  newTag,
  normalizeTagName,
  parseImport,
  previewMarkdown,
  removeNote,
  removeTag,
  saveNote,
  saveNoteOrder,
  saveTag,
  saveTagOrder,
  tagNameKey,
  usageBytes,
  type ImportData,
  type Note,
  type NoteKind,
  type Tag,
  type TagColor,
} from "./notes";
import { colorOrder, isNoteColor, paintColor, parseHex, PRESET_HEX } from "./color";
import { colorName, dict, fmt, langOf, type Lang, type Strings } from "./i18n";
import { buildWidgetCard } from "./widgets";
import { takeCapture } from "./capture";
import { createColorPicker, type ColorPickerHandle } from "./picker";
import { applyDisplayPrefs, DEFAULT_PREFS, loadPrefs, type DisplayPrefs } from "./prefs";

/* NextTodo 1.7.1448+ loads the phone's own font with `display: block` and only changes it to `swap` after 0.8 s.
 * On a phone with a custom font that leaves all plugin text invisible for half a second every time the page is
 * opened. Show it in the fallback font at once and let it swap when the phone's font is ready, as before that
 * host change. Only faces the host marked `block` are touched; theme fonts keep their own display. */
function showTextBeforeFontsLoad(): void {
  document.fonts.forEach((face) => {
    if (face.display === "block") face.display = "swap";
  });
}
showTextBeforeFontsLoad();
requestAnimationFrame(showTextBeforeFontsLoad);

const $ = <T extends Element = HTMLElement>(selector: string): T => {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`Missing element: ${selector}`);
  return found;
};

const ui = {
  app: $("#app"),
  searchRow: $("#search-row"),
  selectBar: $("#select-bar"),
  selectClose: $("#select-close"),
  selectCount: $("#select-count"),
  selectAll: $<HTMLButtonElement>("#select-all"),
  titleInput: $<HTMLInputElement>("#title-input"),
  pin: $("#pin-btn"),
  pinLabel: $("#pin-label"),
  modeBtn: $("#mode-btn"),
  modeIcon: $("#mode-icon"),
  sortBtn: $<HTMLButtonElement>("#sort-btn"),
  tagsBtn: $("#tags-btn"),
  moreBtn: $("#more-btn"),
  listView: $("#list-view"),
  search: $<HTMLInputElement>("#search"),
  chips: $("#chips"),
  grid: $("#grid"),
  scroller: $("#scroller"),
  empty: $("#empty"),
  selectActions: $("#select-actions"),
  selectPin: $<HTMLButtonElement>("#select-pin"),
  selectPinLabel: $("#select-pin-label"),
  selectTag: $<HTMLButtonElement>("#select-tag"),
  selectTagLabel: $("#select-tag-label"),
  selectShare: $<HTMLButtonElement>("#select-share"),
  selectShareLabel: $("#select-share-label"),
  selectArchive: $<HTMLButtonElement>("#select-archive"),
  selectArchiveIcon: $("#select-archive-icon"),
  selectArchiveLabel: $("#select-archive-label"),
  selectDelete: $<HTMLButtonElement>("#select-delete"),
  selectDeleteLabel: $("#select-delete-label"),
  editorView: $("#editor-view"),
  tagPicker: $("#tag-picker"),
  noteMeta: $("#note-meta"),
  metaLeft: $("#meta-left"),
  metaTime: $("#meta-time"),
  entriesView: $("#entries-view"),
  entriesEdit: $("#entries-edit"),
  entriesEditList: $("#entries-edit-list"),
  addEntry: $("#add-entry"),
  addEntryLabel: $("#add-entry-label"),
  formatBar: $("#format-bar"),
  formatActions: $("#format-actions"),
  fmtCheckbox: $<HTMLButtonElement>("#fmt-checkbox"),
  fmtBullet: $<HTMLButtonElement>("#fmt-bullet"),
  fmtNumbered: $<HTMLButtonElement>("#fmt-numbered"),
  fmtOutdent: $<HTMLButtonElement>("#fmt-outdent"),
  fmtIndent: $<HTMLButtonElement>("#fmt-indent"),
  fmtUndo: $<HTMLButtonElement>("#fmt-undo"),
  editorFoot: $("#editor-foot"),
  count: $("#count"),
  footSep: $("#foot-sep"),
  created: $("#created"),
  status: $("#status"),
  fab: $("#fab"),
  overlay: $("#overlay"),
  scrim: $("#scrim"),
  sheet: $("#sheet"),
  sheetTitle: $("#sheet-title"),
  sheetClose: $("#sheet-close"),
  sheetBody: $("#sheet-body"),
};

let lang: Lang = langOf(nt.context.language);
let S: Strings = dict(lang);
let notes: Note[] = [];
let tags: Tag[] = [];
let noteOrder: string[] = [];
let persistedNoteOrder = new Set<string>();
let noteOrderSaving = false;
let noteOrderPending = false;
let view: "list" | "archive" | "trash" = "list";
let filter: "all" | "none" | string = "all";
let query = "";
let selecting = false;
const LIST_UI_KEY = "ui:list";
type ListSort = "manual" | "updated" | "created" | "color";
let sortMode: ListSort = "updated";
type ListUiState = { filter: string; sort: ListSort; scroll: number };
let listUi: Partial<ListUiState> = {};
let pendingScroll: number | null = null;
let listUiTimer: number | undefined;
let displayPrefs: DisplayPrefs = { ...DEFAULT_PREFS };
let selectedIds = new Set<string>();
let selectDrop: (() => void) | null = null;
let suppressCardClickUntil = 0;
let bulkBusy = false;
let editingId: string | null = null;
let isNewNote = false;
let dirty = false;
let saving = false;
let noteMode: "view" | "edit" = "view";
let entries: string[] = [];
let activeEntry = 0;
let editDomDirty = true;
let pendingFocus: { index: number; start: number; end: number } | null = null;
let lastEntryEnterAt = 0;
let lastTextEnterAt = 0;
let saveTimer: number | undefined;
let retryTimer: number | undefined;
let lastWriteAt = 0;
let reloadToken = 0;
let loading = false;
let captureChecking = false;
let startupLoaded = false;
let pendingCardItem: string | null = null;
let lastContextItem: string | undefined = nt.context.item;
let lastContextShape = contextShape(nt.context);
const savedOnce = new Set<string>();
let cardTimer: number | undefined;
let cardBusy = false;
let cardPending = false;
let lastCardSignature = "";

let editorDrop: (() => void) | null = null;
let editLayerDrop: (() => void) | null = null;
let sheetDrop: (() => void) | null = null;
let viewDrop: (() => void) | null = null;
let sheetBuilder: ((body: HTMLElement) => void) | null = null;
let sheetTitleKey: keyof Strings | null = null;

let tagFormId: string | null = null;
let tagFormName = "";
let tagFormColor: TagColor | null = null;
let tagFormCustomOpen = false;
let tagFormReturn: "manage" | "pick" = "manage";
let tagQuery = "";
let tagPickTarget: ((tag: Tag | null) => void) | null = null;
let tagColorPicker: ColorPickerHandle | null = null;
let tagReturnBuilder: ((body: HTMLElement) => void) | null = null;

interface UndoSnapshot {
  entries: string[];
  index: number;
  start: number;
  end: number;
}

let undoStack: UndoSnapshot[] = [];
let typingUndoIndex = -1;
let typingUndoAt = 0;
let programmaticInput = false;

/* ---------------------------------------------------------------- helpers */

function showToast(message: string): void {
  void nt.ui.toast(message);
}

type TextField = HTMLInputElement | HTMLTextAreaElement;

/** Asks NextTodo to raise Android's keyboard for the field just focused (API 1.10+). Older hosts have no
 * such call: the field is still focused, the WebView just keeps the keyboard down.
 *
 * NextTodo focuses the plugin's frame before showing the keyboard. That can drop the field's focus inside
 * the frame, leaving the keyboard up with no cursor; put it back as soon as the frame has focus. */
function requestKeyboard(field?: TextField | null): void {
  const keyboard = (nt.ui as { showKeyboard?: () => Promise<void> }).showKeyboard;
  if (typeof keyboard !== "function") return;
  const selection = field ? ([field.selectionStart, field.selectionEnd] as const) : null;
  let frames = 0;
  let done = false;
  let allowFocus = false;
  let cleanupTimer: number | undefined;
  let armTimer: number | undefined;
  const cleanup = (): void => {
    done = true;
    window.removeEventListener("focus", onFocus);
    if (cleanupTimer !== undefined) {
      clearTimeout(cleanupTimer);
      cleanupTimer = undefined;
    }
    if (armTimer !== undefined) {
      clearTimeout(armTimer);
      armTimer = undefined;
    }
  };
  const restoreSelection = (): void => {
    if (!field || !selection) return;
    const max = field.value.length;
    field.setSelectionRange(Math.min(selection[0] ?? max, max), Math.min(selection[1] ?? max, max));
  };
  const putBack = (settle: boolean): void => {
    if (!field || !field.isConnected) {
      cleanup();
      return;
    }
    const active = document.activeElement;
    if (active === field) {
      if (settle) cleanup();
      return;
    }
    if (active !== null && active !== document.body) {
      // The user has already moved to another field; don't steal their focus.
      cleanup();
      return;
    }
    field.focus({ preventScroll: true });
    if (document.activeElement !== field) return;
    restoreSelection();
    if (settle) cleanup();
  };
  const onFocus = (): void => {
    allowFocus = true;
    putBack(true);
  };
  const keepFocus = () => {
    if (done) return;
    if (allowFocus) putBack(false);
    if (!done && ++frames < 30) requestAnimationFrame(keepFocus);
  };
  window.addEventListener("focus", onFocus, { once: true });
  requestAnimationFrame(keepFocus);
  // If the frame was already focused (the + button inside the plugin), no focus event comes:
  // focus the field shortly after the host has had its message, while it still waits for a text editor.
  armTimer = window.setTimeout(() => {
    armTimer = undefined;
    if (done) return;
    allowFocus = true;
    putBack(false);
  }, 50);
  cleanupTimer = window.setTimeout(() => {
    if (!done) cleanup();
  }, 1200);
  void keyboard.call(nt.ui).then(
    () => {
      allowFocus = true;
      putBack(true);
    },
    () => {},
  );
}

function errorCode(error: unknown): string | undefined {
  return error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : undefined;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isFull(error: unknown): boolean {
  const message = errorMessage(error).toLowerCase();
  return message.includes("1 mb") || message.includes("storage") || message.includes("quota") || message.includes("full") || message.includes("存储") || message.includes("空间已满");
}

function scheduleWidgetCards(): void {
  const cards = (nt as { cards?: typeof nt.cards }).cards;
  if (!cards) return;
  if (cardTimer !== undefined) clearTimeout(cardTimer);
  cardTimer = window.setTimeout(() => {
    cardTimer = undefined;
    void syncWidgetCards();
  }, 350);
}

async function syncWidgetCards(): Promise<void> {
  const cards = (nt as { cards?: typeof nt.cards }).cards;
  if (!cards) return;
  if (cardBusy) {
    cardPending = true;
    return;
  }
  const wanted = { quick: buildWidgetCard(notes, tags, S), recent: null };
  const signature = JSON.stringify(wanted);
  if (signature === lastCardSignature) return;
  cardBusy = true;
  try {
    await cards.set(wanted);
    lastCardSignature = signature;
  } catch (error) {
    // Widget cards are a convenience: never interrupt writing for them.
    if (errorCode(error) === "too_fast") {
      window.setTimeout(() => void syncWidgetCards(), 5000);
    }
  } finally {
    cardBusy = false;
    if (cardPending) {
      cardPending = false;
      void syncWidgetCards();
    }
  }
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function tagOf(id: string | null): Tag | undefined {
  return id ? tags.find((tag) => tag.id === id) : undefined;
}

function editingNote(): Note | undefined {
  return editingId ? notes.find((note) => note.id === editingId) : undefined;
}

function sortedTags(): Tag[] {
  return [...tags];
}

function isListSort(value: unknown): value is ListSort {
  return value === "manual" || value === "updated" || value === "created" || value === "color";
}

/** Manual order, with notes that arrived without an entry shown first (newest first). */
function manualNoteCompare(a: Note, b: Note): number {
  const ai = noteOrder.indexOf(a.id);
  const bi = noteOrder.indexOf(b.id);
  if (ai === -1 && bi === -1) return b.updated - a.updated || b.created - a.created;
  if (ai === -1) return -1;
  if (bi === -1) return 1;
  return ai - bi;
}

function queueNoteOrderSave(): void {
  if (noteOrderSaving) {
    noteOrderPending = true;
    return;
  }
  const snapshot = [...noteOrder];
  noteOrderSaving = true;
  void saveNoteOrder(snapshot)
    .then(() => {
      if (JSON.stringify(noteOrder) === JSON.stringify(snapshot)) persistedNoteOrder = new Set(snapshot);
    })
    .catch((error) => {
      showToast(isFull(error) ? S.storageFull : S.saveFailed);
      void reload();
    })
    .finally(() => {
      noteOrderSaving = false;
      if (noteOrderPending) {
        noteOrderPending = false;
        queueNoteOrderSave();
      }
    });
}

/** The first save of a new note also records its place in manual order. */
function rememberNoteInOrder(noteId: string): void {
  if (persistedNoteOrder.has(noteId)) return;
  persistedNoteOrder.add(noteId);
  queueNoteOrderSave();
}

async function loadListUi(): Promise<void> {
  try {
    const stored = (await nt.device.storage.get(LIST_UI_KEY)) as Partial<ListUiState> | undefined;
    if (!stored || typeof stored !== "object") return;
    if (isListSort(stored.sort)) {
      sortMode = stored.sort;
      listUi.sort = stored.sort;
    }
    if (typeof stored.filter === "string" && stored.filter) {
      filter = stored.filter;
      listUi.filter = stored.filter;
    }
    if (typeof stored.scroll === "number" && Number.isFinite(stored.scroll) && stored.scroll > 0) {
      listUi.scroll = stored.scroll;
      pendingScroll = stored.scroll;
    }
  } catch {
    // Device-local UI state is only a convenience; a host or storage failure must not stop the page.
  }
}

function savedListFilter(): string {
  const saved = listUi.filter;
  if (saved === "all") return saved;
  if (saved === "none") return displayPrefs.showUntagged ? saved : "all";
  return saved && tagOf(saved) ? saved : "all";
}

function saveListUi(): void {
  if (view !== "list") return;
  listUi = {
    filter: filter === "all" || filter === "none" ? filter : tagOf(filter)?.id ?? "all",
    sort: sortMode,
    scroll: ui.scroller.scrollTop,
  };
  try {
    void nt.device.storage.set(LIST_UI_KEY, listUi).catch(() => {});
  } catch {
    // Older hosts may not have device storage; list state is only device-local convenience.
  }
}

function scheduleSaveListUi(): void {
  if (view !== "list") return;
  if (listUiTimer !== undefined) clearTimeout(listUiTimer);
  listUiTimer = window.setTimeout(() => {
    listUiTimer = undefined;
    saveListUi();
  }, 150);
}

function restoreListScroll(): void {
  if (pendingScroll === null) return;
  const top = pendingScroll;
  pendingScroll = null;
  requestAnimationFrame(() => {
    if (view === "list") ui.scroller.scrollTop = top;
  });
}

function selectFilter(next: string): void {
  filter = next;
  renderList();
  ui.scroller.scrollTop = 0;
  if (view === "list") saveListUi();
}

/** One level of NextTodo's back: the phone's back key, the title bar's back, Esc in a dialog. */
function registerBack(title: string | undefined, onBack: () => void): () => void {
  let active = true;
  const handler = () => {
    if (!active) return;
    active = false;
    onBack();
  };
  const off = title === undefined ? nt.ui.onBack(handler) : nt.ui.onBack(handler, { title });
  return () => {
    if (!active) return;
    active = false;
    off();
  };
}

function startSelecting(id?: string): void {
  if (editingId !== null || selecting) return;
  selecting = true;
  selectedIds = new Set(id ? [id] : []);
  if (!selectDrop) {
    selectDrop = registerBack(undefined, () => {
      selectDrop = null;
      stopSelectingInternal();
    });
  }
  render();
}

function stopSelectingInternal(): void {
  selecting = false;
  selectedIds = new Set();
  render();
}

function stopSelecting(): void {
  if (selectDrop) {
    const drop = selectDrop;
    selectDrop = null;
    drop();
  }
  stopSelectingInternal();
}

function toggleSelected(id: string): void {
  if (!selecting) return;
  if (selectedIds.has(id)) selectedIds.delete(id);
  else selectedIds.add(id);
  render();
}

/* --------------------------------------------------------------- rendering */

function applyStaticText(): void {
  document.title = S.title;
  ui.search.placeholder = S.search;
  ui.search.setAttribute("aria-label", S.search);
  ui.titleInput.placeholder = S.titlePlaceholder;
  ui.titleInput.setAttribute("aria-label", S.titleLabel);
  ui.titleInput.maxLength = MAX_TITLE;
  ui.tagsBtn.setAttribute("aria-label", S.tags);
  ui.tagsBtn.title = S.tags;
  ui.moreBtn.setAttribute("aria-label", S.more);
  ui.moreBtn.title = S.more;
  ui.fab.setAttribute("aria-label", S.newNote);
  ui.fab.title = S.newNote;
  ui.sheetClose.setAttribute("aria-label", S.close);
  ui.sheetClose.title = S.close;
  ui.addEntryLabel.textContent = S.addEntry;
  const labels: [HTMLButtonElement, string][] = [
    [ui.fmtCheckbox, S.fmtCheckbox],
    [ui.fmtBullet, S.fmtBullet],
    [ui.fmtNumbered, S.fmtNumbered],
    [ui.fmtOutdent, S.fmtOutdent],
    [ui.fmtIndent, S.fmtIndent],
    [ui.fmtUndo, S.fmtUndo],
    [ui.sortBtn, S.sortTitle],
  ];
  for (const [button, label] of labels) {
    button.setAttribute("aria-label", label);
    button.title = label;
  }
}

function renderHeader(): void {
  if (editingId !== null) {
    ui.app.dataset.view = noteMode === "edit" ? "note-edit" : "note-view";
    ui.selectBar.hidden = true;
    ui.searchRow.hidden = true;
    ui.titleInput.hidden = false;
    ui.sortBtn.hidden = true;
    ui.tagsBtn.hidden = true;
    ui.moreBtn.hidden = false;
    const note = editingNote();
    ui.pin.hidden = !note || note.deleted !== null || noteMode === "edit";
    ui.modeBtn.hidden = !note || note.deleted !== null;
    ui.titleInput.readOnly = !note || note.deleted !== null;
    if (note) {
      const pinned = note.pinned;
      ui.pin.classList.toggle("on", pinned);
      ui.pin.setAttribute("aria-pressed", String(pinned));
      ui.pin.setAttribute("aria-label", pinned ? S.unpin : S.pin);
      ui.pin.title = pinned ? S.unpin : S.pin;
      const iconOnly = displayPrefs.pinStyle === "icon";
      ui.pin.classList.toggle("icon-only", iconOnly);
      ui.pinLabel.hidden = iconOnly;
      ui.pinLabel.textContent = pinned ? S.pinnedOn : S.pin;
      const editing = noteMode === "edit";
      ui.modeIcon.setAttribute("name", editing ? "check" : "pencil");
      const modeLabel = editing ? S.done : S.edit;
      ui.modeBtn.setAttribute("aria-label", modeLabel);
      ui.modeBtn.title = modeLabel;
    }
    return;
  }
  ui.app.dataset.view = view;
  ui.selectBar.hidden = !selecting;
  if (selecting) {
    ui.searchRow.hidden = true;
    ui.titleInput.hidden = true;
    ui.sortBtn.hidden = true;
    ui.tagsBtn.hidden = true;
    ui.moreBtn.hidden = true;
    ui.pin.hidden = true;
    ui.modeBtn.hidden = true;
    return;
  }
  ui.searchRow.hidden = false;
  ui.titleInput.hidden = true;
  ui.sortBtn.hidden = view !== "list";
  ui.tagsBtn.hidden = view !== "list";
  ui.moreBtn.hidden = false;
  ui.pin.hidden = true;
  ui.modeBtn.hidden = true;
}

function compareNotes(a: Note, b: Note): number {
  if (sortMode === "manual") return manualNoteCompare(a, b);
  if (sortMode === "created") return b.created - a.created || b.updated - a.updated;
  if (sortMode === "color") {
    const rankA = colorOrder(tagOf(a.tag)?.color ?? null);
    const rankB = colorOrder(tagOf(b.tag)?.color ?? null);
    return rankA - rankB || b.updated - a.updated || b.created - a.created;
  }
  return b.updated - a.updated || b.created - a.created;
}

function visibleNotes(): Note[] {
  let list = notes.filter((note) => {
    if (!hasContent(note)) return false;
    if (view === "trash") return note.deleted !== null;
    if (view === "archive") return note.deleted === null && note.archived !== null;
    return note.deleted === null && note.archived === null;
  });
  if (view !== "trash" && filter !== "all") {
    if (filter === "none") list = list.filter((note) => note.tag === null);
    else list = list.filter((note) => note.tag === filter);
  }
  const needle = query.trim().toLowerCase();
  if (needle) {
    list = list.filter((note) => {
      if (note.title.toLowerCase().includes(needle)) return true;
      if (note.text.toLowerCase().includes(needle)) return true;
      const tag = tagOf(note.tag);
      return tag ? tag.name.toLowerCase().includes(needle) : false;
    });
  }
  if (view === "trash") list.sort((a, b) => (b.deleted ?? 0) - (a.deleted ?? 0));
  else if (view === "archive") list.sort((a, b) => (b.archived ?? 0) - (a.archived ?? 0));
  else list.sort((a, b) => Number(b.pinned) - Number(a.pinned) || compareNotes(a, b));
  return list;
}

function emptyText(): [string, string] {
  if (query.trim()) return [S.emptySearch, S.emptySearchSub];
  if (view === "trash") return [S.emptyTrash, S.emptySub];
  if (view === "archive") return [S.emptyArchive, S.emptySub];
  if (filter !== "all") return [S.emptyTag, S.emptySub];
  return [S.emptyNotes, S.emptyNotesSub];
}

function emptyIcon(): string {
  if (query.trim()) return "search";
  if (view === "trash") return "trash-2";
  return "file-text";
}

function makeChip(label: string, color: TagColor | null, active: boolean, onSelect: () => void, showDot = true, tint = false): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = active ? "chip on" : "chip";
  if (tint && color) {
    button.classList.add("tag-tint");
    paintColor(button, color);
  }
  button.setAttribute("aria-pressed", String(active));
  if (showDot) {
    const dot = document.createElement("span");
    dot.className = "dot";
    if (color) paintColor(dot, color);
    button.append(dot);
  }
  const text = document.createElement("span");
  text.textContent = label;
  button.append(text);
  button.addEventListener("click", onSelect);
  return button;
}

function makeAddChip(label: string, onSelect: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "chip add-chip";
  const glyph = document.createElement("nt-icon");
  glyph.setAttribute("name", "plus");
  glyph.setAttribute("size", "18");
  const text = document.createElement("span");
  text.textContent = label;
  button.append(glyph, text);
  button.addEventListener("click", onSelect);
  return button;
}

function makeTagChip(tag: Tag | null, label: string, onSelect: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "tag-chip";
  button.setAttribute("aria-label", tag ? S.tags : S.tags);
  if (tag) {
    button.classList.add("tag-tint");
    paintColor(button, tag.color);
  } else {
    button.classList.add("untagged");
  }
  const dot = document.createElement("span");
  dot.className = "dot";
  if (tag) paintColor(dot, tag.color);
  const text = document.createElement("span");
  text.className = "tag-chip-name";
  text.textContent = label;
  button.append(dot, text);
  button.addEventListener("click", onSelect);
  return button;
}

function makeDragHandle(className: string, label: string): HTMLButtonElement {
  const handle = document.createElement("button");
  handle.type = "button";
  handle.className = `icon-btn ${className}`;
  handle.setAttribute("aria-label", label);
  handle.title = label;
  handle.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 9 4-4 4 4"/><path d="m16 15-4 4-4-4"/></svg>';
  return handle;
}

function noteGroupBounds(list: Note[], index: number): [number, number] {
  const pinned = list[index]?.pinned === true;
  let min = 0;
  let max = list.length - 1;
  if (pinned) {
    for (let i = 0; i < list.length; i += 1) {
      if (!list[i].pinned) {
        max = i - 1;
        break;
      }
    }
  } else {
    for (let i = 0; i < list.length; i += 1) {
      if (!list[i].pinned) {
        min = i;
        break;
      }
    }
  }
  return [min, max];
}

/** Reorders the visible part of the manual list, leaving filtered-out notes where they are. */
function reorderVisibleNotes(visibleIds: string[], from: number, to: number, focusId?: string): void {
  if (from === to || from < 0 || to < 0 || from >= visibleIds.length || to >= visibleIds.length) return;
  const nextVisible = [...visibleIds];
  const [moved] = nextVisible.splice(from, 1);
  nextVisible.splice(to, 0, moved);
  const base = [...notes].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || manualNoteCompare(a, b),
  );
  const visibleSet = new Set(visibleIds);
  const slots: number[] = [];
  base.forEach((note, index) => {
    if (visibleSet.has(note.id)) slots.push(index);
  });
  if (slots.length !== nextVisible.length) return;
  const nextOrder = base.map((note) => note.id);
  slots.forEach((slot, index) => {
    nextOrder[slot] = nextVisible[index];
  });
  noteOrder = nextOrder;
  render();
  if (focusId) {
    requestAnimationFrame(() => {
      const cell = [...ui.grid.querySelectorAll<HTMLElement>(".note-cell")].find(
        (item) => item.dataset.id === focusId,
      );
      cell?.querySelector<HTMLButtonElement>(".note-drag-handle")?.focus({ preventScroll: true });
    });
  }
  queueNoteOrderSave();
}

function moveVisibleNote(index: number, delta: number, list: Note[]): void {
  const [min, max] = noteGroupBounds(list, index);
  const target = index + delta;
  if (target < min || target > max) return;
  const ids = list.map((note) => note.id);
  reorderVisibleNotes(ids, index, target, ids[index]);
}

/** Dragging the handle moves a card in the grid; the cards it passes slide aside. */
function attachNoteDragHandle(handle: HTMLButtonElement, cell: HTMLElement, index: number, list: Note[]): void {
  let scrollTimer: number | undefined;
  let pointerId: number | null = null;
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let startScrollTop = 0;
  let finalIndex = index;
  let order: HTMLElement[] = [];
  let tops: number[] = [];
  let lefts: number[] = [];
  let heights: number[] = [];
  let widths: number[] = [];
  const [minIndex, maxIndex] = noteGroupBounds(list, index);

  const stopAutoScroll = () => {
    if (scrollTimer !== undefined) {
      clearInterval(scrollTimer);
      scrollTimer = undefined;
    }
  };
  const layoutCells = () => {
    order = [...ui.grid.querySelectorAll<HTMLElement>(".note-cell")];
    tops = order.map((item) => item.offsetTop);
    lefts = order.map((item) => item.offsetLeft);
    heights = order.map((item) => item.offsetHeight);
    widths = order.map((item) => item.offsetWidth);
  };
  const updateDrag = () => {
    if (!dragging) return;
    const scrollDelta = ui.scroller.scrollTop - startScrollTop;
    cell.style.transform = `translate(${lastX - startX}px, ${lastY - startY + scrollDelta}px)`;
    const gridRect = ui.grid.getBoundingClientRect();
    const pointerX = lastX - gridRect.left;
    const pointerY = lastY - gridRect.top;
    let count = 0;
    for (let i = 0; i < order.length; i += 1) {
      if (i === index) continue;
      if (pointerY > tops[i] + heights[i]) count += 1;
      else if (pointerY >= tops[i] && pointerX > lefts[i] + widths[i] / 2) count += 1;
    }
    finalIndex = Math.min(maxIndex, Math.max(minIndex, count));
    const finalOrder: number[] = [];
    for (let i = 0; i < order.length; i += 1) if (i !== index) finalOrder.push(i);
    finalOrder.splice(finalIndex, 0, index);
    for (let pos = 0; pos < finalOrder.length; pos += 1) {
      const i = finalOrder[pos];
      if (i === index) continue;
      const dx = Math.round(lefts[pos] - lefts[i]);
      const dy = Math.round(tops[pos] - tops[i]);
      order[i].style.transform = dx === 0 && dy === 0 ? "" : `translate(${dx}px, ${dy}px)`;
    }
  };
  const autoScroll = () => {
    if (!dragging) return;
    const rect = ui.scroller.getBoundingClientRect();
    const edge = 56;
    const before = ui.scroller.scrollTop;
    if (lastY < rect.top + edge) ui.scroller.scrollTop -= 10;
    else if (lastY > rect.bottom - edge) ui.scroller.scrollTop += 10;
    if (ui.scroller.scrollTop !== before) updateDrag();
  };
  const startDrag = () => {
    if (dragging) return;
    layoutCells();
    dragging = true;
    startScrollTop = ui.scroller.scrollTop;
    cell.classList.add("dragging");
    handle.classList.add("on");
    if (nt.context.can.vibrate) void nt.device.vibrate(15).catch(() => {});
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== handle) active.blur();
    stopAutoScroll();
    scrollTimer = window.setInterval(autoScroll, 50);
    updateDrag();
  };
  const cleanup = (event?: PointerEvent) => {
    stopAutoScroll();
    if (event && pointerId !== null) {
      try {
        handle.releasePointerCapture(pointerId);
      } catch {
        // The browser may have released it already.
      }
    }
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onEnd);
    window.removeEventListener("pointercancel", onCancel);
    pointerId = null;
    dragging = false;
    handle.classList.remove("on");
    cell.classList.remove("dragging");
    for (const item of order) item.style.transform = "";
    order = [];
    tops = [];
    lefts = [];
    heights = [];
    widths = [];
  };
  const onMove = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    lastX = event.clientX;
    lastY = event.clientY;
    if (!dragging) {
      if (Math.abs(event.clientX - startX) < 2 && Math.abs(event.clientY - startY) < 2) return;
      event.preventDefault();
      startDrag();
      return;
    }
    event.preventDefault();
    updateDrag();
  };
  const onEnd = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    if (!dragging) {
      cleanup(event);
      return;
    }
    const target = finalIndex;
    cleanup(event);
    if (target !== index) {
      const ids = list.map((note) => note.id);
      reorderVisibleNotes(ids, index, target);
    }
  };
  const onCancel = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    cleanup(event);
  };
  handle.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    pointerId = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    lastX = event.clientX;
    lastY = event.clientY;
    startScrollTop = ui.scroller.scrollTop;
    finalIndex = index;
    dragging = false;
    order = [];
    tops = [];
    lefts = [];
    heights = [];
    widths = [];
    handle.setPointerCapture(event.pointerId);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onCancel);
  });
  handle.addEventListener("keydown", (event) => {
    if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();
      moveVisibleNote(index, -1, list);
    } else if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();
      moveVisibleNote(index, 1, list);
    }
  });
}

function renderChips(): void {
  const chips: HTMLElement[] = [];
  chips.push(makeChip(S.all, null, filter === "all", () => selectFilter("all"), false));
  for (const tag of sortedTags()) {
    chips.push(makeChip(tag.name, tag.color, filter === tag.id, () => selectFilter(tag.id), true, true));
  }
  if (displayPrefs.showUntagged) {
    chips.push(makeChip(S.untagged, null, filter === "none", () => selectFilter("none")));
  }
  chips.push(makeAddChip(S.tags, () => openTagSheet()));
  ui.chips.replaceChildren(...chips);
}

function noteCard(note: Note, index: number, list: Note[]): HTMLElement {
  const cell = document.createElement("div");
  cell.className = "note-cell";
  cell.dataset.id = note.id;
  const card = document.createElement("button");
  card.type = "button";
  card.className = "note-card";
  card.dataset.id = note.id;
  const tag = tagOf(note.tag);
  if (tag) paintColor(card, tag.color);
  const title = note.title.trim();
  const body = previewMarkdown(note.text, note.kind, {
    compactBullets: displayPrefs.compactBullets,
  });
  if (title) card.classList.add("has-title");

  if (title) {
    const titleEl = document.createElement("div");
    titleEl.className = "note-title";
    titleEl.textContent = title;
    card.append(titleEl);
  }

  if (body) {
    const text = document.createElement("nt-markdown");
    text.className = "note-text";
    text.setAttribute("text", body);
    card.append(text);
  }

  const foot = document.createElement("div");
  foot.className = "note-foot";
  const when = document.createElement("span");
  when.className = "note-when";
  when.textContent = formatWhen(note.updated, lang);
  foot.append(when);
  if (note.pinned && note.deleted === null) {
    const pin = document.createElement("span");
    pin.className = "pin-mark";
    if (displayPrefs.pinStyle === "icon") {
      pin.classList.add("icon-only");
      const glyph = document.createElement("nt-icon");
      glyph.setAttribute("name", "flag");
      glyph.setAttribute("size", "14");
      pin.append(glyph);
      pin.setAttribute("aria-label", S.pinnedOn);
      pin.title = S.pinnedOn;
    } else {
      pin.textContent = S.pin;
    }
    foot.append(pin);
  }
  if (tag) {
    const tagEl = document.createElement("span");
    tagEl.className = "note-tag";
    paintColor(tagEl, tag.color);
    const dot = document.createElement("span");
    dot.className = "dot";
    paintColor(dot, tag.color);
    const name = document.createElement("span");
    name.className = "note-tag-name";
    name.textContent = tag.name;
    tagEl.append(dot, name);
    foot.append(tagEl);
  }
  card.append(foot);

  const mark = document.createElement("span");
  mark.className = "select-mark";
  const markIcon = document.createElement("nt-icon");
  markIcon.setAttribute("name", "check");
  markIcon.setAttribute("size", "16");
  mark.append(markIcon);
  card.append(mark);
  if (selecting) {
    card.classList.add("selecting");
    if (selectedIds.has(note.id)) card.classList.add("selected");
  }

  card.addEventListener("click", () => {
    if (Date.now() < suppressCardClickUntil) {
      suppressCardClickUntil = 0;
      return;
    }
    if (selecting) {
      toggleSelected(note.id);
      return;
    }
    openEditor(note.id, false);
  });
  if (!selecting) {
    let pressTimer: number | undefined;
    let startX = 0;
    let startY = 0;
    const clearPress = () => {
      if (pressTimer !== undefined) {
        clearTimeout(pressTimer);
        pressTimer = undefined;
      }
    };
    card.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      startX = event.clientX;
      startY = event.clientY;
      clearPress();
      pressTimer = window.setTimeout(() => {
        pressTimer = undefined;
        suppressCardClickUntil = Date.now() + 800;
        startSelecting(note.id);
        if (nt.context.can.vibrate) void nt.device.vibrate(15).catch(() => {});
      }, 500);
    });
    card.addEventListener("pointermove", (event) => {
      if (Math.abs(event.clientX - startX) > 12 || Math.abs(event.clientY - startY) > 12) clearPress();
    });
    card.addEventListener("pointerup", clearPress);
    card.addEventListener("pointercancel", clearPress);
    card.addEventListener("pointerleave", clearPress);
    card.addEventListener("contextmenu", (event) => event.preventDefault());
  }
  cell.append(card);
  if (view === "list" && sortMode === "manual" && !selecting) {
    cell.classList.add("manual");
    const handle = makeDragHandle("note-drag-handle", S.dragNote);
    attachNoteDragHandle(handle, cell, index, list);
    cell.append(handle);
  }
  return cell;
}

function renderList(): void {
  if (filter !== "all" && filter !== "none" && !tagOf(filter)) filter = "all";
  if (filter === "none" && !displayPrefs.showUntagged) {
    filter = "all";
    if (view === "list") listUi.filter = "all";
  }
  renderChips();
  const list = visibleNotes();
  if (selecting) {
    const visibleIds = new Set(list.map((note) => note.id));
    for (const id of [...selectedIds]) if (!visibleIds.has(id)) selectedIds.delete(id);
  }
  ui.grid.replaceChildren(...list.map((note, index) => noteCard(note, index, list)));
  ui.grid.hidden = list.length === 0;
  ui.empty.hidden = list.length > 0;
  updateSelectionUi(list);
  if (list.length === 0) {
    const [title, sub] = emptyText();
    const empty = document.createElement("nt-empty");
    empty.setAttribute("icon", emptyIcon());
    empty.textContent = title;
    if (sub) {
      const subEl = document.createElement("span");
      subEl.slot = "sub";
      subEl.textContent = sub;
      empty.append(subEl);
    }
    ui.empty.replaceChildren(empty);
  } else {
    ui.empty.replaceChildren();
  }
}

function updateSelectionUi(list: Note[]): void {
  if (!selecting) return;
  const count = selectedIds.size;
  ui.selectCount.textContent = fmt(S.selectedCount, { n: count });
  const allSelected = list.length > 0 && list.every((note) => selectedIds.has(note.id));
  ui.selectAll.textContent = allSelected ? S.selectNone : S.selectAll;
  ui.selectAll.disabled = list.length === 0;
  for (const button of [ui.selectPin, ui.selectTag, ui.selectShare, ui.selectArchive, ui.selectDelete]) {
    button.disabled = count === 0;
  }
  const chosen = list.filter((note) => selectedIds.has(note.id));
  const allPinned = chosen.length > 0 && chosen.every((note) => note.pinned);
  ui.selectPinLabel.textContent = allPinned ? S.unpin : S.pin;
  ui.selectTagLabel.textContent = S.tags;
  ui.selectShareLabel.textContent = S.share;
  ui.selectPin.hidden = view !== "list";
  ui.selectTag.hidden = view === "trash";
  ui.selectShare.hidden = view === "trash" || nt.context.can.share === false;
  if (view === "trash") {
    ui.selectArchiveIcon.setAttribute("name", "rotate-ccw");
    ui.selectArchiveLabel.textContent = S.restore;
  } else if (view === "archive") {
    ui.selectArchiveIcon.setAttribute("name", "rotate-ccw");
    ui.selectArchiveLabel.textContent = S.unarchive;
  } else {
    ui.selectArchiveIcon.setAttribute("name", "folder");
    ui.selectArchiveLabel.textContent = S.archive;
  }
  ui.selectDeleteLabel.textContent = view === "trash" ? S.deletePermanently : S.delete;
}

function updateCount(): void {
  const note = editingNote();
  if (!note) return;
  ui.count.textContent = fmt(S.chars, { n: note.text.length });
  const created = formatWhen(note.created, lang);
  ui.created.textContent = created ? `${S.createdLabel} ${created}` : "";
  ui.footSep.hidden = !created;
}

function setStatus(text: string): void {
  ui.status.textContent = text;
}

function renderNote(): void {
  const note = editingNote();
  if (!note) return;
  const readOnly = note.deleted !== null;
  const editing = noteMode === "edit" && !readOnly;
  ui.addEntry.hidden = note.kind === "text";
  ui.titleInput.readOnly = readOnly;
  ui.tagPicker.hidden = readOnly || editing;
  if (!readOnly && !editing) {
    const current = tagOf(note.tag) ?? null;
    ui.tagPicker.replaceChildren(
      makeTagChip(current, current ? current.name : S.untagged, () => {
        openTagPicker((picked) => {
          setNoteTag(picked?.id ?? null);
        }, S.untagged, current?.id ?? null);
      }),
    );
  } else {
    ui.tagPicker.replaceChildren();
  }
  ui.noteMeta.hidden = editing;
  ui.editorFoot.hidden = editing;
  if (!editing) {
    ui.metaLeft.textContent = "";
    ui.metaTime.textContent = formatWhen(note.updated, lang);
    ui.entriesView.hidden = false;
    ui.entriesEdit.hidden = true;
    ui.formatBar.hidden = true;
    renderEntriesView(readOnly, note.kind);
  } else {
    ui.metaLeft.textContent = S.editingNow;
    ui.metaTime.textContent = formatWhen(note.updated, lang);
    ui.entriesView.hidden = true;
    ui.entriesEdit.hidden = false;
    ui.formatBar.hidden = false;
    renderEntriesEdit(note.kind);
  }
  ui.fmtUndo.disabled = undoStack.length === 0;
  updateCount();
}

function renderEntriesView(readOnly: boolean, kind: NoteKind): void {
  if (kind === "text") {
    const text = entries[0] ?? "";
    if (text.trim() === "") {
      const empty = document.createElement("p");
      empty.className = "entries-empty";
      empty.textContent = S.noText;
      ui.entriesView.replaceChildren(empty);
      return;
    }
    const markdown = document.createElement("nt-markdown");
    markdown.className = "text-body";
    const displayText = displayPrefs.compactBullets ? compactUnordered(text) : text;
    markdown.setAttribute("text", displayText);
    if (!readOnly) markdown.setAttribute("checkable", "");
    markdown.addEventListener("change", (event) => {
      const detail = (event as CustomEvent<{ text?: string }>).detail;
      const next = typeof detail?.text === "string" ? detail.text : "";
      if (!next || next === displayText) return;
      const merged = displayPrefs.compactBullets ? mergeCheckboxChange(entries[0] ?? "", next) : next;
      if (!merged || merged === entries[0]) return;
      pushUndo({ entries: [...entries], index: 0, start: 0, end: 0 });
      entries[0] = merged;
      syncEntriesToNote();
      updateCount();
      scheduleSave();
    });
    ui.entriesView.replaceChildren(markdown);
    return;
  }
  if (entries.length === 0) {
    const empty = document.createElement("p");
    empty.className = "entries-empty";
    empty.textContent = S.noEntries;
    ui.entriesView.replaceChildren(empty);
    return;
  }
  const rows = entries.map((entry, index) => {
    const row = document.createElement("div");
    row.className = "entry";
    const body = document.createElement("div");
    body.className = "entry-body";
    const markdown = document.createElement("nt-markdown");
    const displayEntry = displayPrefs.compactBullets ? compactUnordered(entry) : entry;
    markdown.setAttribute("text", displayEntry);
    if (!readOnly) markdown.setAttribute("checkable", "");
    markdown.addEventListener("change", (event) => {
      const detail = (event as CustomEvent<{ text?: string }>).detail;
      const text = typeof detail?.text === "string" ? detail.text : "";
      if (!text || text === displayEntry) return;
      const nextEntry = displayPrefs.compactBullets ? mergeCheckboxChange(entries[index], text) : text;
      if (!nextEntry || nextEntry === entries[index]) return;
      pushUndo({ entries: [...entries], index, start: 0, end: 0 });
      entries[index] = nextEntry;
      syncEntriesToNote();
      updateCount();
      scheduleSave();
    });
    body.append(markdown);
    const menu = document.createElement("button");
    menu.type = "button";
    menu.className = "icon-btn entry-menu";
    menu.setAttribute("aria-label", S.entryActions);
    menu.title = S.entryActions;
    menu.innerHTML =
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg>';
    menu.addEventListener("click", () => void openEntryMenu(index, menu, readOnly));
    row.append(body, menu);
    return row;
  });
  ui.entriesView.replaceChildren(...rows);
}

function renderEntriesEdit(kind: NoteKind): void {
  const list = ui.entriesEditList;
  if (kind === "text") {
    if (entries.length !== 1) entries = [entries.join("\n")];
    if (editDomDirty || !list.querySelector(".text-edit")) {
      list.replaceChildren(createTextEditRow(entries[0] ?? ""));
      editDomDirty = false;
    } else {
      const input = list.querySelector<HTMLTextAreaElement>(".text-edit .entry-input");
      if (input && input.value !== (entries[0] ?? "")) input.value = entries[0] ?? "";
    }
  } else {
    if (entries.length === 0) entries = [""];
    if (editDomDirty || list.children.length !== entries.length) {
      list.replaceChildren(...entries.map((entry, index) => createEntryEditRow(entry, index)));
      editDomDirty = false;
    } else {
      for (const input of list.querySelectorAll<HTMLTextAreaElement>(".entry-input")) {
        const index = Number(input.dataset.index);
        if (entries[index] !== undefined && input.value !== entries[index]) input.value = entries[index];
      }
    }
  }
  for (const input of list.querySelectorAll<HTMLTextAreaElement>(".entry-input")) autoGrow(input);
  if (pendingFocus) {
    const focus = pendingFocus;
    pendingFocus = null;
    const input = entryInput(focus.index);
    if (input) {
      input.focus({ preventScroll: true });
      const max = input.value.length;
      input.setSelectionRange(Math.min(focus.start, max), Math.min(focus.end, max));
    }
  }
}

function render(): void {
  renderHeader();
  renderList();
  ui.chips.hidden = selecting;
  ui.selectActions.hidden = !selecting;
  if (editingId !== null) {
    renderNote();
    ui.listView.hidden = true;
    ui.editorView.hidden = false;
    ui.fab.hidden = true;
  } else {
    ui.listView.hidden = false;
    ui.editorView.hidden = true;
    ui.fab.hidden = view !== "list" || selecting;
  }
  // While a note is being edited, its autosave should not spend the write budget on widget cards.
  if (editingId === null) scheduleWidgetCards();
}

/* -------------------------------------------------------------- note editor */

function openEditor(id: string, fresh = false): void {
  const note = notes.find((item) => item.id === id);
  if (!note) return;
  closeSheet();
  editingId = id;
  isNewNote = fresh;
  dirty = false;
  noteMode = fresh && note.deleted === null ? "edit" : "view";
  entries = note.kind === "text" ? [note.text] : splitEntries(note.text);
  if (noteMode === "edit" && entries.length === 0) entries = [""];
  activeEntry = 0;
  editDomDirty = true;
  pendingFocus = noteMode === "edit" && !fresh ? { index: 0, start: entries[0].length, end: entries[0].length } : null;
  clearUndo();
  if (saveTimer !== undefined) {
    clearTimeout(saveTimer);
    saveTimer = undefined;
  }
  if (retryTimer !== undefined) {
    clearTimeout(retryTimer);
    retryTimer = undefined;
  }
  ui.titleInput.value = note.title;
  ui.editorView.hidden = false;
  ui.listView.hidden = true;
  ui.fab.hidden = true;
  ui.overlay.hidden = true;
  setStatus(note.deleted === null && (savedOnce.has(note.id) || hasContent(note)) ? S.saved : "");
  editorDrop = registerBack(undefined, () => {
    editorDrop = null;
    closeEditorInternal(true);
  });
  if (noteMode === "edit") {
    editLayerDrop = registerBack(S.editNote, () => {
      editLayerDrop = null;
      exitEditMode(true);
    });
  }
  render();
  if (fresh && noteMode === "edit") {
    const active = document.activeElement;
    const field =
      entryInput(activeEntry) ??
      (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement ? active : ui.titleInput);
    requestKeyboard(field);
  }
  if (note.deleted === null) {
    requestAnimationFrame(() => {
      if (editingId !== id) return;
      ui.tagPicker.querySelector<HTMLElement>(".chip.on")?.scrollIntoView({ inline: "center", block: "nearest" });
    });
  }
}

function closeEditorInternal(persist = true): void {
  if (editingId === null) return;
  const id = editingId;
  const note = notes.find((item) => item.id === id);
  if (note) note.text = textFromEntries(note.kind, entries);
  closeSheet();
  if (saveTimer !== undefined) {
    clearTimeout(saveTimer);
    saveTimer = undefined;
  }
  if (retryTimer !== undefined) {
    clearTimeout(retryTimer);
    retryTimer = undefined;
  }
  if (editLayerDrop) {
    const drop = editLayerDrop;
    editLayerDrop = null;
    drop();
  }
  if (editorDrop) {
    const drop = editorDrop;
    editorDrop = null;
    drop();
  }
  if (note && persist && note.deleted === null) {
    if (!hasContent(note)) {
      notes = notes.filter((item) => item.id !== note.id);
      if (savedOnce.has(note.id)) {
        savedOnce.delete(note.id);
        void removeNote(note.id).catch(() => showToast(S.saveFailed));
      }
    } else if (dirty) {
      note.updated = Date.now();
      note.tag = note.tag && tagOf(note.tag) ? note.tag : null;
      note.title = note.title.slice(0, MAX_TITLE);
      void saveInBackground({ ...note, title: note.title.trim() });
    }
  } else if (note && !persist) {
    if (isNewNote && !hasContent(note) && !savedOnce.has(note.id)) {
      notes = notes.filter((item) => item.id !== note.id);
    }
  }
  editingId = null;
  isNewNote = false;
  dirty = false;
  noteMode = "view";
  entries = [];
  activeEntry = 0;
  editDomDirty = true;
  pendingFocus = null;
  clearUndo();
  ui.editorView.hidden = true;
  ui.listView.hidden = false;
  render();
}

function splitEntries(text: string): string[] {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "")
    .map((line) => line.replace(/\s+$/, ""));
}

function joinEntries(list: string[]): string {
  return list
    .filter((line) => line.trim() !== "")
    .map((line) => line.replace(/\s+$/, ""))
    .join("\n");
}

function textFromEntries(kind: NoteKind, list: string[]): string {
  return kind === "text" ? (list[0] ?? "") : joinEntries(list);
}

function syncEntriesToNote(): void {
  const note = editingNote();
  if (note) note.text = textFromEntries(note.kind, entries);
}

function entryInput(index: number): HTMLTextAreaElement | null {
  return ui.entriesEditList.querySelector<HTMLTextAreaElement>(`.entry-input[data-index="${index}"]`);
}

function activeInput(): HTMLTextAreaElement | null {
  return entryInput(activeEntry) ?? entryInput(0);
}

function autoGrow(input: HTMLTextAreaElement): void {
  input.style.height = "auto";
  input.style.height = `${input.scrollHeight}px`;
}

function createEntryEditRow(entry: string, index: number): HTMLElement {
  const row = document.createElement("div");
  row.className = "entry-edit";
  row.dataset.originalIndex = String(index);
  const handle = document.createElement("button");
  handle.type = "button";
  handle.className = "icon-btn entry-handle";
  handle.setAttribute("aria-label", S.dragHandle);
  handle.title = S.dragHandle;
  handle.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 9 4-4 4 4"/><path d="m16 15-4 4-4-4"/></svg>';
  attachDragHandle(handle, row, index);
  const input = document.createElement("textarea");
  input.className = "entry-input";
  input.dataset.index = String(index);
  input.rows = 1;
  input.maxLength = MAX_TEXT;
  input.spellcheck = false;
  input.placeholder = S.placeholder;
  input.setAttribute("aria-label", S.editNote);
  input.value = entry;
  input.addEventListener("input", () => {
    if (entries[index] === undefined) return;
      if (!programmaticInput) rememberTypingUndo(index, input.selectionStart ?? input.value.length, input.selectionEnd ?? input.value.length);
    entries[index] = input.value;
    autoGrow(input);
    syncEntriesToNote();
    updateCount();
    scheduleSave();
  });
  input.addEventListener("focus", () => {
    activeEntry = index;
    window.setTimeout(() => {
      if (document.activeElement === input) input.scrollIntoView({ block: "nearest" });
    }, 250);
  });
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    lastEntryEnterAt = Date.now();
    enterFromEntry(index, !event.shiftKey);
  });
  input.addEventListener("beforeinput", (event) => {
    if (event.inputType !== "insertLineBreak" && event.inputType !== "insertParagraph") return;
    if (Date.now() - lastEntryEnterAt < 120) {
      event.preventDefault();
      return;
    }
    if (event.isComposing) return;
    event.preventDefault();
    enterFromEntry(index, true);
  });
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "icon-btn entry-delete";
  remove.setAttribute("aria-label", S.deleteEntry);
  remove.title = S.deleteEntry;
  const glyph = document.createElement("nt-icon");
  glyph.setAttribute("name", "x");
  glyph.setAttribute("size", "20");
  remove.append(glyph);
  remove.addEventListener("click", () => deleteEntry(index));
  row.append(handle, input, remove);
  return row;
}

/** The list marker at the start of `line` in a free note: checkbox, bullet or numbered. */
function textListPrefix(line: string): { kind: "checkbox" | "bullet" | "numbered"; prefix: string; content: string; next: string } | null {
  const checkbox = line.match(/^(\s*)([-*+])\s\[[ xX]\]\s(.*)$/);
  if (checkbox) {
    return { kind: "checkbox", prefix: `${checkbox[1]}${checkbox[2]} `, content: checkbox[3], next: `${checkbox[1]}${checkbox[2]} [ ] ` };
  }
  const bullet = line.match(/^(\s*)([-*+])\s(.*)$/);
  if (bullet) {
    return { kind: "bullet", prefix: `${bullet[1]}${bullet[2]} `, content: bullet[3], next: `${bullet[1]}${bullet[2]} ` };
  }
  const numbered = line.match(/^(\s*)(\d+)\.\s(.*)$/);
  if (numbered) {
    return { kind: "numbered", prefix: `${numbered[1]}${numbered[2]}. `, content: numbered[3], next: `${numbered[1]}${Number(numbered[2]) + 1}. ` };
  }
  return null;
}

/** Applies a programmatic edit to a free note's textarea, as one undo step. */
function commitTextEdit(input: HTMLTextAreaElement, nextValue: string, caret: number, undoStart: number, undoEnd: number): void {
  pushUndo({ entries: [...entries], index: 0, start: undoStart, end: undoEnd });
  typingUndoIndex = -1;
  typingUndoAt = 0;
  entries[0] = nextValue;
  input.value = nextValue;
  autoGrow(input);
  input.setSelectionRange(caret, caret);
  syncEntriesToNote();
  updateCount();
  scheduleSave();
}

/** Shift+Enter in a free note: a plain line break, without continuing a list marker. */
function newlineFromText(input: HTMLTextAreaElement): void {
  const note = editingNote();
  if (!note || note.deleted !== null || noteMode !== "edit") return;
  const value = input.value;
  const start = input.selectionStart ?? value.length;
  const end = input.selectionEnd ?? value.length;
  commitTextEdit(input, value.slice(0, start) + "\n" + value.slice(end), start + 1, start, end);
}

/** Enter in a free note's list line continues the marker (as in an entry note); an empty item leaves the list. */
function enterFromText(input: HTMLTextAreaElement): boolean {
  const note = editingNote();
  if (!note || note.deleted !== null || noteMode !== "edit") return false;
  const value = input.value;
  const start = input.selectionStart ?? value.length;
  const end = input.selectionEnd ?? value.length;
  if (start !== end) return false;
  const lineStart = value.lastIndexOf("\n", start - 1) + 1;
  let lineEnd = value.indexOf("\n", start);
  if (lineEnd < 0) lineEnd = value.length;
  const line = value.slice(lineStart, lineEnd);
  const list = textListPrefix(line);
  if (!list) return false;
  const cursor = start - lineStart;
  if (cursor < list.prefix.length) return false;
  let nextValue: string;
  let caret: number;
  if (list.content.trim() === "" && start >= lineEnd) {
    nextValue = value.slice(0, lineStart) + value.slice(lineEnd);
    caret = lineStart;
  } else {
    const rest = value.slice(start, lineEnd).replace(/^[ \t]+/, "");
    nextValue = value.slice(0, start) + "\n" + list.next + rest + value.slice(lineEnd);
    caret = start + 1 + list.next.length;
  }
  commitTextEdit(input, nextValue, caret, start, end);
  return true;
}

function createTextEditRow(entry: string): HTMLElement {
  const row = document.createElement("div");
  row.className = "entry-edit text-edit";
  const input = document.createElement("textarea");
  input.className = "entry-input text-input";
  input.dataset.index = "0";
  input.rows = 4;
  input.maxLength = MAX_TEXT;
  input.spellcheck = false;
  input.placeholder = S.placeholder;
  input.setAttribute("aria-label", S.editNote);
  input.value = entry;
  input.addEventListener("input", () => {
    if (!programmaticInput) rememberTypingUndo(0, input.selectionStart ?? input.value.length, input.selectionEnd ?? input.value.length);
    entries[0] = input.value;
    autoGrow(input);
    syncEntriesToNote();
    updateCount();
    scheduleSave();
  });
  input.addEventListener("focus", () => {
    activeEntry = 0;
  });
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing) return;
    if (event.shiftKey) {
      event.preventDefault();
      newlineFromText(input);
      lastTextEnterAt = Date.now();
      return;
    }
    if (!enterFromText(input)) return;
    event.preventDefault();
    lastTextEnterAt = Date.now();
  });
  input.addEventListener("beforeinput", (event) => {
    if (event.inputType !== "insertLineBreak" && event.inputType !== "insertParagraph") return;
    if (Date.now() - lastTextEnterAt < 120) {
      event.preventDefault();
      return;
    }
    if (event.isComposing) return;
    if (enterFromText(input)) event.preventDefault();
  });
  row.append(input);
  return row;
}

/** Dragging the handle moves the row with the finger; the other rows slide aside. No hold delay. */
function attachDragHandle(handle: HTMLButtonElement, row: HTMLElement, index: number): void {
  let scrollTimer: number | undefined;
  let pointerId: number | null = null;
  let dragging = false;
  let startY = 0;
  let lastY = 0;
  let startScrollTop = 0;
  let finalIndex = index;
  let order: HTMLElement[] = [];
  let tops: number[] = [];
  let heights: number[] = [];

  const stopAutoScroll = () => {
    if (scrollTimer !== undefined) {
      clearInterval(scrollTimer);
      scrollTimer = undefined;
    }
  };
  const layoutRows = () => {
    order = [...ui.entriesEditList.querySelectorAll<HTMLElement>(".entry-edit")];
    tops = order.map((item) => item.offsetTop);
    heights = order.map((item) => item.offsetHeight);
  };
  const updateDrag = () => {
    if (!dragging) return;
    const scroller = ui.entriesEdit;
    const scrollDelta = scroller.scrollTop - startScrollTop;
    row.style.transform = `translateY(${lastY - startY + scrollDelta}px)`;
    const pointerY = lastY - ui.entriesEditList.getBoundingClientRect().top;
    let count = 0;
    for (let i = 0; i < order.length; i += 1) {
      if (i === index) continue;
      if (pointerY > tops[i] + heights[i] / 2) count += 1;
      else break;
    }
    finalIndex = count;
    const finalOrder: number[] = [];
    for (let i = 0; i < order.length; i += 1) if (i !== index) finalOrder.push(i);
    finalOrder.splice(finalIndex, 0, index);
    let running = 0;
    for (const i of finalOrder) {
      if (i !== index) {
        const shift = Math.round(running - tops[i]);
        order[i].style.transform = shift === 0 ? "" : `translateY(${shift}px)`;
      }
      running += heights[i];
    }
  };
  const autoScroll = () => {
    if (!dragging) return;
    const scroller = ui.entriesEdit;
    const rect = scroller.getBoundingClientRect();
    const edge = 48;
    const before = scroller.scrollTop;
    if (lastY < rect.top + edge) scroller.scrollTop -= 10;
    else if (lastY > rect.bottom - edge) scroller.scrollTop += 10;
    if (scroller.scrollTop !== before) updateDrag();
  };
  const startDrag = () => {
    if (dragging) return;
    layoutRows();
    dragging = true;
    startScrollTop = ui.entriesEdit.scrollTop;
    row.classList.add("dragging");
    handle.classList.add("on");
    if (nt.context.can.vibrate) void nt.device.vibrate(15).catch(() => {});
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== handle) active.blur();
    stopAutoScroll();
    scrollTimer = window.setInterval(autoScroll, 50);
    updateDrag();
  };
  const cleanup = (event?: PointerEvent) => {
    stopAutoScroll();
    if (event && pointerId !== null) {
      try {
        handle.releasePointerCapture(pointerId);
      } catch {
        // The browser may have released it already.
      }
    }
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onEnd);
    window.removeEventListener("pointercancel", onCancel);
    pointerId = null;
    dragging = false;
    handle.classList.remove("on");
    row.classList.remove("dragging");
    for (const item of order) item.style.transform = "";
    order = [];
    tops = [];
    heights = [];
  };
  const onMove = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    lastY = event.clientY;
    if (!dragging) {
      if (Math.abs(event.clientY - startY) < 2) return;
      event.preventDefault();
      startDrag();
      return;
    }
    event.preventDefault();
    updateDrag();
  };
  const onEnd = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    if (!dragging) {
      cleanup(event);
      return;
    }
    const target = finalIndex;
    const note = editingNote();
    const moved = target !== index && note !== undefined && note.deleted === null;
    if (moved && note) {
      const [item] = entries.splice(index, 1);
      entries.splice(target, 0, item);
      syncEntriesToNote();
      note.updated = Date.now();
      activeEntry = target;
    }
    cleanup(event);
    editDomDirty = true;
    pendingFocus = null;
    render();
    if (moved && note) void saveNoteNow(note);
  };
  const onCancel = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    cleanup(event);
    editDomDirty = true;
    render();
  };
  handle.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    pointerId = event.pointerId;
    startY = event.clientY;
    lastY = event.clientY;
    startScrollTop = ui.entriesEdit.scrollTop;
    finalIndex = index;
    dragging = false;
    order = [];
    tops = [];
    heights = [];
    handle.setPointerCapture(event.pointerId);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onCancel);
  });
  handle.addEventListener("keydown", (event) => {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      moveEntry(index, -1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      moveEntry(index, 1);
    }
  });
}
function enterFromEntry(index: number, continuePrefix: boolean): void {
  const note = editingNote();
  if (!note || note.deleted !== null || noteMode !== "edit") return;
  const input = entryInput(index);
  if (!input) return;
  typingUndoIndex = -1;
  typingUndoAt = 0;
  const value = input.value;
  const start = input.selectionStart ?? value.length;
  const end = input.selectionEnd ?? value.length;
  const before = value.slice(0, start);
  const after = value.slice(end);
  let newEntry = after;
  if (continuePrefix) {
    const checkbox = value.match(/^(\s*)([-*+])\s\[[ xX]\]\s(.*)$/);
    const bullet = checkbox ? null : value.match(/^(\s*)([-*+])\s(.*)$/);
    const numbered = checkbox || bullet ? null : value.match(/^(\s*)(\d+)\.\s(.*)$/);
    if (checkbox || bullet || numbered) {
      const content = checkbox ? checkbox[3] : bullet ? bullet[3] : numbered![3];
      const prefixLength = value.length - content.length;
      if (start >= prefixLength) {
        if (content.trim() === "" && start >= value.length) {
          entries[index] = "";
          syncEntriesToNote();
          scheduleSave();
          editDomDirty = true;
          activeEntry = index;
          pendingFocus = { index, start: 0, end: 0 };
          render();
          return;
        }
        const rest = after.replace(/^[ \t]+/, "");
        if (checkbox) newEntry = `${checkbox[1]}${checkbox[2]} [ ] ${rest}`;
        else if (bullet) newEntry = `${bullet[1]}${bullet[2]} ${rest}`;
        else newEntry = `${numbered![1]}${Number(numbered![2]) + 1}. ${rest}`;
      }
    }
  }
  entries[index] = before;
  entries.splice(index + 1, 0, newEntry);
  syncEntriesToNote();
  scheduleSave();
  editDomDirty = true;
  activeEntry = index + 1;
  pendingFocus = { index: index + 1, start: newEntry.length, end: newEntry.length };
  render();
}

function addEntry(): void {
  const note = editingNote();
  if (!note || note.deleted !== null || noteMode !== "edit") return;
  typingUndoIndex = -1;
  typingUndoAt = 0;
  entries.unshift("");
  activeEntry = 0;
  pendingFocus = { index: 0, start: 0, end: 0 };
  editDomDirty = true;
  syncEntriesToNote();
  scheduleSave();
  render();
}

function deleteEntry(index: number): void {
  const note = editingNote();
  if (!note || note.deleted !== null || index < 0 || index >= entries.length) return;
  typingUndoIndex = -1;
  typingUndoAt = 0;
  entries.splice(index, 1);
  if (noteMode === "edit" && entries.length === 0) entries = [""];
  syncEntriesToNote();
  note.updated = Date.now();
  if (!hasContent(note)) {
    closeEditorInternal(true);
    return;
  }
  if (noteMode === "edit") {
    activeEntry = Math.max(0, Math.min(index, entries.length - 1));
    pendingFocus = { index: activeEntry, start: entries[activeEntry].length, end: entries[activeEntry].length };
    editDomDirty = true;
  }
  render();
  void saveNoteNow(note);
}

function moveEntry(index: number, delta: number): void {
  const note = editingNote();
  if (!note || note.deleted !== null) return;
  typingUndoIndex = -1;
  typingUndoAt = 0;
  const target = index + delta;
  if (target < 0 || target >= entries.length) return;
  const [item] = entries.splice(index, 1);
  entries.splice(target, 0, item);
  syncEntriesToNote();
  note.updated = Date.now();
  if (noteMode === "edit") {
    activeEntry = target;
    pendingFocus = { index: target, start: entries[target].length, end: entries[target].length };
    editDomDirty = true;
  }
  render();
  void saveNoteNow(note);
}

async function openEntryMenu(index: number, anchor: Element, readOnly: boolean): Promise<void> {
  if (index < 0 || index >= entries.length) return;
  const options: { value: string; label: string }[] = [];
  if (!readOnly) options.push({ value: "edit", label: S.edit });
  options.push({ value: "copy", label: S.copyText });
  if (!readOnly) options.push({ value: "delete", label: S.delete });
  const choice = await nt.ui.choose(options, { at: anchor });
  if (!choice) return;
  if (choice === "edit") enterEditMode(index);
  else if (choice === "copy") {
    nt.device.copy(entries[index]).then(() => showToast(S.copied)).catch(() => showToast(S.copyFailed));
  } else if (choice === "delete") deleteEntry(index);
}

function enterEditMode(focusIndex: number | null = null): void {
  const note = editingNote();
  if (!note || note.deleted !== null || noteMode === "edit") return;
  closeSheet();
  noteMode = "edit";
  entries = note.kind === "text" ? [note.text] : splitEntries(note.text);
  if (entries.length === 0) entries = [""];
  activeEntry = focusIndex === null ? 0 : Math.max(0, Math.min(focusIndex, entries.length - 1));
  editDomDirty = true;
  clearUndo();
  pendingFocus = focusIndex === null ? null : { index: activeEntry, start: entries[activeEntry].length, end: entries[activeEntry].length };
  if (!editLayerDrop) {
    editLayerDrop = registerBack(S.editNote, () => {
      editLayerDrop = null;
      exitEditMode(true);
    });
  }
  render();
}

function exitEditMode(viaBack = false): void {
  const note = editingNote();
  if (!note) return;
  if (editLayerDrop) {
    const drop = editLayerDrop;
    editLayerDrop = null;
    if (!viaBack) drop();
  }
  entries = note.kind === "text" ? [entries[0] ?? ""] : splitEntries(joinEntries(entries));
  syncEntriesToNote();
  noteMode = "view";
  activeEntry = 0;
  pendingFocus = null;
  editDomDirty = true;
  clearUndo();
  if (!hasContent(note)) {
    closeEditorInternal(true);
    return;
  }
  if (dirty) void persistEditing();
  render();
}

function refreshNoteBackLayers(): void {
  if (editingId === null || sheetBuilder !== null) return;
  if (editLayerDrop) {
    const drop = editLayerDrop;
    editLayerDrop = null;
    drop();
  }
  if (editorDrop) {
    const drop = editorDrop;
    editorDrop = null;
    drop();
  }
  editorDrop = registerBack(undefined, () => {
    editorDrop = null;
    closeEditorInternal(true);
  });
  if (noteMode === "edit" && editingNote()?.deleted === null) {
    editLayerDrop = registerBack(S.editNote, () => {
      editLayerDrop = null;
      exitEditMode(true);
    });
  }
}

function createNote(kind: NoteKind): void {
  const preset = filter !== "all" && filter !== "none" && tagOf(filter) ? filter : null;
  const note = newNote(preset, kind);
  notes.push(note);
  noteOrder.unshift(note.id);
  isNewNote = true;
  openEditor(note.id, true);
}

/** The card button item (NextTodo 1.9's `data-item`) for starting a new note of `kind`. */
const newItem = (kind: NoteKind): string => `new:${kind}`;

/** Everything in a context event but its item: a repeated card tap keeps this the same, while a
 * language, theme or layout change does not. */
function contextShape(context: typeof nt.context): string {
  const copy: Record<string, unknown> = { ...context };
  delete copy.item;
  return JSON.stringify(copy);
}

/** Tells NextTodo the card item has been used. The page address keeps `?item=...`, so without this,
 * switching tabs and coming back (which remounts the page with that address) would open the same
 * new-note editor again. Navigating to this page without an item keeps the frame mounted, so the
 * editor stays as it is. */
function clearHostItem(): void {
  if (!nt.context.item) return;
  void nt.ui.go("page", { id: "notes" }).catch(() => {});
}

/** A card button opened this page with an item, or was tapped again while the page is already open. */
function handleCardItem(item: string | undefined): void {
  if (!item || loading) return;
  try {
    handleCardItemNow(item);
  } finally {
    clearHostItem();
  }
}

/** `new:entries` / `new:text` start a new note of that kind; any other item is an existing note's id.
 * Keep what the user is writing: a note with unsaved changes is never closed to make room. */
function handleCardItemNow(item: string): void {
  if (item === newItem("entries") || item === newItem("text")) {
    const kind: NoteKind = item === newItem("text") ? "text" : "entries";
    if (editingId !== null) {
      const current = editingNote();
      // The same fresh note being edited again (or a repeated context event) is already open.
      if (isNewNote && current?.kind === kind) return;
      // Don't lose what is being written in another note; a note with nothing pending can be closed.
      if (dirty || saving) {
        showToast(S.captureBusy);
        return;
      }
      closeEditorInternal(true);
    }
    if (selecting) stopSelecting();
    setView("list");
    createNote(kind);
    return;
  }
  const note = notes.find((value) => value.id === item);
  if (!note || note.deleted !== null) {
    showToast(S.noteMissing);
    return;
  }
  if (editingId === note.id) return;
  if (editingId !== null) {
    if (dirty || saving) {
      showToast(S.captureBusy);
      return;
    }
    closeEditorInternal(true);
  }
  if (selecting) stopSelecting();
  setView("list");
  openEditor(note.id, false);
}

/** The widget's type button armed a new note on NextTodo 1.7/1.8 (which only know `data-action`). Open
 * one only when the page is actually on screen, so a background action on another device's card cannot
 * surprise the user. On 1.9+ the card opens this page with `nt.context.item` instead, so a marker left
 * over from an older version is dropped rather than starting a second note. */
async function maybeStartCapture(): Promise<void> {
  if (loading || captureChecking) return;
  if (document.visibilityState !== "visible") return;
  captureChecking = true;
  try {
    const kind = await takeCapture();
    if (!kind) return;
    if (nt.context.item) return;
    if (editingId !== null) {
      showToast(S.captureBusy);
      scheduleWidgetCards();
      return;
    }
    if (selecting) stopSelecting();
    setView("list");
    createNote(kind);
  } finally {
    captureChecking = false;
  }
}

function scheduleSave(): void {
  dirty = true;
  setStatus("");
  if (saveTimer !== undefined) clearTimeout(saveTimer);
  const delay = Math.max(900, 1600 - (Date.now() - lastWriteAt));
  saveTimer = window.setTimeout(() => {
    saveTimer = undefined;
    void persistEditing();
  }, delay);
}

async function persistEditing(): Promise<void> {
  if (saving || editingId === null) return;
  const note = editingNote();
  if (!note || note.deleted !== null || !dirty) return;
  if (note.text.length > MAX_TEXT) {
    setStatus(fmt(S.noteTooLong, { n: MAX_TEXT }));
    return;
  }
  if (saveTimer !== undefined) {
    clearTimeout(saveTimer);
    saveTimer = undefined;
  }
  saving = true;
  dirty = false;
  let retry = false;
  let problem = false;
  note.updated = Date.now();
  note.tag = note.tag && tagOf(note.tag) ? note.tag : null;
  note.title = note.title.slice(0, MAX_TITLE);
  const snapshot: Note = { ...note, title: note.title.trim() };
  setStatus(S.saving);
  try {
    await saveNote(snapshot);
    savedOnce.add(note.id);
    rememberNoteInOrder(note.id);
    lastWriteAt = Date.now();
    if (editingId === note.id && !dirty) setStatus(S.saved);
    updateCount();
    render();
  } catch (error) {
    const code = errorCode(error);
    if (code === "too_fast") {
      dirty = true;
      retry = true;
      setStatus(S.waiting);
      if (retryTimer !== undefined) clearTimeout(retryTimer);
      retryTimer = window.setTimeout(() => {
        retryTimer = undefined;
        void persistEditing();
      }, 4000);
    } else {
      dirty = true;
      problem = true;
      const message = isFull(error) ? S.storageFull : S.saveFailed;
      setStatus(message);
      showToast(message);
    }
  } finally {
    saving = false;
    if (!retry && !problem && dirty && editingId === note.id && retryTimer === undefined && saveTimer === undefined) {
      scheduleSave();
    }
  }
}

async function saveInBackground(snapshot: Note, tries = 0): Promise<void> {
  try {
    await saveNote(snapshot);
    savedOnce.add(snapshot.id);
    rememberNoteInOrder(snapshot.id);
    lastWriteAt = Date.now();
  } catch (error) {
    if (errorCode(error) === "too_fast" && tries < 15) {
      window.setTimeout(() => {
        const latest = notes.find((item) => item.id === snapshot.id);
        if (latest) void saveInBackground({ ...latest }, tries + 1);
      }, 4000);
      return;
    }
    showToast(isFull(error) ? S.storageFull : S.saveFailed);
  }
}

async function saveNoteNow(note: Note): Promise<void> {
  note.updated = Date.now();
  note.tag = note.tag && tagOf(note.tag) ? note.tag : null;
  note.title = note.title.slice(0, MAX_TITLE);
  const snapshot: Note = { ...note, title: note.title.trim() };
  try {
    await saveNote(snapshot);
    savedOnce.add(note.id);
    rememberNoteInOrder(note.id);
    lastWriteAt = Date.now();
    render();
  } catch (error) {
    showToast(isFull(error) ? S.storageFull : S.saveFailed);
  }
}

function setNoteTag(tagId: string | null): void {
  const note = editingNote();
  if (!note || note.deleted !== null || note.tag === tagId) return;
  note.tag = tagId;
  render();
  void saveNoteNow(note);
}

function togglePin(): void {
  const note = editingNote();
  if (!note || note.deleted !== null) return;
  note.pinned = !note.pinned;
  renderHeader();
  void saveNoteNow(note);
}

function flushEditing(): void {
  if (editingId !== null && dirty) void persistEditing();
}

/* --------------------------------------------------------- markdown editing */

function updateUndoButton(): void {
  ui.fmtUndo.disabled = undoStack.length === 0;
}

function clearUndo(): void {
  undoStack = [];
  typingUndoIndex = -1;
  typingUndoAt = 0;
  updateUndoButton();
}

function pushUndo(snapshot: UndoSnapshot): void {
  undoStack.push(snapshot);
  if (undoStack.length > 100) undoStack.shift();
  updateUndoButton();
}

function rememberTypingUndo(index: number, start: number, end: number): void {
  const now = Date.now();
  if (typingUndoIndex === index && now - typingUndoAt < 900) {
    typingUndoAt = now;
    return;
  }
  pushUndo({ entries: [...entries], index, start, end });
  typingUndoIndex = index;
  typingUndoAt = now;
}

function applyEntryText(index: number, text: string, start: number, end: number): void {
  const input = entryInput(index);
  if (!input) return;
  input.value = text;
  input.focus({ preventScroll: true });
  const max = text.length;
  input.setSelectionRange(Math.min(start, max), Math.min(end, max));
  programmaticInput = true;
  try {
    input.dispatchEvent(new Event("input", { bubbles: true }));
  } finally {
    programmaticInput = false;
  }
}

function lineBlock(text: string, start: number, end: number): { from: number; to: number; lines: string[] } {
  const from = text.lastIndexOf("\n", start - 1) + 1;
  let to: number;
  if (start === end) {
    const newline = text.indexOf("\n", start);
    to = newline < 0 ? text.length : newline;
  } else {
    const newline = text.indexOf("\n", end - 1);
    to = newline < 0 ? text.length : newline;
  }
  return { from, to, lines: text.slice(from, to).split("\n") };
}

function editLines(transform: (lines: string[]) => string[]): void {
  const note = editingNote();
  if (!note || note.deleted !== null || noteMode !== "edit") return;
  const input = activeInput();
  if (!input) return;
  const value = input.value;
  const start = input.selectionStart ?? value.length;
  const end = input.selectionEnd ?? value.length;
  const block = lineBlock(value, start, end);
  const nextBlock = transform([...block.lines]).join("\n");
  const delta = nextBlock.length - (block.to - block.from);
  const nextText = value.slice(0, block.from) + nextBlock + value.slice(block.to);
  if (nextText === value) return;
  pushUndo({ entries: [...entries], index: activeEntry, start, end });
  typingUndoIndex = -1;
  typingUndoAt = 0;
  const clamp = (position: number) => Math.max(block.from, Math.min(block.from + nextBlock.length, position + delta));
  applyEntryText(activeEntry, nextText, clamp(start), clamp(end));
}

function withIndent(line: string): { indent: string; rest: string } {
  const match = line.match(/^(\s*)(.*)$/);
  return { indent: match?.[1] ?? "", rest: match?.[2] ?? "" };
}

const LIST_PREFIX = /^([-*+]|\d+\.)\s+(\[[ xX]\]\s+)?/;

function toggleCheckbox(): void {
  editLines((lines) =>
    lines.map((line) => {
      const { indent, rest } = withIndent(line);
      if (/^[-*+]\s\[[ xX]\]\s/.test(rest)) return line;
      const content = rest.replace(LIST_PREFIX, "");
      return `${indent}- [ ] ${content}`;
    }),
  );
}

function toggleBullet(): void {
  editLines((lines) =>
    lines.map((line) => {
      const { indent, rest } = withIndent(line);
      if (/^[-*+]\s(?!\[[ xX]\]\s)/.test(rest)) return line;
      const content = rest.replace(LIST_PREFIX, "");
      return `${indent}- ${content}`;
    }),
  );
}

function toggleNumbered(): void {
  let number = 1;
  editLines((lines) =>
    lines.map((line) => {
      const { indent, rest } = withIndent(line);
      if (rest.trim() === "" && lines.length > 1) return line;
      const content = rest.replace(LIST_PREFIX, "");
      return `${indent}${number++}. ${content}`;
    }),
  );
}

function indentLines(): void {
  editLines((lines) => lines.map((line) => `  ${line}`));
}

function outdentLines(): void {
  editLines((lines) => lines.map((line) => line.replace(/^(\t| {1,2})/, "")));
}

function undoEdit(): void {
  const note = editingNote();
  if (!note || note.deleted !== null || noteMode !== "edit") return;
  const snapshot = undoStack.pop();
  if (!snapshot) return;
  entries = [...snapshot.entries];
  activeEntry = Math.max(0, Math.min(snapshot.index, entries.length - 1));
  pendingFocus = { index: activeEntry, start: snapshot.start, end: snapshot.end };
  typingUndoIndex = -1;
  typingUndoAt = 0;
  syncEntriesToNote();
  editDomDirty = true;
  updateUndoButton();
  render();
  scheduleSave();
}

/* ------------------------------------------------------------------- sheets */

function hideSheet(): void {
  sheetBuilder = null;
  sheetTitleKey = null;
  ui.overlay.hidden = true;
  ui.sheetBody.replaceChildren();
}

function closeSheet(): void {
  const hadSheet = sheetDrop !== null || sheetBuilder !== null;
  if (sheetDrop) {
    const drop = sheetDrop;
    sheetDrop = null;
    drop();
  }
  hideSheet();
  tagPickTarget = null;
  tagReturnBuilder = null;
  tagColorPicker = null;
  tagFormCustomOpen = false;
  render();
  if (hadSheet && editingId !== null) refreshNoteBackLayers();
}

function redrawSheet(): void {
  if (!sheetBuilder) return;
  ui.sheetBody.replaceChildren();
  sheetBuilder(ui.sheetBody);
}

function openSheet(titleKey: keyof Strings, build: (body: HTMLElement) => void): void {
  closeSheet();
  sheetTitleKey = titleKey;
  ui.sheetTitle.textContent = S[titleKey];
  sheetBuilder = build;
  ui.overlay.hidden = false;
  redrawSheet();
  sheetDrop = registerBack(S[titleKey], () => {
    sheetDrop = null;
    hideSheet();
    render();
    if (editingId !== null) refreshNoteBackLayers();
  });
}

function menuButton(label: string, icon: string, action: () => void, danger = false): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = danger ? "menu-row danger" : "menu-row";
  const glyph = document.createElement("nt-icon");
  glyph.setAttribute("name", icon);
  glyph.setAttribute("size", "20");
  const text = document.createElement("span");
  text.textContent = label;
  button.append(glyph, text);
  button.addEventListener("click", action);
  return button;
}

function openMoreSheet(): void {
  if (editingId !== null) openSheet("more", buildEditorMenu);
  else openSheet("more", buildListMenu);
}

async function openSortMenu(): Promise<void> {
  const check = (mode: typeof sortMode) => (sortMode === mode ? "✓ " : "");
  const options = [
    { value: "manual", label: `${check("manual")}${S.sortManual}` },
    { value: "updated", label: `${check("updated")}${S.sortUpdated}` },
    { value: "created", label: `${check("created")}${S.sortCreated}` },
    { value: "color", label: `${check("color")}${S.sortColor}` },
  ];
  const choice = await nt.ui.choose(options, { at: ui.sortBtn });
  if (choice === "manual" || choice === "updated" || choice === "created" || choice === "color") {
    sortMode = choice;
    render();
    if (view === "list") saveListUi();
  }
}

function kindOption(icon: string, title: string, hint: string, onPick: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "kind-option";
  const glyph = document.createElement("nt-icon");
  glyph.setAttribute("name", icon);
  glyph.setAttribute("size", "24");
  const texts = document.createElement("span");
  texts.className = "kind-option-text";
  const strong = document.createElement("span");
  strong.className = "kind-option-title";
  strong.textContent = title;
  const small = document.createElement("span");
  small.className = "kind-option-sub";
  small.textContent = hint;
  texts.append(strong, small);
  button.append(glyph, texts);
  button.addEventListener("click", onPick);
  return button;
}

function buildKindSheet(body: HTMLElement): void {
  body.append(
    kindOption("list", S.kindEntries, S.kindEntriesHint, () => {
      closeSheet();
      createNote("entries");
    }),
  );
  body.append(
    kindOption("file-text", S.kindText, S.kindTextHint, () => {
      closeSheet();
      createNote("text");
    }),
  );
}

function buildListMenu(body: HTMLElement): void {
  if (view === "list") {
    body.append(
      menuButton(S.titleArchive, "file-text", () => {
        closeSheet();
        setView("archive");
      }),
    );
    body.append(
      menuButton(S.titleTrash, "trash-2", () => {
        closeSheet();
        setView("trash");
      }),
    );
  } else if (view === "trash") {
    body.append(menuButton(S.emptyTrashAction, "trash-2", () => void emptyTrash(), true));
  }
  if (visibleNotes().length > 0) {
    body.append(
      menuButton(S.select, "circle-check", () => {
        closeSheet();
        startSelecting();
      }),
    );
  }
  body.append(menuButton(S.export, "download", doExport));
  body.append(menuButton(S.import, "upload", () => void doImport()));
  body.append(
    menuButton(S.storage, "info", () => {
      closeSheet();
      showToast(fmt(S.storageUsed, { used: formatSize(usageBytes(notes, tags)) }));
    }),
  );
}

function buildEditorMenu(body: HTMLElement): void {
  const note = editingNote();
  if (!note) return;
  if (note.deleted !== null) {
    body.append(menuButton(S.restore, "rotate-ccw", () => void restoreNote(note)));
    body.append(menuButton(S.deletePermanently, "trash-2", () => void deleteForever(note), true));
    return;
  }
  body.append(menuButton(note.archived !== null ? S.unarchive : S.archive, "file-text", () => void toggleArchive(note)));
  if (noteMode === "view") {
    body.append(menuButton(note.kind === "text" ? S.toEntries : S.toText, "refresh-cw", () => void convertKind(note)));
  }
  body.append(
    menuButton(S.copyText, "copy", () => {
      const text = note.text;
      closeSheet();
      nt.device
        .copy(text)
        .then(() => showToast(S.copied))
        .catch(() => showToast(S.copyFailed));
    }),
  );
  if (nt.context.can.share !== false) {
    body.append(
      menuButton(S.share, "external-link", () => {
        closeSheet();
        void shareNotes([note]);
      }),
    );
  }
  body.append(menuButton(S.moveToTrash, "trash-2", () => void trashNote(note), true));
}

async function convertKind(note: Note): Promise<void> {
  if (note.deleted !== null) return;
  if (note.kind === "text") {
    entries = splitEntries(note.text);
    note.kind = "entries";
    note.text = joinEntries(entries);
  } else {
    entries = [note.text];
    note.kind = "text";
  }
  note.updated = Date.now();
  closeSheet();
  render();
  void saveNoteNow(note);
  showToast(note.kind === "text" ? S.convertedText : S.convertedEntries);
}

async function toggleArchive(note: Note): Promise<void> {
  if (!hasContent(note)) {
    closeSheet();
    closeEditorInternal(true);
    return;
  }
  const archiving = note.archived === null;
  note.archived = archiving ? Date.now() : null;
  note.updated = Date.now();
  const snapshot: Note = { ...note };
  closeSheet();
  closeEditorInternal(false);
  try {
    await saveNote(snapshot);
    savedOnce.add(note.id);
    rememberNoteInOrder(note.id);
    lastWriteAt = Date.now();
    showToast(archiving ? S.archived : S.unarchived);
  } catch (error) {
    showToast(isFull(error) ? S.storageFull : S.saveFailed);
  }
}

async function trashNote(note: Note): Promise<void> {
  if (!hasContent(note)) {
    closeSheet();
    closeEditorInternal(true);
    return;
  }
  note.deleted = Date.now();
  note.updated = note.deleted;
  const snapshot: Note = { ...note };
  closeSheet();
  closeEditorInternal(false);
  try {
    await saveNote(snapshot);
    savedOnce.add(note.id);
    rememberNoteInOrder(note.id);
    lastWriteAt = Date.now();
    showToast(S.trashed);
  } catch (error) {
    showToast(isFull(error) ? S.storageFull : S.saveFailed);
  }
}

async function restoreNote(note: Note): Promise<void> {
  note.deleted = null;
  note.updated = Date.now();
  const snapshot: Note = { ...note };
  closeSheet();
  closeEditorInternal(false);
  try {
    await saveNote(snapshot);
    savedOnce.add(note.id);
    rememberNoteInOrder(note.id);
    lastWriteAt = Date.now();
    showToast(S.restored);
  } catch (error) {
    showToast(isFull(error) ? S.storageFull : S.saveFailed);
  }
}

async function deleteForever(note: Note): Promise<void> {
  const ok = await nt.ui.confirm(S.deleteConfirm);
  if (!ok) return;
  try {
    await removeNote(note.id);
  } catch (error) {
    showToast(isFull(error) ? S.storageFull : S.saveFailed);
    return;
  }
  notes = notes.filter((item) => item.id !== note.id);
  savedOnce.delete(note.id);
  closeSheet();
  closeEditorInternal(false);
  showToast(S.deleted);
}

async function emptyTrash(): Promise<void> {
  const ok = await nt.ui.confirm(S.emptyTrashConfirm);
  if (!ok) return;
  const targets = notes.filter((note) => note.deleted !== null);
  let partial = false;
  for (const note of targets) {
    try {
      await removeNote(note.id);
      notes = notes.filter((item) => item.id !== note.id);
      savedOnce.delete(note.id);
    } catch (error) {
      partial = true;
      if (errorCode(error) !== "too_fast") showToast(isFull(error) ? S.storageFull : S.saveFailed);
      break;
    }
  }
  closeSheet();
  render();
  showToast(partial ? S.partial : S.trashEmptied);
}

type BulkAction = "pin" | "unpin" | "archive" | "unarchive" | "trash" | "restore" | "deleteForever";

function chosenNotes(): Note[] {
  const visible = new Set(visibleNotes().map((note) => note.id));
  return notes.filter((note) => selectedIds.has(note.id) && visible.has(note.id));
}

function bulkMessage(action: BulkAction): string {
  switch (action) {
    case "pin":
      return S.batchPinned;
    case "unpin":
      return S.batchUnpinned;
    case "archive":
      return S.batchArchived;
    case "unarchive":
      return S.batchUnarchived;
    case "trash":
      return S.batchTrashed;
    case "restore":
      return S.batchRestored;
    case "deleteForever":
      return S.batchDeleted;
  }
}

async function bulkApply(action: BulkAction): Promise<void> {
  if (bulkBusy) return;
  const targets = chosenNotes();
  if (targets.length === 0) return;
  bulkBusy = true;
  try {
    if (action === "deleteForever") {
      const ok = await nt.ui.confirm(fmt(S.deleteManyConfirm, { n: targets.length }));
      if (!ok) return;
    }
    const now = Date.now();
    let failure: unknown = null;
    for (const note of targets) {
      if (action === "pin" || action === "unpin") {
        note.pinned = action === "pin";
      } else if (action === "archive") {
        note.archived = now;
      } else if (action === "unarchive") {
        note.archived = null;
      } else if (action === "trash") {
        note.deleted = now;
      } else if (action === "restore") {
        note.deleted = null;
      }
      note.updated = now;
      try {
        if (action === "deleteForever") {
          await removeNote(note.id);
          notes = notes.filter((item) => item.id !== note.id);
          savedOnce.delete(note.id);
        } else {
          await saveNote({ ...note });
          savedOnce.add(note.id);
          rememberNoteInOrder(note.id);
          lastWriteAt = Date.now();
        }
      } catch (error) {
        failure = error;
        break;
      }
    }
    stopSelecting();
    if (failure) {
      showToast(isFull(failure) ? S.storageFull : S.partial);
      void reload();
    } else {
      showToast(fmt(bulkMessage(action), { n: targets.length }));
    }
  } finally {
    bulkBusy = false;
  }
}

async function bulkTag(tagId: string | null): Promise<void> {
  if (bulkBusy) return;
  const targets = chosenNotes();
  if (targets.length === 0) return;
  bulkBusy = true;
  try {
    const now = Date.now();
    const nextTag = tagId && tagOf(tagId) ? tagId : null;
    let failure: unknown = null;
    for (const note of targets) {
      note.tag = nextTag;
      note.updated = now;
      try {
        await saveNote({ ...note });
        savedOnce.add(note.id);
        rememberNoteInOrder(note.id);
        lastWriteAt = Date.now();
      } catch (error) {
        failure = error;
        break;
      }
    }
    stopSelecting();
    if (failure) {
      showToast(isFull(failure) ? S.storageFull : S.partial);
      void reload();
    } else {
      showToast(fmt(nextTag ? S.batchTagged : S.batchUntagged, { n: targets.length }));
    }
  } finally {
    bulkBusy = false;
  }
}

/** Shares the same text "Copy text" copies (the note body, without the title), through NextTodo's system sheet; copies it where sharing is unavailable. */
async function shareNotes(notes: Note[]): Promise<void> {
  const chosen = notes.filter(hasContent);
  const text = chosen.map((note) => note.text).filter((body) => body.trim() !== "").join("\n\n");
  if (!text) return;
  const title = chosen.length === 1 ? chosen[0].title.trim() || S.title : fmt(S.shareManyTitle, { n: chosen.length });
  const share = (nt.device as { share?: (data: { title?: string; text?: string }) => Promise<void> }).share;
  if (typeof share === "function") {
    try {
      await share.call(nt.device, { title, text });
      return;
    } catch (error) {
      if (errorCode(error) !== "unsupported") {
        showToast(S.shareFailed);
        return;
      }
    }
  }
  try {
    await nt.device.copy(text);
    showToast(S.copied);
  } catch {
    showToast(S.copyFailed);
  }
}

function openBulkTagSheet(): void {
  if (chosenNotes().length === 0) return;
  openTagPicker((tag) => void bulkTag(tag?.id ?? null), S.removeTag);
}

/* --------------------------------------------------------------------- tags */

function focusTagName(): void {
  requestAnimationFrame(() => {
    const input = ui.sheetBody.querySelector<HTMLInputElement>("#tag-name");
    if (!input) return;
    input.focus({ preventScroll: true });
    input.setSelectionRange(input.value.length, input.value.length);
    requestKeyboard(input);
  });
}

function openTagSheet(): void {
  tagQuery = "";
  openSheet("tagsTitle", buildTagSheet);
  tagReturnBuilder = buildTagSheet;
  tagFormReturn = "manage";
  tagPickTarget = null;
}

function openTagPicker(onPick: (tag: Tag | null) => void, clearLabel = S.untagged, selectedId: string | null = null): void {
  const builder = (body: HTMLElement) => buildTagPicker(body, onPick, clearLabel, selectedId);
  tagQuery = "";
  openSheet("tagsTitle", builder);
  tagPickTarget = onPick;
  tagReturnBuilder = builder;
  tagFormReturn = "pick";
}

function openTagForm(tag: Tag | null, name = "", from: "manage" | "pick" = tagPickTarget ? "pick" : "manage"): void {
  tagFormId = tag?.id ?? null;
  tagFormName = tag?.name ?? name;
  tagFormColor = tag?.color ?? null;
  tagFormCustomOpen = false;
  tagFormReturn = from;
  tagColorPicker = null;
  sheetBuilder = buildTagForm;
  redrawSheet();
  focusTagName();
}

function returnToTagSheet(): void {
  sheetBuilder = tagReturnBuilder ?? buildTagSheet;
  redrawSheet();
  render();
}

async function submitTagForm(): Promise<void> {
  const name = normalizeTagName(tagFormName);
  if (!name) {
    showToast(S.tagNameRequired);
    return;
  }
  if (name.length > MAX_NAME) {
    showToast(S.tagNameTooLong);
    return;
  }
  if (tags.some((tag) => tag.id !== tagFormId && tagNameKey(tag.name) === tagNameKey(name))) {
    showToast(S.tagNameExists);
    return;
  }
  const color: TagColor | null = tagFormColor === null ? null : isNoteColor(tagFormColor) ? tagFormColor : parseHex(tagFormColor);
  const existing = tagFormId ? tags.find((tag) => tag.id === tagFormId) : undefined;
  const before = existing ? { name: existing.name, color: existing.color } : null;
  let tag: Tag;
  if (existing) {
    existing.name = name;
    existing.color = color;
    tag = existing;
  } else {
    tag = newTag(name, color);
    tags.push(tag);
  }
  try {
    await saveTag(tag);
    if (!existing) await saveTagOrder(tags.map((item) => item.id)).catch(() => {});
    const target = tagFormReturn === "pick" ? tagPickTarget : null;
    tagFormId = null;
    tagFormName = "";
    tagFormColor = null;
    tagFormCustomOpen = false;
    tagColorPicker = null;
    if (target) {
      closeSheet();
      target(tag);
    } else {
      returnToTagSheet();
    }
  } catch (error) {
    if (existing && before) {
      existing.name = before.name;
      existing.color = before.color;
    } else {
      tags = tags.filter((item) => item.id !== tag.id);
    }
    redrawSheet();
    render();
    showToast(isFull(error) ? S.storageFull : S.saveFailed);
  }
}

async function deleteTag(tag: Tag): Promise<void> {
  const ok = await nt.ui.confirm(fmt(S.tagDeleteConfirm, { name: tag.name }));
  if (!ok) return;
  try {
    await removeTag(tag.id);
  } catch (error) {
    showToast(isFull(error) ? S.storageFull : S.saveFailed);
    return;
  }
  tags = tags.filter((item) => item.id !== tag.id);
  void saveTagOrder(tags.map((item) => item.id)).catch(() => {});
  for (const note of notes) if (note.tag === tag.id) note.tag = null;
  if (filter === tag.id) filter = "all";
  if (tagFormId === tag.id) {
    tagFormId = null;
    tagFormName = "";
    tagFormColor = null;
  }
  if (sheetBuilder === buildTagForm) returnToTagSheet();
  else redrawSheet();
  render();
  if (view === "list") saveListUi();
  showToast(S.tagDeleted);
}

function buildTagSearch(): { row: HTMLElement; input: HTMLInputElement } {
  const row = document.createElement("label");
  row.className = "tag-search";
  const icon = document.createElement("nt-icon");
  icon.setAttribute("name", "search");
  icon.setAttribute("size", "18");
  const input = document.createElement("input");
  input.id = "tag-search";
  input.type = "search";
  input.placeholder = S.tagSearch;
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("aria-label", S.tagSearch);
  input.value = tagQuery;
  row.append(icon, input);
  return { row, input };
}

function tagRow(tag: Tag | null, label: string, selected: boolean): HTMLButtonElement {
  const row = document.createElement("button");
  row.type = "button";
  row.className = "tag-row tag-pick-row";
  if (selected) row.classList.add("on");
  const dot = document.createElement("span");
  dot.className = "dot";
  if (tag) paintColor(dot, tag.color);
  const name = document.createElement("span");
  name.className = "tag-row-name";
  name.textContent = label;
  row.append(dot, name);
  if (selected) {
    const check = document.createElement("nt-icon");
    check.setAttribute("name", "check");
    check.setAttribute("size", "18");
    row.append(check);
  }
  return row;
}

function tagNewRow(label: string, onPick: () => void): HTMLButtonElement {
  const row = document.createElement("button");
  row.type = "button";
  row.className = "tag-row tag-add-row";
  const icon = document.createElement("nt-icon");
  icon.setAttribute("name", "plus");
  icon.setAttribute("size", "18");
  const name = document.createElement("span");
  name.className = "tag-row-name";
  name.textContent = label;
  row.append(icon, name);
  row.addEventListener("click", onPick);
  return row;
}

function tagHint(text: string): HTMLElement {
  const hint = document.createElement("p");
  hint.className = "hint";
  hint.textContent = text;
  return hint;
}

function tagQueryName(): string {
  return normalizeTagName(tagQuery);
}

function tagQueryKey(): string {
  return tagNameKey(tagQueryName());
}

function tagIsFresh(name: string): boolean {
  return name !== "" && name.length <= MAX_NAME && !tags.some((tag) => tagNameKey(tag.name) === tagNameKey(name));
}

function filteredTags(): Tag[] {
  const key = tagQueryKey();
  return sortedTags().filter((tag) => !key || tagNameKey(tag.name).includes(key));
}

function reorderTags(from: number, to: number, focusId?: string): void {
  if (from === to || from < 0 || to < 0 || from >= tags.length || to >= tags.length) return;
  const next = [...tags];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  tags = next;
  render();
  redrawSheet();
  if (focusId) {
    requestAnimationFrame(() => {
      const row = [...ui.sheetBody.querySelectorAll<HTMLElement>(".tag-manage-row")].find(
        (item) => item.dataset.id === focusId,
      );
      row?.querySelector<HTMLButtonElement>(".tag-drag-handle")?.focus({ preventScroll: true });
    });
  }
  void saveTagOrder(tags.map((tag) => tag.id)).catch((error) => {
    showToast(isFull(error) ? S.storageFull : S.saveFailed);
    void reload();
  });
}

function moveTag(index: number, delta: number, ordered: Tag[]): void {
  const target = index + delta;
  if (target < 0 || target >= ordered.length) return;
  reorderTags(index, target, ordered[index].id);
}

/** Dragging the handle of a tag moves it among the other tags in the manager sheet. */
function attachTagDragHandle(
  handle: HTMLButtonElement,
  row: HTMLElement,
  index: number,
  list: HTMLElement,
  ordered: Tag[],
): void {
  let scrollTimer: number | undefined;
  let pointerId: number | null = null;
  let dragging = false;
  let startY = 0;
  let lastY = 0;
  let startScrollTop = 0;
  let finalIndex = index;
  let order: HTMLElement[] = [];
  let tops: number[] = [];
  let heights: number[] = [];

  const stopAutoScroll = () => {
    if (scrollTimer !== undefined) {
      clearInterval(scrollTimer);
      scrollTimer = undefined;
    }
  };
  const layoutRows = () => {
    order = [...list.querySelectorAll<HTMLElement>(".tag-manage-row")];
    tops = order.map((item) => item.offsetTop);
    heights = order.map((item) => item.offsetHeight);
  };
  const updateDrag = () => {
    if (!dragging) return;
    const scrollDelta = ui.sheetBody.scrollTop - startScrollTop;
    row.style.transform = `translateY(${lastY - startY + scrollDelta}px)`;
    const pointerY = lastY - list.getBoundingClientRect().top;
    let count = 0;
    for (let i = 0; i < order.length; i += 1) {
      if (i === index) continue;
      if (pointerY > tops[i] + heights[i] / 2) count += 1;
      else break;
    }
    finalIndex = count;
    const finalOrder: number[] = [];
    for (let i = 0; i < order.length; i += 1) if (i !== index) finalOrder.push(i);
    finalOrder.splice(finalIndex, 0, index);
    let running = 0;
    for (const i of finalOrder) {
      if (i !== index) {
        const shift = Math.round(running - tops[i]);
        order[i].style.transform = shift === 0 ? "" : `translateY(${shift}px)`;
      }
      running += heights[i];
    }
  };
  const autoScroll = () => {
    if (!dragging) return;
    const scroller = ui.sheetBody;
    const rect = scroller.getBoundingClientRect();
    const edge = 48;
    const before = scroller.scrollTop;
    if (lastY < rect.top + edge) scroller.scrollTop -= 10;
    else if (lastY > rect.bottom - edge) scroller.scrollTop += 10;
    if (scroller.scrollTop !== before) updateDrag();
  };
  const startDrag = () => {
    if (dragging) return;
    layoutRows();
    dragging = true;
    startScrollTop = ui.sheetBody.scrollTop;
    row.classList.add("dragging");
    handle.classList.add("on");
    if (nt.context.can.vibrate) void nt.device.vibrate(15).catch(() => {});
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== handle) active.blur();
    stopAutoScroll();
    scrollTimer = window.setInterval(autoScroll, 50);
    updateDrag();
  };
  const cleanup = (event?: PointerEvent) => {
    stopAutoScroll();
    if (event && pointerId !== null) {
      try {
        handle.releasePointerCapture(pointerId);
      } catch {
        // The browser may have released it already.
      }
    }
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onEnd);
    window.removeEventListener("pointercancel", onCancel);
    pointerId = null;
    dragging = false;
    handle.classList.remove("on");
    row.classList.remove("dragging");
    for (const item of order) item.style.transform = "";
    order = [];
    tops = [];
    heights = [];
  };
  const onMove = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    lastY = event.clientY;
    if (!dragging) {
      if (Math.abs(event.clientY - startY) < 2) return;
      event.preventDefault();
      startDrag();
      return;
    }
    event.preventDefault();
    updateDrag();
  };
  const onEnd = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    if (!dragging) {
      cleanup(event);
      return;
    }
    const target = finalIndex;
    cleanup(event);
    if (target !== index) reorderTags(index, target);
  };
  const onCancel = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    cleanup(event);
  };
  handle.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    pointerId = event.pointerId;
    startY = event.clientY;
    lastY = event.clientY;
    startScrollTop = ui.sheetBody.scrollTop;
    finalIndex = index;
    dragging = false;
    order = [];
    tops = [];
    heights = [];
    handle.setPointerCapture(event.pointerId);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onCancel);
  });
  handle.addEventListener("keydown", (event) => {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      moveTag(index, -1, ordered);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      moveTag(index, 1, ordered);
    }
  });
}

function renderTagPickerList(list: HTMLElement, onPick: (tag: Tag | null) => void, clearLabel: string, selectedId: string | null): void {
  const name = tagQueryName();
  const filtered = filteredTags();
  const nodes: HTMLElement[] = [];
  const clear = tagRow(null, clearLabel, false);
  clear.classList.add("tag-clear-row");
  clear.addEventListener("click", () => {
    closeSheet();
    onPick(null);
  });
  nodes.push(clear);
  if (tagIsFresh(name)) {
    nodes.push(tagNewRow(fmt(S.tagNewNamed, { name }), () => openTagForm(null, name, "pick")));
  }
  for (const tag of filtered) {
    const row = tagRow(tag, `#${tag.name}`, tag.id === selectedId);
    row.addEventListener("click", () => {
      closeSheet();
      onPick(tag);
    });
    nodes.push(row);
  }
  if (filtered.length === 0 && !tagIsFresh(name)) nodes.push(tagHint(name ? S.tagSearchEmpty : S.noTags));
  list.replaceChildren(...nodes);
}

function buildTagPicker(body: HTMLElement, onPick: (tag: Tag | null) => void, clearLabel: string, selectedId: string | null): void {
  const search = buildTagSearch();
  body.append(search.row);
  const list = document.createElement("div");
  list.className = "tag-list";
  body.append(list);
  search.input.addEventListener("input", () => {
    tagQuery = search.input.value;
    renderTagPickerList(list, onPick, clearLabel, selectedId);
  });
  search.input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    const name = tagQueryName();
    const existing = tags.find((tag) => tagNameKey(tag.name) === tagNameKey(name));
    if (existing) {
      closeSheet();
      onPick(existing);
    } else if (tagIsFresh(name)) {
      openTagForm(null, name, "pick");
    }
  });
  renderTagPickerList(list, onPick, clearLabel, selectedId);
}

function renderTagManagerList(list: HTMLElement): void {
  const name = tagQueryName();
  const filtered = filteredTags();
  const sortable = tagQueryKey() === "";
  const nodes: HTMLElement[] = [];
  if (tagIsFresh(name)) {
    nodes.push(tagNewRow(fmt(S.tagNewNamed, { name }), () => openTagForm(null, name)));
  }
  for (let index = 0; index < filtered.length; index += 1) {
    const tag = filtered[index];
    const row = tagRow(tag, `#${tag.name}`, false);
    const count = document.createElement("span");
    count.className = "tag-row-count";
    count.textContent = fmt(S.noteCount, { n: notes.filter((note) => note.tag === tag.id && note.deleted === null).length });
    const chev = document.createElement("span");
    chev.className = "tag-row-chev";
    const icon = document.createElement("nt-icon");
    icon.setAttribute("name", "chevron-right");
    icon.setAttribute("size", "18");
    chev.append(icon);
    row.append(count, chev);
    row.addEventListener("click", () => openTagForm(tag, tag.name));
    const wrap = document.createElement("div");
    wrap.className = "tag-manage-row";
    wrap.dataset.id = tag.id;
    if (sortable) {
      const handle = makeDragHandle("tag-drag-handle", S.dragTag);
      attachTagDragHandle(handle, wrap, index, list, filtered);
      wrap.append(handle);
    }
    wrap.append(row);
    nodes.push(wrap);
  }
  if (filtered.length === 0 && !tagIsFresh(name)) nodes.push(tagHint(name ? S.tagSearchEmpty : S.noTags));
  if (sortable && filtered.length > 1) nodes.push(tagHint(S.tagDragHint));
  list.replaceChildren(...nodes);
}

function buildTagSheet(body: HTMLElement): void {
  const search = buildTagSearch();
  body.append(search.row);
  const list = document.createElement("div");
  list.className = "tag-list";
  body.append(list);
  search.input.addEventListener("input", () => {
    tagQuery = search.input.value;
    renderTagManagerList(list);
  });
  search.input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    const name = tagQueryName();
    const existing = tags.find((tag) => tagNameKey(tag.name) === tagNameKey(name));
    if (existing) openTagForm(existing, existing.name);
    else if (tagIsFresh(name)) openTagForm(null, name);
  });
  renderTagManagerList(list);
  body.append(tagNewRow(S.newTag, () => openTagForm(null)));
  if (tags.length === 0) {
    body.append(tagHint(S.tagsHint));
  }
}

function swatchButton(color: TagColor | null, label: string, custom: boolean): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = custom ? "swatch custom" : color === null ? "swatch default" : "swatch";
  if (custom) button.dataset.custom = "1";
  else if (color === null) button.dataset.default = "1";
  else button.dataset.color = color;
  button.setAttribute("aria-label", label);
  const dot = document.createElement("span");
  dot.className = "dot";
  if (color !== null && !custom) paintColor(dot, color);
  if (custom) dot.style.background = "var(--note-color, conic-gradient(from 0deg, #f44, #fd0, #4d4, #4df, #44f, #d4f, #f44))";
  button.append(dot);
  return button;
}

function buildTagForm(body: HTMLElement): void {
  tagColorPicker = null;
  const form = document.createElement("div");
  form.className = "tag-form";

  const title = document.createElement("div");
  title.className = "tag-form-title";
  title.textContent = tagFormId ? S.editTag : S.newTag;
  form.append(title);

  const preview = document.createElement("div");
  preview.className = "tag-chip tag-preview";
  const previewDot = document.createElement("span");
  previewDot.className = "dot";
  const previewName = document.createElement("span");
  previewName.className = "tag-chip-name";
  preview.append(previewDot, previewName);
  form.append(preview);

  const input = document.createElement("input");
  input.id = "tag-name";
  input.type = "text";
  input.maxLength = MAX_NAME;
  input.placeholder = S.tagName;
  input.autocomplete = "off";
  input.value = tagFormName;
  input.setAttribute("aria-label", S.tagName);
  input.addEventListener("input", () => {
    tagFormName = input.value;
    updatePreview();
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      void submitTagForm();
    }
  });
  form.append(input);

  const colorLabel = document.createElement("div");
  colorLabel.className = "tag-form-label";
  colorLabel.textContent = S.colorLabel;
  form.append(colorLabel);

  const swatches = document.createElement("div");
  swatches.className = "swatches";
  swatches.setAttribute("role", "group");
  const buttons: { color: TagColor | null; button: HTMLButtonElement }[] = [];
  const addSwatch = (color: TagColor | null, label: string, custom: boolean, onPick: () => void) => {
    const button = swatchButton(color, label, custom);
    button.addEventListener("click", onPick);
    buttons.push({ color, button });
    swatches.append(button);
    return button;
  };
  addSwatch(null, S.colorDefault, false, () => selectColor(null));
  for (const color of COLORS) addSwatch(color, colorName(color, lang), false, () => selectColor(color));
  const custom = addSwatch(
    tagFormColor && !isNoteColor(tagFormColor) ? tagFormColor : null,
    S.colorCustom,
    true,
    () => {
      if (tagFormColor && !isNoteColor(tagFormColor)) {
        tagFormCustomOpen = !tagFormCustomOpen;
        selectColor(tagFormColor, tagFormCustomOpen);
      } else {
        const seed = tagFormColor && isNoteColor(tagFormColor) ? PRESET_HEX[tagFormColor] : "#3b82f6";
        tagFormCustomOpen = true;
        selectColor(seed, true);
      }
    },
  );
  form.append(swatches);

  const pickerHost = document.createElement("div");
  pickerHost.className = "tag-picker-host";
  form.append(pickerHost);
  let picker: ColorPickerHandle | null = tagColorPicker;

  function updatePreview(): void {
    const name = normalizeTagName(tagFormName);
    previewName.textContent = `#${name || S.tagName}`;
    preview.classList.toggle("tag-tint", !!tagFormColor);
    preview.classList.toggle("untagged", !tagFormColor);
    paintColor(preview, tagFormColor);
    paintColor(previewDot, tagFormColor);
  }

  function updateSwatches(): void {
    for (const { color, button } of buttons) {
      const isCustom = button.dataset.custom === "1";
      const on = isCustom ? !!tagFormColor && !isNoteColor(tagFormColor) : color === null ? tagFormColor === null : tagFormColor === color;
      button.classList.toggle("on", on);
      button.setAttribute("aria-pressed", String(on));
    }
    const dot = custom.querySelector<HTMLElement>(".dot");
    if (dot) {
      if (tagFormColor && !isNoteColor(tagFormColor)) {
        custom.classList.add("has-color");
        paintColor(dot, tagFormColor);
      } else {
        custom.classList.remove("has-color");
        paintColor(dot, null);
      }
    }
  }

  function updatePicker(): void {
    const hex = tagFormColor && !isNoteColor(tagFormColor) ? parseHex(tagFormColor) : null;
    pickerHost.hidden = !(hex && tagFormCustomOpen);
    if (!hex || !tagFormCustomOpen) return;
    if (!picker) {
      picker = createColorPicker(
        hex,
        { saturation: S.pickerSaturation, hue: S.pickerHue, hex: S.pickerHex },
        (next) => {
          tagFormColor = next;
          updateSwatches();
          updatePreview();
        },
      );
      tagColorPicker = picker;
      pickerHost.append(picker.element);
    } else {
      picker.setValue(hex);
    }
  }

  function selectColor(color: TagColor | null, openPicker = false): void {
    tagFormColor = color;
    tagFormCustomOpen = openPicker && !!color && !isNoteColor(color);
    updateSwatches();
    updatePreview();
    updatePicker();
  }

  const actions = document.createElement("div");
  actions.className = "tag-actions";
  if (tagFormId) {
    const remove = document.createElement("nt-button");
    remove.setAttribute("variant", "text");
    remove.className = "tag-delete-btn";
    remove.textContent = S.delete;
    remove.addEventListener("click", () => {
      const tag = tags.find((item) => item.id === tagFormId);
      if (tag) void deleteTag(tag);
    });
    actions.append(remove);
  }
  const cancel = document.createElement("nt-button");
  cancel.setAttribute("variant", "text");
  cancel.textContent = S.cancel;
  cancel.addEventListener("click", () => {
    tagFormId = null;
    tagFormName = "";
    tagFormColor = null;
    tagFormCustomOpen = false;
    tagColorPicker = null;
    returnToTagSheet();
  });
  actions.append(cancel);
  const save = document.createElement("nt-button");
  save.textContent = tagFormId ? S.save : S.add;
  save.addEventListener("click", () => void submitTagForm());
  actions.append(save);
  form.append(actions);
  body.append(form);

  updateSwatches();
  updatePreview();
  updatePicker();
  focusTagName();
}

function refreshOpenTagList(): void {
  if (ui.overlay.hidden || sheetBuilder === buildTagForm) return;
  if (sheetBuilder && sheetBuilder === tagReturnBuilder) redrawSheet();
}

/* --------------------------------------------------------- export / import */

function doExport(): void {
  const data = buildExport(notes, tags, noteOrder);
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const now = new Date();
  const name = `sticky-notes-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}.json`;
  closeSheet();
  nt.files
    .save(blob, name)
    .then(() => showToast(S.exported))
    .catch(() => showToast(S.saveFailed));
}

async function mergeImport(data: ImportData): Promise<{ added: number; updated: number; partial: boolean }> {
  let added = 0;
  let updated = 0;
  let partial = false;
  const tagMap = new Map(tags.map((tag) => [tag.id, tag]));
  const nameMap = new Map(tags.map((tag) => [tagNameKey(tag.name), tag]));
  const addedTagIds: string[] = [];
  for (const incomingTag of data.tags) {
    const key = tagNameKey(incomingTag.name);
    const byName = nameMap.get(key);
    if (byName) {
      tagMap.set(incomingTag.id, byName);
      continue;
    }
    const current = tagMap.get(incomingTag.id);
    if (current && tagNameKey(current.name) === key && current.color === incomingTag.color) {
      nameMap.set(key, current);
      continue;
    }
    try {
      await saveTag(incomingTag);
      tagMap.set(incomingTag.id, incomingTag);
      nameMap.set(key, incomingTag);
      if (!current) addedTagIds.push(incomingTag.id);
    } catch (error) {
      if (errorCode(error) === "too_fast") {
        partial = true;
        break;
      }
      throw error;
    }
  }
  if (addedTagIds.length > 0) {
    const incoming = data.tagOrder?.filter((id) => addedTagIds.includes(id)) ?? [];
    const extra = addedTagIds.filter((id) => !incoming.includes(id));
    try {
      await saveTagOrder([...tags.map((tag) => tag.id), ...incoming, ...extra]);
    } catch (error) {
      if (errorCode(error) === "too_fast") partial = true;
      else throw error;
    }
  }
  const noteMap = new Map(notes.map((note) => [note.id, note]));
  const addedNoteIds: string[] = [];
  for (const incoming of data.notes) {
    if (partial) break;
    const current = noteMap.get(incoming.id);
    if (current && current.updated >= incoming.updated) continue;
    const mappedTag = incoming.tag ? tagMap.get(incoming.tag) : undefined;
    const next: Note = { ...incoming, tag: mappedTag ? mappedTag.id : null };
    try {
      await saveNote(next);
      if (current) updated += 1;
      else {
        added += 1;
        addedNoteIds.push(next.id);
      }
      noteMap.set(next.id, next);
    } catch (error) {
      if (errorCode(error) === "too_fast") {
        partial = true;
        break;
      }
      throw error;
    }
  }
  if (addedNoteIds.length > 0) {
    const known = new Set(notes.map((note) => note.id));
    const base = noteOrder.filter((id) => known.has(id));
    const incoming = data.noteOrder?.filter((id) => addedNoteIds.includes(id)) ?? [];
    const extra = addedNoteIds.filter((id) => !incoming.includes(id));
    noteOrder = [...base, ...incoming, ...extra];
    try {
      await saveNoteOrder(noteOrder);
      persistedNoteOrder = new Set(noteOrder);
    } catch (error) {
      if (errorCode(error) === "too_fast") partial = true;
      else throw error;
    }
  }
  await reload();
  return { added, updated, partial };
}

async function doImport(): Promise<void> {
  let files: File[];
  try {
    files = await nt.files.open({ accept: ".json,application/json" });
  } catch {
    return;
  }
  if (files.length === 0) return;
  closeSheet();
  let data: ImportData;
  try {
    data = parseImport(await files[0].text());
  } catch {
    showToast(S.importFailed);
    return;
  }
  try {
    const result = await mergeImport(data);
    showToast(result.partial ? S.partial : fmt(S.importDone, { added: result.added, updated: result.updated }));
  } catch (error) {
    showToast(isFull(error) ? S.storageFull : S.importFailed);
  }
}

/* ------------------------------------------------------------------ loading */

async function reload(): Promise<void> {
  const token = ++reloadToken;
  loading = true;
  const [loaded, loadedPrefs] = await Promise.all([loadAll(), loadPrefs()]);
  if (token !== reloadToken) return;
  const prefsChanged = JSON.stringify(displayPrefs) !== JSON.stringify(loadedPrefs);
  const noteOrderChanged = JSON.stringify(noteOrder) !== JSON.stringify(loaded.noteOrder);
  displayPrefs = loadedPrefs;
  applyDisplayPrefs(displayPrefs);
  if (
    startupLoaded &&
    editingId === null &&
    pendingCardItem === null &&
    !prefsChanged &&
    !noteOrderChanged &&
    JSON.stringify(notes) === JSON.stringify(loaded.notes) &&
    JSON.stringify(tags) === JSON.stringify(loaded.tags)
  ) {
    loading = false;
    return;
  }
  for (const note of loaded.notes) savedOnce.add(note.id);
  const local = editingId !== null ? editingNote() : undefined;
  tags = loaded.tags;
  noteOrder = loaded.noteOrder;
  persistedNoteOrder = new Set(noteOrder);
  if (local && editingId !== null) {
    if (!noteOrder.includes(local.id)) noteOrder = [local.id, ...noteOrder];
    const remote = loaded.notes.find((note) => note.id === local.id);
    if (!remote) {
      if (isNewNote || dirty || !hasContent(local)) {
        notes = [...loaded.notes, local];
      } else {
        notes = loaded.notes;
        closeEditorInternal(false);
        loading = false;
        return;
      }
    } else if (!dirty && remote.updated > local.updated) {
      notes = loaded.notes;
      if (ui.titleInput.value !== remote.title) ui.titleInput.value = remote.title;
      entries = remote.kind === "text" ? [remote.text] : splitEntries(remote.text);
      if (noteMode === "edit" && entries.length === 0) entries = [""];
        activeEntry = Math.max(0, Math.min(activeEntry, Math.max(0, entries.length - 1)));
        editDomDirty = true;
        clearUndo();
        setStatus(S.saved);
    } else {
      notes = [...loaded.notes.filter((note) => note.id !== local.id), local];
    }
  } else {
    notes = loaded.notes;
  }
  if (filter !== "all" && filter !== "none" && !tags.some((tag) => tag.id === filter)) filter = "all";
  if (view === "list") listUi.filter = filter;
  loading = false;
  render();
  if (view === "list") restoreListScroll();
  refreshOpenTagList();
  void maybeStartCapture();
  // The first load is also when a card button may have opened this page with `nt.context.item`.
  const first = !startupLoaded;
  startupLoaded = true;
  const item = pendingCardItem ?? (first ? nt.context.item : null);
  pendingCardItem = null;
  if (item) handleCardItem(item);
}

function setView(next: "list" | "archive" | "trash"): void {
  if (selecting) stopSelecting();
  if (viewDrop) {
    const drop = viewDrop;
    viewDrop = null;
    drop();
  }
  view = next;
  filter = next === "list" ? savedListFilter() : "all";
  query = "";
  ui.search.value = "";
  if (next === "list" && listUi.scroll !== undefined) pendingScroll = listUi.scroll;
  if (next !== "list") {
    const title = next === "archive" ? S.titleArchive : S.titleTrash;
    viewDrop = registerBack(title, () => {
      viewDrop = null;
      setView("list");
    });
  }
  render();
  if (next === "list") restoreListScroll();
}

/* ------------------------------------------------------------------ events */

ui.pin.addEventListener("click", togglePin);
ui.sortBtn.addEventListener("click", () => void openSortMenu());
ui.selectClose.addEventListener("click", () => stopSelecting());
ui.selectAll.addEventListener("click", () => {
  if (!selecting) return;
  const list = visibleNotes();
  const all = list.length > 0 && list.every((note) => selectedIds.has(note.id));
  selectedIds = all ? new Set() : new Set(list.map((note) => note.id));
  render();
});
ui.selectPin.addEventListener("click", () => {
  const chosen = chosenNotes();
  const allPinned = chosen.length > 0 && chosen.every((note) => note.pinned);
  void bulkApply(allPinned ? "unpin" : "pin");
});
ui.selectTag.addEventListener("click", openBulkTagSheet);
ui.selectShare.addEventListener("click", () => {
  void shareNotes(chosenNotes()).finally(() => {
    if (selecting) stopSelecting();
  });
});
ui.selectArchive.addEventListener("click", () => {
  if (view === "trash") void bulkApply("restore");
  else if (view === "archive") void bulkApply("unarchive");
  else void bulkApply("archive");
});
ui.selectDelete.addEventListener("click", () => {
  if (view === "trash") void bulkApply("deleteForever");
  else void bulkApply("trash");
});
ui.modeBtn.addEventListener("click", () => {
  if (editingId === null) return;
  if (noteMode === "edit") exitEditMode(false);
  else enterEditMode(null);
});
ui.addEntry.addEventListener("click", addEntry);
ui.tagsBtn.addEventListener("click", () => openTagSheet());
ui.moreBtn.addEventListener("click", () => openMoreSheet());
ui.fab.addEventListener("click", () => {
  if (displayPrefs.newNote === "ask") openSheet("newNote", buildKindSheet);
  else createNote(displayPrefs.newNote);
});
ui.titleInput.addEventListener("input", () => {
  const note = editingNote();
  if (!note || note.deleted !== null) return;
  note.title = ui.titleInput.value;
  scheduleSave();
});
ui.titleInput.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || event.isComposing) return;
  event.preventDefault();
  if (noteMode !== "edit") {
    ui.titleInput.blur();
    return;
  }
  const input = activeInput();
  if (input) {
    input.focus({ preventScroll: true });
    input.setSelectionRange(input.value.length, input.value.length);
  }
});
ui.search.addEventListener("input", () => {
  query = ui.search.value;
  renderList();
});
ui.scroller.addEventListener(
  "scroll",
  () => {
    if (view !== "list") return;
    listUi.scroll = ui.scroller.scrollTop;
    scheduleSaveListUi();
  },
  { passive: true },
);
ui.scrim.addEventListener("click", () => closeSheet());
ui.sheetClose.addEventListener("click", () => closeSheet());
ui.fmtCheckbox.addEventListener("click", toggleCheckbox);
ui.fmtBullet.addEventListener("click", toggleBullet);
ui.fmtNumbered.addEventListener("click", toggleNumbered);
ui.fmtOutdent.addEventListener("click", outdentLines);
ui.fmtIndent.addEventListener("click", indentLines);
ui.fmtUndo.addEventListener("click", undoEdit);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !ui.overlay.hidden) {
    event.preventDefault();
    closeSheet();
  }
});
window.addEventListener("pagehide", flushEditing);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") flushEditing();
  else void maybeStartCapture();
});
window.addEventListener("focus", () => void maybeStartCapture());
const refitActiveEntry = () => {
  if (editingId === null || noteMode !== "edit") return;
  window.setTimeout(() => {
    const input = activeInput();
    if (input && document.activeElement === input) input.scrollIntoView({ block: "nearest" });
  }, 60);
};
window.addEventListener("resize", refitActiveEntry);
window.visualViewport?.addEventListener("resize", refitActiveEntry);
let softKeyboard = false;
let fullViewportHeight = 0;
const isTextEntry = (element: Element | null): boolean =>
  element instanceof HTMLElement && (element.tagName === "TEXTAREA" || element.tagName === "INPUT" || element.isContentEditable);
const syncSoftKeyboard = (): void => {
  const height = window.visualViewport?.height ?? window.innerHeight;
  if (!fullViewportHeight) {
    fullViewportHeight = height;
    return;
  }
  const typing = isTextEntry(document.activeElement);
  if (softKeyboard) {
    if (!typing || height >= fullViewportHeight - 80) {
      softKeyboard = false;
      document.documentElement.classList.remove("kb-open");
    }
  } else if (typing && height < fullViewportHeight - 140) {
    softKeyboard = true;
    document.documentElement.classList.add("kb-open");
  } else {
    fullViewportHeight = height;
  }
};
window.addEventListener("resize", syncSoftKeyboard);
window.visualViewport?.addEventListener("resize", syncSoftKeyboard);
document.addEventListener("focusin", () => window.setTimeout(syncSoftKeyboard, 250));
document.addEventListener("focusout", () => window.setTimeout(syncSoftKeyboard, 250));
syncSoftKeyboard();

nt.on("data", () => void reload());
nt.on("context", (context) => {
  lang = langOf(context.language);
  S = dict(lang);
  applyStaticText();
  if (sheetBuilder && sheetTitleKey) {
    ui.sheetTitle.textContent = S[sheetTitleKey];
    redrawSheet();
  } else if (editingId !== null) {
    refreshNoteBackLayers();
  }
  render();
  // NextTodo 1.9 sends `context` again when the page is already open and its card button is tapped,
  // with the same item; language/theme changes also send it. Handle an item only when it is new or
  // nothing else changed, so changing the language never starts another note.
  const shape = contextShape(context);
  const sameShape = shape === lastContextShape;
  const itemChanged = context.item !== lastContextItem;
  lastContextShape = shape;
  lastContextItem = context.item;
  if (loading) {
    if (context.item) pendingCardItem = context.item;
    return;
  }
  if (context.item && (itemChanged || sameShape)) handleCardItem(context.item);
});

applyStaticText();
void (async () => {
  await loadListUi();
  await reload();
})();
