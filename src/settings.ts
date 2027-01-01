import "./settings.css";
import { dict, langOf, fmt, type Lang, type Strings } from "./i18n";
import {
  applyDisplayPrefs,
  DEFAULT_PREFS,
  loadPrefs,
  MAX_CUSTOM_HEIGHT,
  MIN_CUSTOM_HEIGHT,
  normalizePrefs,
  savePrefs,
  type DisplayPrefs,
  type CardHeight,
  type EntryHeight,
  type NewNoteDefault,
  type NoteColumns,
  type PinStyle,
  type TagLayout,
} from "./prefs";

const found = document.querySelector<HTMLElement>("#settings");
if (!found) throw new Error("Missing #settings");
const root: HTMLElement = found;

let lang: Lang = langOf(nt.context.language);
let S: Strings = dict(lang);
let prefs: DisplayPrefs = { ...DEFAULT_PREFS };
let saveTimer: number | undefined;
let saving = false;
let pendingSave = false;
let statusKind: "saved" | "failed" | "reset" | null = null;

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function segmented<T extends string>(
  id: string,
  options: { value: T; label: string }[],
  current: T,
  onChange: (value: T) => void,
): HTMLElement {
  const group = document.createElement("nt-segmented");
  group.id = id;
  group.setAttribute("value", current);
  for (const option of options) {
    const item = document.createElement("option");
    item.value = option.value;
    item.textContent = option.label;
    group.append(item);
  }
  group.addEventListener("change", () => onChange(group.getAttribute("value") as T));
  return group;
}

function block(title: string, sub: string, ...children: HTMLElement[]): HTMLDivElement {
  const wrapper = make("div", "setting-block");
  wrapper.append(make("div", "setting-title", title));
  if (sub) wrapper.append(make("div", "setting-sub", sub));
  wrapper.append(...children);
  return wrapper;
}

let statusEl: HTMLElement | null = null;
let customEl: HTMLElement | null = null;
let customInput: HTMLInputElement | null = null;
let customOutput: HTMLOutputElement | null = null;

function setStatus(text: string): void {
  if (statusEl) statusEl.textContent = text;
}

function setStatusKind(kind: "saved" | "failed" | "reset" | null): void {
  statusKind = kind;
  setStatus(kind === "saved" ? S.settingsSaved : kind === "failed" ? S.settingsSaveFailed : kind === "reset" ? S.settingsResetDone : "");
}

function scheduleSave(): void {
  if (saveTimer !== undefined) clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveTimer = undefined;
    void flushSave();
  }, 250);
}

async function flushSave(success: "saved" | "reset" = "saved"): Promise<void> {
  if (saving) {
    pendingSave = true;
    return;
  }
  saving = true;
  try {
    await savePrefs(prefs);
    setStatusKind(success);
  } catch {
    setStatusKind("failed");
  } finally {
    saving = false;
    if (pendingSave) {
      pendingSave = false;
      void flushSave();
    }
  }
}

function updatePrefs(patch: Partial<DisplayPrefs>, save = true): void {
  prefs = normalizePrefs({ ...prefs, ...patch });
  applyDisplayPrefs(prefs);
  syncControls();
  if (save) scheduleSave();
}

function syncControls(): void {
  const columns = root.querySelector<HTMLElement>("#columns");
  if (columns) columns.setAttribute("value", prefs.columns);
  const cardHeight = root.querySelector<HTMLElement>("#card-height");
  if (cardHeight) cardHeight.setAttribute("value", prefs.cardHeight);
  const tagLayout = root.querySelector<HTMLElement>("#tag-layout");
  if (tagLayout) tagLayout.setAttribute("value", prefs.tagLayout);
  const showUntagged = root.querySelector<HTMLElement>("#show-untagged");
  if (showUntagged) showUntagged.setAttribute("value", prefs.showUntagged ? "show" : "hide");
  const height = root.querySelector<HTMLElement>("#entry-height");
  if (height) height.setAttribute("value", prefs.entryHeight);
  const newNote = root.querySelector<HTMLElement>("#new-note");
  if (newNote) newNote.setAttribute("value", prefs.newNote);
  const pinStyle = root.querySelector<HTMLElement>("#pin-style");
  if (pinStyle) pinStyle.setAttribute("value", prefs.pinStyle);
  const bulletStyle = root.querySelector<HTMLElement>("#bullet-style");
  if (bulletStyle) bulletStyle.setAttribute("value", prefs.compactBullets ? "compact" : "standard");
  if (customEl) customEl.hidden = prefs.entryHeight !== "custom";
  if (customInput) customInput.value = String(prefs.entryHeightCustom);
  if (customOutput) customOutput.textContent = fmt(S.heightPx, { n: prefs.entryHeightCustom });
  const preview = root.querySelector<HTMLElement>(".height-preview");
  if (preview) preview.setAttribute("aria-label", S.settingsEntryPreview);
}

