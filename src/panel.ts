import "./panel.css";
import { MAX_TEXT, loadAll, newNote, noteTitle, saveNote, type Note, type Tag } from "./notes";
import { dict, fmt, langOf, type Lang, type Strings } from "./i18n";

const $ = <T extends Element = HTMLElement>(selector: string): T => {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`Missing element: ${selector}`);
  return found;
};

const ui = {
  title: $("#title"),
  text: $<HTMLTextAreaElement>("#text"),
  chips: $("#chips"),
  status: $("#status"),
  save: $("#save"),
  pinned: $("#pinned"),
  pinnedTitle: $("#pinned-title"),
  pinnedList: $("#pinned-list"),
};

let lang: Lang = langOf(nt.context.language);
let S: Strings = dict(lang);
let notes: Note[] = [];
let tags: Tag[] = [];
let selectedTag: string | null = null;
let saving = false;

function showToast(message: string): void {
  void nt.ui.toast(message);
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

function sortedTags(): Tag[] {
  return [...tags].sort((a, b) => a.created - b.created);
}

function applyStatic(): void {
  document.title = S.panelTitle;
  ui.title.textContent = S.panelTitle;
  ui.text.placeholder = S.panelPlaceholder;
  ui.text.setAttribute("aria-label", S.panelTitle);
  ui.text.maxLength = MAX_TEXT;
  ui.save.textContent = S.save;
  ui.pinnedTitle.textContent = S.pinned;
}

function makeChip(label: string, color: string | null, active: boolean, onSelect: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = active ? "chip on" : "chip";
  button.setAttribute("aria-pressed", String(active));
  const dot = document.createElement("span");
  dot.className = "dot";
  if (color) dot.dataset.color = color;
  const text = document.createElement("span");
  text.textContent = label;
  button.append(dot, text);
  button.addEventListener("click", onSelect);
  return button;
}

function renderChips(): void {
  if (tags.length === 0) {
    ui.chips.hidden = true;
    ui.chips.replaceChildren();
    selectedTag = null;
    return;
  }
  if (selectedTag && !tags.some((tag) => tag.id === selectedTag)) selectedTag = null;
  ui.chips.hidden = false;
  const chips: HTMLElement[] = [
    makeChip(S.panelNoTag, null, selectedTag === null, () => {
      selectedTag = null;
      renderChips();
    }),
  ];
  for (const tag of sortedTags()) {
    chips.push(
      makeChip(tag.name, tag.color, selectedTag === tag.id, () => {
        selectedTag = tag.id;
        renderChips();
      }),
    );
  }
  ui.chips.replaceChildren(...chips);
}

function renderPinned(): void {
  const pinned = notes
    .filter((note) => note.pinned && note.deleted === null && note.archived === null)
    .sort((a, b) => b.updated - a.updated)
    .slice(0, 3);
  ui.pinned.hidden = pinned.length === 0;
  ui.pinnedList.replaceChildren(
    ...pinned.map((note) => {
      const row = document.createElement("div");
      row.className = "pinned-note";
      const tag = note.tag ? tags.find((item) => item.id === note.tag) : undefined;
      if (tag) {
        const dot = document.createElement("span");
        dot.className = "dot";
        dot.dataset.color = tag.color;
        row.append(dot);
      }
      const text = document.createElement("span");
      text.className = "pinned-text";
      text.textContent = noteTitle(note, S.untitled);
      row.append(text);
      return row;
    }),
  );
}

async function reload(): Promise<void> {
  const loaded = await loadAll();
  notes = loaded.notes;
  tags = loaded.tags;
  renderChips();
  renderPinned();
}

async function saveQuick(): Promise<void> {
  if (saving) return;
  const text = ui.text.value.trim();
  if (!text) {
    showToast(S.panelEmpty);
    ui.text.focus();
    return;
  }
  if (text.length > MAX_TEXT) {
    showToast(fmt(S.noteTooLong, { n: MAX_TEXT }));
    return;
  }
  const note = newNote(selectedTag, "text");
  note.text = text;
  saving = true;
  ui.save.setAttribute("disabled", "");
  ui.status.textContent = S.saving;
  try {
    await saveNote(note);
    notes = [note, ...notes];
    ui.text.value = "";
    ui.text.style.height = "";
    ui.status.textContent = S.panelSaved;
    renderPinned();
    showToast(S.panelSaved);
  } catch (error) {
    const message = isFull(error) ? S.storageFull : S.saveFailed;
    ui.status.textContent = errorCode(error) === "too_fast" ? S.waiting : message;
    showToast(message);
  } finally {
    saving = false;
    ui.save.removeAttribute("disabled");
  }
}

ui.save.addEventListener("click", () => void saveQuick());
ui.text.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.isComposing) {
    event.preventDefault();
    void saveQuick();
  }
});
ui.text.addEventListener("input", () => {
  ui.status.textContent = "";
  ui.text.style.height = "auto";
  ui.text.style.height = `${Math.min(ui.text.scrollHeight, 132)}px`;
});

nt.on("data", () => void reload());
nt.on("context", () => {
  lang = langOf(nt.context.language);
  S = dict(lang);
  applyStatic();
  renderChips();
  renderPinned();
});

applyStatic();
void reload();