function build(): void {
  applyDisplayPrefs(prefs);
  root.replaceChildren();
  const intro = make("p", "settings-intro", S.settingsDeviceNote);
  root.append(intro);

  const columns = segmented<NoteColumns>(
    "columns",
    [
      { value: "auto", label: S.columnsAuto },
      { value: "2", label: S.columns2 },
      { value: "3", label: S.columns3 },
      { value: "4", label: S.columns4 },
    ],
    prefs.columns,
    (value) => updatePrefs({ columns: value }),
  );
  const wall = document.createElement("nt-card");
  wall.setAttribute("label", S.settingsWall);
  wall.append(block(S.settingsColumns, S.settingsColumnsHint, columns));
  const cardHeight = segmented<CardHeight>(
    "card-height",
    [
      { value: "compact", label: S.cardHeightCompact },
      { value: "standard", label: S.cardHeightStandard },
      { value: "relaxed", label: S.cardHeightRelaxed },
    ],
    prefs.cardHeight,
    (value) => updatePrefs({ cardHeight: value }),
  );
  wall.append(block(S.settingsCardHeight, S.settingsCardHeightHint, cardHeight));
  const tagLayout = segmented<TagLayout>(
    "tag-layout",
    [
      { value: "scroll", label: S.tagLayoutScroll },
      { value: "wrap", label: S.tagLayoutWrap },
    ],
    prefs.tagLayout,
    (value) => updatePrefs({ tagLayout: value }),
  );
  wall.append(block(S.settingsTagLayout, S.settingsTagLayoutHint, tagLayout));
  const showUntagged = segmented<"show" | "hide">(
    "show-untagged",
    [
      { value: "show", label: S.untaggedShow },
      { value: "hide", label: S.untaggedHide },
    ],
    prefs.showUntagged ? "show" : "hide",
    (value) => updatePrefs({ showUntagged: value === "show" }),
  );
  wall.append(block(S.settingsUntagged, S.settingsUntaggedHint, showUntagged));
  root.append(wall);

  const height = segmented<EntryHeight>(
    "entry-height",
    [
      { value: "small", label: S.heightSmall },
      { value: "medium", label: S.heightMedium },
      { value: "large", label: S.heightLarge },
      { value: "custom", label: S.heightCustom },
    ],
    prefs.entryHeight,
    (value) => updatePrefs({ entryHeight: value }),
  );
  const custom = make("div", "custom-height");
  customEl = custom;
  const input = make("input");
  customInput = input;
  input.type = "range";
  input.id = "entry-height-custom";
  input.min = String(MIN_CUSTOM_HEIGHT);
  input.max = String(MAX_CUSTOM_HEIGHT);
  input.step = "2";
  input.value = String(prefs.entryHeightCustom);
  input.setAttribute("aria-label", S.heightCustomLabel);
  const output = make("output");
  customOutput = output;
  output.setAttribute("for", "entry-height-custom");
  output.textContent = fmt(S.heightPx, { n: prefs.entryHeightCustom });
  input.addEventListener("input", () => {
    updatePrefs({ entryHeightCustom: Number(input.value), entryHeight: "custom" }, false);
  });
  input.addEventListener("change", () => scheduleSave());
  custom.append(input, output);

  const preview = make("div", "height-preview");
  preview.setAttribute("role", "img");
  preview.setAttribute("aria-label", S.settingsEntryPreview);
  for (const text of [S.settingsPreview1, S.settingsPreview2, S.settingsPreview3]) {
    preview.append(make("div", "height-preview-row", text));
  }

  const entryCard = document.createElement("nt-card");
  entryCard.setAttribute("label", S.settingsEntry);
  entryCard.append(block(S.settingsEntryHeight, S.settingsEntryHeightHint, height, custom, preview));
  root.append(entryCard);

  const pinStyle = segmented<PinStyle>(
    "pin-style",
    [
      { value: "text", label: S.pinText },
      { value: "icon", label: S.pinIcon },
    ],
    prefs.pinStyle,
    (value) => updatePrefs({ pinStyle: value }),
  );
  const bulletStyle = segmented<"compact" | "standard">(
    "bullet-style",
    [
      { value: "compact", label: S.bulletsCompact },
      { value: "standard", label: S.bulletsStandard },
    ],
    prefs.compactBullets ? "compact" : "standard",
    (value) => updatePrefs({ compactBullets: value === "compact" }),
  );
  const contentCard = document.createElement("nt-card");
  contentCard.setAttribute("label", S.settingsCardContent);
  contentCard.append(block(S.settingsPinMark, S.settingsPinMarkHint, pinStyle));
  contentCard.append(block(S.settingsBullets, S.settingsBulletsHint, bulletStyle));
  root.append(contentCard);

  const newNote = segmented<NewNoteDefault>(
    "new-note",
    [
      { value: "ask", label: S.newNoteAsk },
      { value: "entries", label: S.kindEntriesShort },
      { value: "text", label: S.kindTextShort },
    ],
    prefs.newNote,
    (value) => updatePrefs({ newNote: value }),
  );
  const newCard = document.createElement("nt-card");
  newCard.setAttribute("label", S.settingsNewNote);
  newCard.append(block(S.settingsNewNoteDefault, S.settingsNewNoteHint, newNote));
  root.append(newCard);

  const foot = make("div", "settings-foot");
  const reset = document.createElement("nt-button");
  reset.setAttribute("variant", "text");
  reset.id = "reset-settings";
  reset.textContent = S.settingsReset;
  reset.addEventListener("click", async () => {
    const yes = await nt.ui.confirm(S.settingsResetConfirm);
    if (!yes) return;
    updatePrefs({ ...DEFAULT_PREFS }, false);
    setStatusKind("reset");
    await flushSave("reset");
  });
  statusEl = make("span", "settings-status", "");
  statusEl.setAttribute("role", "status");
  setStatusKind(statusKind);
  foot.append(reset, statusEl);
  root.append(foot);
  syncControls();
}

function setOptionLabels(id: string, labels: string[]): void {
  const group = root.querySelector<HTMLElement>(`#${id}`);
  if (!group) return;
  group.querySelectorAll("option").forEach((option, index) => {
    option.textContent = labels[index] ?? "";
  });
}

function renderText(): void {
  setOptionLabels("columns", [S.columnsAuto, S.columns2, S.columns3, S.columns4]);
  setOptionLabels("card-height", [S.cardHeightCompact, S.cardHeightStandard, S.cardHeightRelaxed]);
  setOptionLabels("tag-layout", [S.tagLayoutScroll, S.tagLayoutWrap]);
  setOptionLabels("show-untagged", [S.untaggedShow, S.untaggedHide]);
  setOptionLabels("entry-height", [S.heightSmall, S.heightMedium, S.heightLarge, S.heightCustom]);
  setOptionLabels("pin-style", [S.pinText, S.pinIcon]);
  setOptionLabels("bullet-style", [S.bulletsCompact, S.bulletsStandard]);
  setOptionLabels("new-note", [S.newNoteAsk, S.kindEntriesShort, S.kindTextShort]);
  const titles = root.querySelectorAll<HTMLElement>(".setting-title");
  const subs = root.querySelectorAll<HTMLElement>(".setting-sub");
  const titleTexts = [
    S.settingsColumns,
    S.settingsCardHeight,
    S.settingsTagLayout,
    S.settingsUntagged,
    S.settingsEntryHeight,
    S.settingsPinMark,
    S.settingsBullets,
    S.settingsNewNoteDefault,
  ];
  const subTexts = [
    S.settingsColumnsHint,
    S.settingsCardHeightHint,
    S.settingsTagLayoutHint,
    S.settingsUntaggedHint,
    S.settingsEntryHeightHint,
    S.settingsPinMarkHint,
    S.settingsBulletsHint,
    S.settingsNewNoteHint,
  ];
  titles.forEach((element, index) => {
    element.textContent = titleTexts[index] ?? "";
  });
  subs.forEach((element, index) => {
    element.textContent = subTexts[index] ?? "";
  });
  root.querySelectorAll("nt-card").forEach((card, index) => {
    card.setAttribute("label", [S.settingsWall, S.settingsEntry, S.settingsCardContent, S.settingsNewNote][index] ?? "");
  });
  const intro = root.querySelector<HTMLElement>(".settings-intro");
  if (intro) intro.textContent = S.settingsDeviceNote;
  const rows = root.querySelectorAll<HTMLElement>(".height-preview-row");
  [S.settingsPreview1, S.settingsPreview2, S.settingsPreview3].forEach((text, index) => {
    if (rows[index]) rows[index].textContent = text;
  });
  const preview = root.querySelector<HTMLElement>(".height-preview");
  if (preview) preview.setAttribute("aria-label", S.settingsEntryPreview);
  const reset = root.querySelector<HTMLElement>("#reset-settings");
  if (reset) reset.textContent = S.settingsReset;
  if (customInput) customInput.setAttribute("aria-label", S.heightCustomLabel);
  if (customOutput) customOutput.textContent = fmt(S.heightPx, { n: prefs.entryHeightCustom });
  setStatusKind(statusKind);
}

async function start(): Promise<void> {
  prefs = await loadPrefs();
  build();
  nt.on("data", () => {
    void loadPrefs().then((next) => {
      prefs = next;
      applyDisplayPrefs(prefs);
      syncControls();
    });
  });
  nt.on("context", (context) => {
    lang = langOf(context.language);
    S = dict(lang);
    renderText();
  });
}

void start();
