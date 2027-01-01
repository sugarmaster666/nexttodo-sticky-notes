// Functional checks of the built page against the mock `nt`, driven through Chrome DevTools Protocol.
// Run after `npm run build && node preview/build.mjs`: node preview/test.mjs
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { launch, serve } from "./cdp.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const server = await serve(root);
const browser = await launch({ port: 9342 });

let passed = 0;
function assert(condition, message) {
  if (!condition) throw new Error(`FAIL: ${message}`);
  passed += 1;
  console.log(`ok - ${message}`);
}

const click = (selector) => browser.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
const clickText = (selector, text) =>
  browser.evaluate(`(() => {
    const el = [...document.querySelectorAll(${JSON.stringify(selector)})].find((item) => item.textContent.includes(${JSON.stringify(text)}));
    if (!el) return false;
    el.click();
    return true;
  })()`);
const setValue = (selector, value) =>
  browser.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    el.value = ${JSON.stringify(value)};
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  })()`);
const startNote = async (kind) => {
  await click("#fab");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  await clickText(".kind-option", kind);
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-edit"`);
};
const selectFirstTwo = async () => {
  for (let index = 0; index < 2; index += 1) {
    await browser.evaluate(`document.querySelectorAll('.note-card')[${index}].click()`);
    await browser.wait(100);
  }
  await browser.waitFor("document.querySelectorAll('.note-card.selected').length === 2");
  return browser.evaluate("[...document.querySelectorAll('.note-card.selected')].map((el) => el.dataset.id)");
};
const keys = () => browser.evaluate("window.__mock.storage.keys()");
const get = (key) =>
  browser.evaluate(
    `(() => { const value = localStorage.getItem("sticky-preview:" + ${JSON.stringify(key)}); return value == null ? undefined : JSON.parse(value); })()`,
  );
const prefs = () =>
  browser.evaluate(
    `(() => { const value = localStorage.getItem("sticky-preview:ui:prefs"); return value == null ? undefined : JSON.parse(value); })()`,
  );
const count = (selector) => browser.evaluate(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
const view = () => browser.evaluate("document.querySelector('#app')?.dataset.view");
const entryValues = () => browser.evaluate(`[...document.querySelectorAll('.entry-input')].map((el) => el.value)`);
const setEntry = (index, value) =>
  browser.evaluate(`(() => {
    const el = document.querySelector('.entry-input[data-index="${index}"]');
    if (!el) return false;
    el.value = ${JSON.stringify(value)};
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  })()`);
const selectEntry = (index, start, end) =>
  browser.evaluate(`(() => {
    const el = document.querySelector('.entry-input[data-index="${index}"]');
    if (!el) return false;
    el.focus();
    el.setSelectionRange(${start}, ${end});
    return true;
  })()`);
const pressEnterInEntry = (index) =>
  browser.evaluate(`(() => {
    const el = document.querySelector('.entry-input[data-index="${index}"]');
    if (!el) return [];
    el.focus();
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    return [...document.querySelectorAll('.entry-input')].map((item) => item.value);
  })()`);
const trimEntriesTo = async (wanted) => {
  while ((await count(".entry-input")) > wanted) {
    await browser.evaluate(`document.querySelector('#entries-edit-list .entry-edit:last-child .entry-delete').click()`);
    await browser.wait(120);
  }
};
const centerOf = (selector) =>
  browser.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, top: rect.top, bottom: rect.bottom };
  })()`);
const dragEntry = async (fromIndex, toIndex) => {
  const handle = await centerOf(`#entries-edit-list .entry-edit:nth-child(${fromIndex + 1}) .entry-handle`);
  const target = await centerOf(`#entries-edit-list .entry-edit:nth-child(${toIndex + 1})`);
  if (!handle || !target) throw new Error("drag target missing");
  const targetY = toIndex < fromIndex ? target.top + 4 : target.bottom - 4;
  await browser.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: handle.x, y: handle.y, id: 1 }] });
  await browser.wait(50);
  for (let step = 1; step <= 6; step += 1) {
    const y = handle.y + ((targetY - handle.y) * step) / 6;
    await browser.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: handle.x, y, id: 1 }] });
    await browser.wait(30);
  }
  await browser.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await browser.wait(200);
};
const dragTag = async (fromIndex, toIndex) => {
  const info = await browser.evaluate(`(() => {
    const rows = [...document.querySelectorAll('.tag-list > .tag-manage-row')];
    const handle = rows[${fromIndex}]?.querySelector('.tag-drag-handle');
    const target = rows[${toIndex}];
    if (!handle || !target) return null;
    const hr = handle.getBoundingClientRect();
    const tr = target.getBoundingClientRect();
    return { x: hr.left + hr.width / 2, y: hr.top + hr.height / 2, targetY: ${toIndex < fromIndex ? "tr.top + 4" : "tr.bottom - 4"} };
  })()`);
  if (!info) throw new Error("tag drag target missing");
  await browser.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: info.x, y: info.y, id: 1 }] });
  await browser.wait(50);
  for (let step = 1; step <= 6; step += 1) {
    const y = info.y + ((info.targetY - info.y) * step) / 6;
    await browser.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: info.x, y, id: 1 }] });
    await browser.wait(30);
  }
  await browser.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await browser.wait(250);
};
const dragNote = async (fromIndex, toIndex) => {
  const info = await browser.evaluate(`(() => {
    const cells = [...document.querySelectorAll('#grid .note-cell')];
    const handle = cells[${fromIndex}]?.querySelector('.note-drag-handle');
    const target = cells[${toIndex}];
    if (!handle || !target) return null;
    const hr = handle.getBoundingClientRect();
    const tr = target.getBoundingClientRect();
    return {
      x: hr.left + hr.width / 2,
      y: hr.top + hr.height / 2,
      targetX: ${toIndex < fromIndex ? "tr.left + 4" : "tr.right - 4"},
      targetY: tr.top + tr.height / 2,
    };
  })()`);
  if (!info) throw new Error("note drag target missing");
  await browser.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: info.x, y: info.y, id: 1 }] });
  await browser.wait(50);
  for (let step = 1; step <= 8; step += 1) {
    const x = info.x + ((info.targetX - info.x) * step) / 8;
    const y = info.y + ((info.targetY - info.y) * step) / 8;
    await browser.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y, id: 1 }] });
    await browser.wait(30);
  }
  await browser.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await browser.wait(250);
};

try {
  await browser.setViewport(390, 844, 2, true);
  await browser.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });

  /* ---------------------------------------------------------- page: notes */
  await browser.navigate(`${server.url}/preview/page.html?fresh=1&lang=zh`);
  await browser.waitFor("!document.querySelector('#empty').hidden");
  assert((await view()) === "list", "empty page opens on the list");
  assert((await browser.evaluate("document.querySelector('#search').placeholder")) === "搜索便签", "search placeholder is in Chinese");

  // Create a tag.
  await click(".add-chip");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  assert(await browser.evaluate("document.querySelector('#tag-name') === null"), "opening the tag sheet shows the list, not a new-tag form");
  assert(await browser.evaluate("document.activeElement !== document.querySelector('#tag-search')"), "opening the tag sheet does not raise the keyboard");
  await click(".tag-add-row");
  await browser.waitFor("document.querySelector('#tag-name') !== null");
  assert((await count(".swatch.default.on")) === 1, "a new tag starts with the theme's default colour");
  await setValue("#tag-name", "测试");
  await click('.swatch[data-color="green"]');
  await browser.evaluate(`document.querySelector('#tag-name').dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }))`);
  await browser.waitFor("document.querySelectorAll('.tag-pick-row').length === 1 && document.querySelector('#tag-name') === null");
  assert(await browser.evaluate("!document.querySelector('#overlay').hidden"), "Enter adds the tag and returns to the tag list");
  const tagKey = (await keys()).find((key) => key.startsWith("tag:"));
  const tag = await get(tagKey);
  assert(tag.name === "测试" && tag.color === "green", "tag is saved with its name and colour");
  await click("#sheet-close");
  await browser.waitFor("document.querySelector('#overlay').hidden");

  // New note opens in entry editing mode with one entry.
  await click("#fab");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  assert((await count(".kind-option")) === 2, "New note asks which kind of note to make");
  assert(await browser.evaluate("[...document.querySelectorAll('.kind-option')].some((el) => el.textContent.includes('整篇便签'))"), "the choice includes a free note");
  await clickText(".kind-option", "条目便签");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-edit"`);
  assert((await count(".entry-input")) === 1, "new note opens with one entry field");
  assert((await browser.evaluate("document.querySelector('#pin-label').textContent")) === "置顶", "pin button has a text label");
  await setValue("#title-input", "测试标题");
  await setEntry(0, "第一条便签");
  assert(Number(await browser.evaluate("getComputedStyle(document.querySelector('#title-input')).fontWeight")) >= 600, "the title is bold");

  // Markdown toolbar works on the focused entry.
  await selectEntry(0, 0, "第一条便签".length);
  await click("#fmt-bullet");
  assert((await entryValues())[0] === "- 第一条便签", "bullet list prefixes the entry");
  await click("#fmt-numbered");
  assert((await entryValues())[0] === "1. 第一条便签", "numbered list replaces the bullet prefix");
  await click("#fmt-checkbox");
  assert((await entryValues())[0] === "- [ ] 第一条便签", "checkbox list adds Markdown checkboxes");
  await click("#fmt-undo");
  assert((await entryValues())[0] === "1. 第一条便签", "undo restores the previous entry text");
  await click("#fmt-undo");
  assert((await entryValues())[0] === "- 第一条便签", "undo steps back through toolbar edits");
  await click("#fmt-undo");
  assert((await entryValues())[0] === "第一条便签", "undo steps back through toolbar edits again");
  await click("#fmt-undo");
  assert((await entryValues())[0] === "", "undo also reverts typing");
  assert(await browser.evaluate("document.querySelector('#fmt-undo').disabled === true"), "undo is disabled when there is nothing left");
  assert(await browser.evaluate("document.querySelector('#fmt-undo svg path').getAttribute('d').startsWith('M9 14')"), "the undo button uses the left-turning arrow");

  // Enter continues checkboxes and lists, and an empty item leaves the list.
  await setEntry(0, "- [ ] 第一项");
  await selectEntry(0, "- [ ] 第一项".length, "- [ ] 第一项".length);
  let values = await pressEnterInEntry(0);
  assert(values.length === 2 && values[1] === "- [ ] ", "Enter adds the next checkbox entry");
  await setEntry(1, "- [ ] 第二项");
  await selectEntry(1, "- [ ] 第二项".length, "- [ ] 第二项".length);
  values = await pressEnterInEntry(1);
  assert(values.length === 3 && values[2] === "- [ ] ", "Enter continues the checkbox list");
  values = await pressEnterInEntry(2);
  assert(values.length === 3 && values[2] === "", "Enter on an empty item leaves the list");
  await setEntry(0, "1. 第一项");
  await selectEntry(0, "1. 第一项".length, "1. 第一项".length);
  values = await pressEnterInEntry(0);
  assert(values[1] === "2. ", "Enter continues a numbered list and counts up");
  await trimEntriesTo(1);
  await setEntry(0, "- [ ] 任务一");
  await click("#add-entry");
  assert((await count(".entry-input")) === 2, "Add item adds an entry");
  await setEntry(0, "第二条便签");
  // Long-press drag the second entry above the first.
  await dragEntry(1, 0);
  await browser.waitFor(`document.querySelectorAll('.entry-input')[0].value === "- [ ] 任务一"`);
  assert((await entryValues())[1] === "第二条便签", "long-press dragging the handle reorders entries");
  // Arrow keys on the handle move an entry too.
  await browser.evaluate(`document.querySelector('#entries-edit-list .entry-edit:nth-child(1) .entry-handle').dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }))`);
  await browser.waitFor(`document.querySelectorAll('.entry-input')[0].value === "第二条便签"`);
  await browser.evaluate(`document.querySelector('#entries-edit-list .entry-edit:nth-child(2) .entry-handle').dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }))`);
  await browser.waitFor(`document.querySelectorAll('.entry-input')[0].value === "- [ ] 任务一"`);
  assert((await entryValues())[1] === "第二条便签", "arrow keys on the handle move an entry");

  // View mode shows the entries separately; checkboxes can be ticked there.
  await click("#mode-btn");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  assert((await count("#entries-view .entry")) === 2, "the note view lists entries separately");
  assert(await browser.evaluate("window.__mock.layers.at(-1).title === null"), "the note view does not add a redundant title");
  await browser.waitFor("document.querySelectorAll('#entries-view nt-markdown')[0].shadowRoot.querySelector('.box') !== null");
  await browser.evaluate("document.querySelectorAll('#entries-view nt-markdown')[0].shadowRoot.querySelector('.box').click()");
  await browser.waitFor("window.__mock.storage.keys().filter((key) => key.startsWith('note:')).some((key) => window.__mock.storage.get(key).text.includes('- [x] 任务一'))", 6000);
  assert(true, "ticking a checkbox in the note view saves the Markdown");
  await browser.waitFor("window.__mock.storage.keys().some((key) => key.startsWith('note:'))", 6000);
  const noteKey = (await keys()).find((key) => key.startsWith("note:"));
  await browser.waitFor(`window.__mock.storage.get(${JSON.stringify(noteKey)}).title === '测试标题'`, 6000);

  // Title, pin and tag.
  let note = await get(noteKey);
  assert(note.title === "测试标题" && note.text.includes("- [x] 任务一"), "title and entries are autosaved");
  await click("#pin-btn");
  await browser.wait(400);
  note = await get(noteKey);
  assert(note.pinned === true, "pin is saved");
  assert((await browser.evaluate("document.querySelector('#pin-label').textContent")) === "已置顶", "pin button shows the pinned state");
  await click("#tag-picker .tag-chip");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  await clickText(".tag-row", "测试");
  await browser.waitFor("document.querySelector('#overlay').hidden");
  await browser.wait(400);
  note = await get(noteKey);
  assert(note.tag === tagKey.slice(4), "tag is set on the note");
  assert(await browser.evaluate("!document.querySelector('#note-paper').hasAttribute('data-color')"), "the note paper keeps the theme background instead of the tag colour");

  // Android back from view mode closes the note.
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);
  assert((await count(".note-card")) === 1, "note card shows after the note view closes");
  assert(await browser.evaluate("document.querySelector('.note-card').textContent.includes('测试标题')"), "card shows the title");
  assert(Number(await browser.evaluate("getComputedStyle(document.querySelector('.note-title')).fontWeight")) >= 600, "card title is bold");
  assert(await browser.evaluate("getComputedStyle(document.querySelector('.note-title')).flexShrink === '0'"), "card titles are never shrunk by the preview");
  assert(await browser.evaluate("document.querySelector('.note-card .pin-mark').textContent === '置顶'"), "card shows the pinned mark");
  assert(await browser.evaluate("document.querySelector('.note-card .note-foot .note-tag') !== null"), "card tag sits in the footer row");
  assert(await browser.evaluate("getComputedStyle(document.querySelector('.note-card')).height === '156px'"), "cards have a fixed height");
  assert(await browser.evaluate("document.querySelector('.note-card .note-text').tagName === 'NT-MARKDOWN'"), "card preview renders Markdown");
  assert(await browser.evaluate("document.querySelector('.note-card .note-text').getAttribute('text').includes('- [x] 任务一')"), "card preview keeps the Markdown source of the note");
  assert(await browser.evaluate("document.querySelector('.note-card .note-text').getAttribute('text') === '- [x] 任务一\\n• 第二条便签'"), "card preview uses compact bullets for plain entries");
  await browser.waitFor("document.querySelector('.note-card .note-text').shadowRoot !== null");
  assert(await browser.evaluate("document.querySelector('.note-card .note-text').shadowRoot.textContent.includes('• 第二条便签')"), "the compact bullet renders as inline text beside checkboxes");

  // A title-only note is saved, shown and can be opened again.
  await startNote("条目便签");
  await setValue("#title-input", "只有标题");
  await browser.waitFor("window.__mock.storage.keys().filter((key) => key.startsWith('note:')).some((key) => window.__mock.storage.get(key).title === '只有标题')", 6000);
  await click("#mode-btn");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  assert((await browser.evaluate("document.querySelector('#entries-view .entries-empty') !== null")), "a title-only note shows no items yet");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);
  assert((await count(".note-card")) === 2, "a title-only note is kept in the list");
  assert(await browser.evaluate("[...document.querySelectorAll('.note-card')].some((el) => el.textContent.includes('只有标题'))"), "the title-only card shows its title");
  await browser.evaluate(`[...document.querySelectorAll('.note-card')].find((el) => el.textContent.includes('只有标题')).click()`);
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  assert((await browser.evaluate("document.querySelector('#title-input').value")) === "只有标题", "the title-only note opens with its title");
  const keyboardBeforePencil = await browser.evaluate("window.__mock.keyboardCalls");
  await click("#mode-btn");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-edit"`);
  assert(await browser.evaluate("document.querySelector('#tag-picker').hidden === true && document.querySelector('#note-meta').hidden === true && document.querySelector('#editor-foot').hidden === true"), "edit mode hides the tag row, meta line and footer to leave room for the keyboard");
  assert(await browser.evaluate(`window.__mock.keyboardCalls === ${keyboardBeforePencil}`), "entering edit mode with the pencil does not ask for the keyboard");
  assert(await browser.evaluate("!document.activeElement || !document.activeElement.classList.contains('entry-input')"), "entering edit mode with the pencil does not pop the keyboard by itself");
  await selectEntry(0, 0, 0);
  assert(await browser.evaluate("document.activeElement.classList.contains('entry-input') === true"), "tapping an entry focuses it");
  await setValue("#title-input", "");
  await click("#mode-btn");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);
  await browser.waitFor("document.querySelectorAll('.note-card').length === 1");
  assert(true, "an emptied note is removed when editing ends");

  // Clearing all entries (and then the title) must not close the note editor.
  await click(".note-card");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  await click("#mode-btn");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-edit"`);
  await setEntry(0, "");
  await setEntry(1, "");
  await browser.waitFor(`window.__mock.storage.get(${JSON.stringify(noteKey)}).text === ""`, 6000);
  await browser.wait(300);
  assert((await view()) === "note-edit", "clearing all entries keeps the editor open");
  await setValue("#title-input", "");
  await browser.waitFor(`window.__mock.storage.get(${JSON.stringify(noteKey)}).title === ""`, 6000);
  await browser.wait(300);
  assert((await view()) === "note-edit", "clearing the title too keeps the editor open");
  await setValue("#title-input", "测试标题");
  await setEntry(0, "第一条便签");
  await setEntry(1, "第二行");
  await browser.waitFor(`window.__mock.storage.get(${JSON.stringify(noteKey)}).text.includes('第二行')`, 6000);
  await click("#mode-btn");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  assert((await count("#entries-view .entry")) === 2, "entries come back after editing");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);
  assert((await count(".note-card")) === 1, "the note is still there after the editor closes");

  // Search and tag filter.
  await setValue("#search", "测试标题");
  assert((await count(".note-card")) === 1, "search finds the note by title");
  await setValue("#search", "第二行");
  assert((await count(".note-card")) === 1, "search finds the note by body");
  await setValue("#search", "不存在");
  await browser.waitFor("!document.querySelector('#empty').hidden");
  await setValue("#search", "");
  await clickText("#chips .chip", "测试");
  assert((await count(".note-card")) === 1, "tag filter shows the tagged note");
  await clickText("#chips .chip", "全部");

  // Existing notes open in view mode; Archive and unarchive.
  await click(".note-card");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  assert((await count("#entries-view .entry")) === 2, "existing note opens as separate entries");
  assert(await browser.evaluate("getComputedStyle(document.querySelector('#entries-view .entry')).alignItems === 'center'"), "entry rows centre their text vertically");
  await click("#more-btn");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  await clickText(".menu-row", "归档");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);
  assert((await count(".note-card")) === 0, "archived note leaves the main list");
  await click("#more-btn");
  await clickText(".menu-row", "归档");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "archive"`);
  assert((await count(".note-card")) === 1, "archived note is listed under Archive");
  await click(".note-card");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  await click("#more-btn");
  await clickText(".menu-row", "取消归档");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "archive"`);
  assert((await count(".note-card")) === 0, "unarchived note leaves Archive");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);
  assert((await count(".note-card")) === 1, "note is back in the main list");

  // Trash, read-only note view, restore.
  await click(".note-card");
  await click("#more-btn");
  await clickText(".menu-row", "移到回收站");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);
  assert((await count(".note-card")) === 0, "trashed note leaves the main list");
  await click("#more-btn");
  await clickText(".menu-row", "回收站");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "trash"`);
  assert((await count(".note-card")) === 1, "trashed note is listed under Trash");
  await click(".note-card");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  assert(await browser.evaluate("document.querySelector('#mode-btn').hidden === true && document.querySelector('#title-input').readOnly === true"), "trashed note is read-only");
  assert(await browser.evaluate("!document.querySelector('#entries-view nt-markdown').hasAttribute('checkable')"), "trashed note checkboxes are not tickable");
  await click("#more-btn");
  await clickText(".menu-row", "恢复");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "trash"`);
  assert((await count(".note-card")) === 0, "restored note leaves Trash");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);
  assert((await count(".note-card")) === 1, "restored note is back in the main list");

  // Entry menu: delete the second entry in view mode.
  await click(".note-card");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  await browser.evaluate("window.__mock.nextChoose = 'delete'");
  await browser.evaluate(`document.querySelectorAll('#entries-view .entry-menu')[1].click()`);
  await browser.waitFor(`document.querySelectorAll('#entries-view .entry').length === 1`);
  assert((await browser.evaluate("document.querySelector('#entries-view nt-markdown').getAttribute('text')")) === "第一条便签", "the entry menu deletes one entry");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);

  // Export and import.
  await click("#more-btn");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  await clickText(".menu-row", "导出");
  await browser.waitFor("window.__mock.saved !== null");
  const exported = JSON.parse(await browser.evaluate("window.__mock.saved.text"));
  assert(exported.format === "nexttodo-sticky-notes" && exported.notes.length === 1 && exported.tags.length === 1, "export has the note and the tag");
  assert(exported.notes[0].title === "测试标题", "export keeps the title");

  await browser.evaluate(`window.__mock.nextImportFiles = [new File([JSON.stringify({
    format: "nexttodo-sticky-notes", version: 1, exportedAt: new Date().toISOString(),
    notes: [{ id: "imp-1", title: "导入标题", text: "导入的便签\\n第二行", tag: null, created: Date.now(), updated: Date.now(), pinned: false, archived: null, deleted: null }],
    tags: [],
  })], "import.json", { type: "application/json" })]`);
  await click("#more-btn");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  await clickText(".menu-row", "导入");
  await browser.waitFor("window.__mock.storage.keys().includes('note:imp-1')");
  await browser.waitFor("document.querySelectorAll('.note-card').length === 2");
  assert((await get("note:imp-1")).title === "导入标题", "import reads the title");

  // Delete the tag: its notes become untagged in the UI.
  await browser.evaluate("window.__mock.confirmResult = true");
  await click(".add-chip");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  await clickText(".tag-row", "测试");
  await browser.waitFor("document.querySelector('#tag-name') !== null");
  await click(".tag-delete-btn");
  await browser.waitFor("window.__mock.storage.keys().filter((key) => key.startsWith('tag:')).length === 0");
  await click("#sheet-close");
  await browser.waitFor("document.querySelector('#overlay').hidden");
  await browser.evaluate(`[...document.querySelectorAll('.note-card')].find((el) => el.textContent.includes('测试标题')).click()`);
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  assert(await browser.evaluate("document.querySelector('#tag-picker .tag-chip').textContent.includes('未分类')"), "deleted tag shows the note as untagged");
  assert(await browser.evaluate("!document.querySelector('#note-paper').hasAttribute('data-color')"), "the note paper stays on the theme background when the tag is gone");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);

  // Permanent delete from Trash.
  await browser.evaluate(`[...document.querySelectorAll('.note-card')].find((el) => el.textContent.includes('测试标题')).click()`);
  await click("#more-btn");
  await clickText(".menu-row", "移到回收站");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);
  await click("#more-btn");
  await clickText(".menu-row", "回收站");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "trash"`);
  await click(".note-card");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  await click("#more-btn");
  await clickText(".menu-row", "彻底删除");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "trash"`);
  await browser.waitFor(`!window.__mock.storage.keys().includes(${JSON.stringify(noteKey)})`);
  assert(true, "permanent delete removes the note from storage");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);

  // Free note: one text box, blank lines kept, and converting between kinds.
  await startNote("整篇便签");
  assert(await browser.evaluate("document.querySelector('.text-edit .text-input') !== null"), "a free note opens one text box");
  assert(await browser.evaluate("document.querySelector('#add-entry').hidden === true"), "a free note has no Add item button");
  await setValue("#title-input", "整篇测试");
  const freeText = "第一段\n\n第二段";
  await browser.evaluate(`(() => {
    const el = document.querySelector('.text-input');
    el.value = ${JSON.stringify(freeText)};
    el.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await browser.waitFor(`window.__mock.storage.keys().some((key) => key.startsWith('note:') && window.__mock.storage.get(key).title === '整篇测试' && window.__mock.storage.get(key).kind === 'text' && window.__mock.storage.get(key).text.includes('\\n\\n'))`, 6000);
  assert(true, "free note keeps blank lines and saves as a text note");
  assert(await browser.evaluate("!document.querySelector('#format-bar').hidden"), "the format bar is available while editing a free note");
  const textEnter = async (value, caret = value.length, shift = false) =>
    browser.evaluate(`(() => {
      const el = document.querySelector('.text-input');
      el.value = ${JSON.stringify(value)};
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.focus();
      el.setSelectionRange(${caret}, ${caret});
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: ${shift}, bubbles: true, cancelable: true }));
      return { value: el.value, caret: el.selectionStart };
    })()`);
  let entered = await textEnter("- 第一项");
  assert(entered.value === "- 第一项\n- " && entered.caret === "- 第一项\n- ".length, "Enter continues a bullet list in a free note");
  entered = await textEnter("1. 第一项");
  assert(entered.value === "1. 第一项\n2. " && entered.caret === "1. 第一项\n2. ".length, "Enter continues a numbered list in a free note and counts up");
  entered = await textEnter("- [ ] 第一项");
  assert(entered.value === "- [ ] 第一项\n- [ ] " && entered.caret === "- [ ] 第一项\n- [ ] ".length, "Enter continues a checkbox list in a free note");
  entered = await textEnter("- 第一项", "- 第一项".length, true);
  assert(entered.value === "- 第一项\n" && entered.caret === "- 第一项\n".length, "Shift+Enter in a free note inserts a plain line break");
  entered = await textEnter("- ");
  assert(entered.value === "" && entered.caret === 0, "Enter on an empty list item leaves the list in a free note");
  entered = await textEnter("普通文字");
  assert(entered.value === "普通文字", "Enter outside a list in a free note is left to the text box");
  await browser.evaluate(`(() => {
    const el = document.querySelector('.text-input');
    el.value = ${JSON.stringify(freeText)};
    el.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await browser.setViewport(390, 500, 2, true);
  await browser.wait(300);
  assert(await browser.evaluate("document.documentElement.classList.contains('kb-open')"), "the page notices a shrunken viewport while typing");
  assert(await browser.evaluate("getComputedStyle(document.querySelector('#format-bar')).display !== 'none'"), "the format bar stays above the keyboard");
  assert(await browser.evaluate("getComputedStyle(document.querySelector('.fmt-btn')).height === '38px'"), "the format toolbar is compact");
  await browser.setViewport(390, 844, 2, true);
  await browser.wait(300);
  assert(await browser.evaluate("!document.documentElement.classList.contains('kb-open')"), "the keyboard state clears");
  assert(await browser.evaluate("getComputedStyle(document.querySelector('#format-bar')).display !== 'none'"), "the format bar is still there when the keyboard closes");
  await click("#mode-btn");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  assert((await count("#entries-view .text-body")) === 1, "a free note shows one rendered body");
  assert((await count("#entries-view .entry")) === 0, "a free note has no entry rows");
  assert(
    await browser.evaluate("document.querySelector('#entries-view .text-body').getAttribute('text') === '第一段\\n\\n第二段'"),
    "a free note view does not add entry bullets",
  );
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);
  assert(await browser.evaluate(`[...document.querySelectorAll('.note-card')].find((el) => el.textContent.includes('整篇测试')).querySelector('.note-text').getAttribute('text') === '第一段\\n第二段'`), "free note card preview does not add entry bullets");
  await browser.evaluate(`[...document.querySelectorAll('.note-card')].find((el) => el.textContent.includes('整篇测试')).click()`);
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  await click("#more-btn");
  await clickText(".menu-row", "转为条目便签");
  await browser.waitFor(`window.__mock.storage.keys().some((key) => key.startsWith('note:') && window.__mock.storage.get(key).title === '整篇测试' && window.__mock.storage.get(key).kind === 'entries')`, 6000);
  assert((await count("#entries-view .entry")) === 2, "turning a free note into entries splits its lines");
  await click("#more-btn");
  assert(await browser.evaluate("[...document.querySelectorAll('.menu-row')].some((el) => el.textContent.includes('转为整篇便签'))"), "an entry note offers turning back into a free note");
  await click("#sheet-close");
  await browser.waitFor("document.querySelector('#overlay').hidden");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);

  // One more note to keep after the bulk actions.
  await startNote("条目便签");
  await setValue("#title-input", "保留便签");
  await setEntry(0, "留着");
  await browser.waitFor("window.__mock.storage.keys().some((key) => key.startsWith('note:') && window.__mock.storage.get(key).title === '保留便签')", 6000);
  await click("#mode-btn");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);

  // More tags, and the tag sheet lists every tag.
  await click(".add-chip");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  const beforeTags = (await keys()).filter((key) => key.startsWith("tag:")).length;
  const extraTags = [["批量标签", "blue"], ["默认色", null], ["标签二", "red"], ["标签三", "teal"], ["标签四", "purple"], ["标签五", "pink"], ["标签六", "orange"], ["标签七", "green"], ["标签八", "amber"], ["标签九", "cyan"], ["标签十", "indigo"], ["标签十一", "brown"]];
  let rowsAdded = 0;
  for (const [name, color] of extraTags) {
    await click(".tag-add-row");
    await browser.waitFor("document.querySelector('#tag-name') !== null");
    await setValue("#tag-name", name);
    if (color) await click(`.swatch[data-color="${color}"]`);
    await browser.evaluate(`document.querySelector('#tag-name').dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }))`);
    rowsAdded += 1;
    await browser.waitFor(`document.querySelectorAll('.tag-pick-row').length === ${beforeTags + rowsAdded} && document.querySelector('#tag-name') === null`);
  }
  const defaultTag = (await keys()).filter((key) => key.startsWith("tag:")).map((key) => get(key));
  assert((await Promise.all(defaultTag)).some((item) => item.name === "默认色" && item.color === null), "a tag can keep the theme's default colour");
  // A custom colour is kept, and shown in the list and filter chips.
  await click(".tag-add-row");
  await browser.waitFor("document.querySelector('#tag-name') !== null");
  await setValue("#tag-name", "自定义色");
  await click('.swatch[data-custom="1"]');
  await browser.waitFor("document.querySelector('.color-picker') !== null");
  await setValue(".color-fields input", "123456");
  await clickText("#sheet-body nt-button", "添加");
  await browser.waitFor("document.querySelector('#tag-name') === null && [...document.querySelectorAll('.tag-pick-row')].some((el) => el.textContent.includes('自定义色'))");
  const customTag = (await keys()).filter((key) => key.startsWith("tag:")).map((key) => get(key));
  assert((await Promise.all(customTag)).some((item) => item.name === "自定义色" && item.color === "#123456"), "a custom tag colour is saved");
  assert(await browser.evaluate("[...document.querySelectorAll('.tag-pick-row')].find((el) => el.textContent.includes('自定义色'))?.querySelector('.dot')?.style.getPropertyValue('--note-color') === '#123456'"), "the tag list shows the custom colour");
  await click("#sheet-close");
  await browser.waitFor("document.querySelector('#overlay').hidden");
  assert(await browser.evaluate("[...document.querySelectorAll('#chips .chip')].find((el) => el.textContent.includes('自定义色'))?.style.getPropertyValue('--note-color') === '#123456'"), "the filter chip shows the custom colour");
  await click(".add-chip");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  assert(await browser.evaluate("!document.querySelector('#overlay').hidden"), "adding tags keeps the tag sheet open");
  const tagTotal = (await keys()).filter((key) => key.startsWith("tag:")).length;
  assert((await count(".tag-pick-row")) === tagTotal, "the tag sheet lists every saved tag");
  assert(tagTotal >= beforeTags + extraTags.length, "several tags are listed");
  await click(".tag-add-row");
  await browser.waitFor("document.querySelector('#tag-name') !== null");
  await setValue("#tag-name", "批量标签");
  await click('.swatch[data-color="red"]');
  await browser.evaluate(`document.querySelector('#tag-name').dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }))`);
  await browser.wait(250);
  assert((await keys()).filter((key) => key.startsWith("tag:")).length === tagTotal, "a duplicate tag name is not added");
  assert(await browser.evaluate("!document.querySelector('#overlay').hidden"), "the duplicate attempt stays on the tag sheet");
  assert(await browser.evaluate("document.querySelector('#tag-name') !== null"), "the duplicate attempt keeps the tag form open");
  await clickText("#sheet-body nt-button", "取消");
  await browser.waitFor("document.querySelector('#tag-name') === null");
  assert(await browser.evaluate("(() => { const body = document.querySelector('.sheet-body'); return body.scrollHeight > body.clientHeight + 20; })()"), "the tag list scrolls when it has many tags");
  await browser.evaluate("(() => { const body = document.querySelector('.sheet-body'); body.scrollTop = body.scrollHeight; })()");
  await browser.wait(120);
  assert(await browser.evaluate("(() => { const body = document.querySelector('.sheet-body').getBoundingClientRect(); const rows = [...document.querySelectorAll('.tag-pick-row')]; const last = rows[rows.length - 1].getBoundingClientRect(); return last.bottom <= body.bottom + 1 && last.top >= body.top - 1; })()"), "the last tag can be scrolled into view");
  await click("#sheet-close");
  await browser.waitFor("document.querySelector('#overlay').hidden");

  // From a note, search or create a tag in the picker; a new tag is assigned at once.
  const pickerNoteId = await browser.evaluate("document.querySelector('.note-card').dataset.id");
  await click(".note-card");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  await click("#tag-picker .tag-chip");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  await setValue("#tag-search", "快捷新建");
  await click(".tag-add-row");
  await browser.waitFor("document.querySelector('#tag-name')?.value === '快捷新建'");
  await click('.swatch[data-color="teal"]');
  await clickText("#sheet-body nt-button", "添加");
  await browser.waitFor("document.querySelector('#overlay').hidden");
  await browser.waitFor(`Boolean(window.__mock.storage.get(${JSON.stringify(`note:${pickerNoteId}`)})?.tag)`, 6000);
  const pickerNote = await get(`note:${pickerNoteId}`);
  const pickerTag = await get(`tag:${pickerNote.tag}`);
  assert(pickerTag?.name === "快捷新建", "a tag created in the picker is assigned to the note");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);
  const customId = await browser.evaluate("(() => { const keys = window.__mock.storage.keys().filter((key) => key.startsWith('tag:')); return keys.map((key) => window.__mock.storage.get(key)).find((tag) => tag.name === '自定义色')?.id; })()");
  await click(".note-card");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  await click("#tag-picker .tag-chip");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  await clickText(".tag-row", "自定义色");
  await browser.waitFor("document.querySelector('#overlay').hidden");
  await browser.waitFor(`window.__mock.storage.get(${JSON.stringify(`note:${pickerNoteId}`)})?.tag === ${JSON.stringify(customId)}`, 6000);
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);
  assert(await browser.evaluate("[...document.querySelectorAll('.note-card')].find((el) => el.dataset.id === " + JSON.stringify(pickerNoteId) + ")?.querySelector('.note-tag')?.style.getPropertyValue('--note-color') === '#123456'"), "a note card shows its tag's custom colour");

  // Hold a card to enter multi-select.
  const held = await centerOf(".note-card");
  await browser.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: held.x, y: held.y, id: 1 }] });
  await browser.wait(650);
  await browser.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await browser.wait(300);
  assert(await browser.evaluate("!document.querySelector('#select-bar').hidden"), "holding a card enters multi-select");
  assert((await browser.evaluate("document.querySelector('#select-count').textContent")).includes("1"), "the held card is selected");
  assert(await browser.evaluate("document.querySelector('#fab').hidden === true"), "the add button hides while selecting");
  assert(await browser.evaluate("getComputedStyle(document.querySelector('.note-card .select-mark')).display !== 'none'"), "cards show their selection circle");
  await click("#select-close");
  await browser.waitFor("document.querySelector('#select-bar').hidden");
  await browser.wait(900);

  // The more menu also enters multi-select, with select all and clear.
  await click("#more-btn");
  assert(await browser.evaluate("[...document.querySelectorAll('.menu-row')].some((el) => el.textContent.includes('多选'))"), "the list menu offers multi-select");
  await clickText(".menu-row", "多选");
  await browser.waitFor("!document.querySelector('#select-bar').hidden");
  await click("#select-all");
  await browser.waitFor("document.querySelectorAll('.note-card.selected').length === document.querySelectorAll('.note-card').length");
  assert((await browser.evaluate("document.querySelector('#select-all').textContent")).includes("取消全选"), "select all switches to clear selection");
  await click("#select-all");
  await browser.waitFor("document.querySelectorAll('.note-card.selected').length === 0");
  const pinnedIds = await selectFirstTwo();
  await click("#select-pin");
  await browser.waitFor("document.querySelector('#select-bar').hidden");
  await browser.waitFor(`${JSON.stringify(pinnedIds)}.every((id) => window.__mock.storage.get('note:' + id)?.pinned === true)`, 6000);
  assert(true, "multi-select pins notes");

  await click("#more-btn");
  await clickText(".menu-row", "多选");
  await browser.waitFor("!document.querySelector('#select-bar').hidden");
  const taggedIds = await selectFirstTwo();
  await click("#select-tag");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  assert(await browser.evaluate("[...document.querySelectorAll('.tag-row')].some((el) => el.textContent.includes('批量标签'))"), "bulk tagging lists the saved tags");
  await clickText(".tag-row", "批量标签");
  await browser.waitFor("document.querySelector('#select-bar').hidden");
  await browser.waitFor(`${JSON.stringify(taggedIds)}.every((id) => Boolean(window.__mock.storage.get('note:' + id)?.tag))`, 6000);
  assert(true, "multi-select tags notes");
  await click("#more-btn");
  await clickText(".menu-row", "多选");
  await browser.waitFor("!document.querySelector('#select-bar').hidden");
  const sharedIds = await selectFirstTwo();
  const sharedNotes = await Promise.all(sharedIds.map((id) => get(`note:${id}`)));
  await click("#select-share");
  await browser.waitFor("window.__mock.shared !== null");
  const shared = await browser.evaluate("window.__mock.shared");
  assert(shared.title === "2 条便签", "sharing selected notes names the count");
  assert(sharedNotes.every((item) => item.text.trim() === "" || shared.text.includes(item.text)), "sharing selected notes shares the copied note text");
  await browser.waitFor("document.querySelector('#select-bar').hidden");
  assert(await browser.evaluate("document.querySelector('#select-bar').hidden"), "sharing selected notes leaves multi-select");
  const singleShareId = await browser.evaluate("[...document.querySelectorAll('.note-card')].map((el) => el.dataset.id).find((id) => window.__mock.storage.get('note:' + id)?.text?.trim())");
  const singleShareNote = await get(`note:${singleShareId}`);
  await browser.evaluate("window.__mock.shared = null");
  await browser.evaluate(`document.querySelector('.note-card[data-id="${singleShareId}"]').click()`);
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  await click("#more-btn");
  await clickText(".menu-row", "分享");
  await browser.waitFor("window.__mock.shared !== null");
  const singleShared = await browser.evaluate("window.__mock.shared");
  assert(singleShared.title === (singleShareNote.title.trim() || "便签"), "sharing one note uses its title");
  assert(singleShared.text.includes(singleShareNote.text), "sharing one note shares the copied note text");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);

  await click("#more-btn");
  await clickText(".menu-row", "多选");
  await browser.waitFor("!document.querySelector('#select-bar').hidden");
  const archivedIds = await selectFirstTwo();
  await click("#select-archive");
  await browser.waitFor("document.querySelector('#select-bar').hidden");
  await browser.waitFor(`${JSON.stringify(archivedIds)}.every((id) => Boolean(window.__mock.storage.get('note:' + id)?.archived))`, 6000);
  assert(true, "multi-select archives notes");
  await click("#more-btn");
  await clickText(".menu-row", "归档");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "archive"`);
  assert((await count(".note-card")) >= 2, "archived notes appear under Archive");
  await click("#more-btn");
  await clickText(".menu-row", "多选");
  await browser.waitFor("!document.querySelector('#select-bar').hidden");
  const unarchivedIds = await selectFirstTwo();
  await click("#select-archive");
  await browser.waitFor("document.querySelector('#select-bar').hidden");
  await browser.waitFor(`${JSON.stringify(unarchivedIds)}.every((id) => window.__mock.storage.get('note:' + id)?.archived === null)`, 6000);
  assert(true, "multi-select unarchives notes under Archive");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);

  await click("#more-btn");
  await clickText(".menu-row", "多选");
  await browser.waitFor("!document.querySelector('#select-bar').hidden");
  const trashedIds = await selectFirstTwo();
  await click("#select-delete");
  await browser.waitFor("document.querySelector('#select-bar').hidden");
  await browser.waitFor(`${JSON.stringify(trashedIds)}.every((id) => Boolean(window.__mock.storage.get('note:' + id)?.deleted))`, 6000);
  assert(true, "multi-select moves notes to trash");
  assert((await count(".note-card")) === 1, "the list keeps the notes that were not selected");
  await click("#more-btn");
  await clickText(".menu-row", "回收站");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "trash"`);
  assert((await count(".note-card")) === 2, "trashed notes appear under Trash");
  await click("#more-btn");
  await clickText(".menu-row", "多选");
  await browser.waitFor("!document.querySelector('#select-bar').hidden");
  await click("#select-all");
  await browser.waitFor("document.querySelectorAll('.note-card.selected').length === 2");
  await browser.evaluate("window.__mock.confirmResult = true");
  await click("#select-delete");
  await browser.waitFor("document.querySelector('#select-bar').hidden");
  await browser.waitFor(`${JSON.stringify(trashedIds)}.every((id) => !window.__mock.storage.keys().includes('note:' + id))`, 6000);
  assert(true, "multi-select deletes notes permanently");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);
  assert((await count(".note-card")) === 1, "one note remains for the cleanup checks");

  // Language switch.
  await browser.evaluate(`window.__mock.setContext({ language: "en" })`);
  await browser.waitFor(`document.querySelector('#search').placeholder === "Search notes"`);
  assert(true, "context change switches the language");
  await click(".note-card");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  assert((await browser.evaluate("document.querySelector('#mode-btn').getAttribute('aria-label')")) === "Edit", "the pencil is labelled Edit");
  assert((await browser.evaluate("document.querySelector('#title-input').placeholder")) === "Title (optional)", "title placeholder is translated");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);

  // Duplicate tag names left in older data are merged when the page loads.
  await browser.evaluate(`(async () => {
    const key = window.__mock.storage.keys().find((item) => item.startsWith('tag:') && window.__mock.storage.get(item).name === '标签二');
    const original = window.__mock.storage.get(key);
    await window.__mock.storage.set('tag:dup-test', { ...original, id: 'dup-test', created: original.created + 1000 });
    return true;
  })()`);
  await browser.navigate(`${server.url}/preview/page.html?lang=zh&chrome=1`);
  await browser.waitFor("document.querySelectorAll('.note-card').length > 0");
  await click(".add-chip");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  const storedTagNames = await Promise.all((await keys()).filter((key) => key.startsWith("tag:")).map((key) => get(key)));
  const mergedTagTotal = new Set(storedTagNames.map((item) => item.name)).size;
  assert((await count(".tag-pick-row")) === mergedTagTotal, "duplicate tags from older data are merged on load");
  const uniqueTagNames = await browser.evaluate("[...document.querySelectorAll('.tag-pick-row .tag-row-name')].map((el) => el.textContent)");
  assert(new Set(uniqueTagNames).size === uniqueTagNames.length, "tag names stay unique after loading");
  await click("#sheet-close");
  await browser.waitFor("document.querySelector('#overlay').hidden");

  // Sorting by modified time, created time and colour, with both times on cards.
  await browser.navigate(`${server.url}/preview/page.html?fresh=1&lang=zh`);
  await browser.waitFor("!document.querySelector('#empty').hidden");
  await browser.evaluate(`(async () => {
    const set = (key, value) => window.__mock.storage.set(key, value);
    await set("tag:red", { v: 1, id: "red", name: "红", color: "red", created: 1 });
    await set("tag:blue", { v: 1, id: "blue", name: "蓝", color: "blue", created: 2 });
    await set("tag:green", { v: 1, id: "green", name: "绿", color: "green", created: 3 });
    const note = (id, title, created, updated, tag) => ({ v: 1, id, kind: "entries", title, text: title, tag, created, updated, pinned: false, archived: null, deleted: null });
    await set("note:old", note("old", "最旧创建但最新修改", 1000, 5000, "red"));
    await set("note:new", note("new", "最新创建但最旧修改", 3000, 2000, "blue"));
    await set("note:mid", note("mid", "中间创建中间修改", 2000, 3000, "green"));
    await set("note:none", note("none", "未分类居中", 2500, 2500, null));
    return true;
  })()`);
  await browser.navigate(`${server.url}/preview/page.html?lang=zh`);
  await browser.waitFor("document.querySelectorAll('.note-card').length === 4");
  const titles = () => browser.evaluate("[...document.querySelectorAll('.note-card')].map((el) => el.querySelector('.note-title')?.textContent ?? '')");
  assert(JSON.stringify(await titles()) === JSON.stringify(["最旧创建但最新修改", "中间创建中间修改", "未分类居中", "最新创建但最旧修改"]), "notes sort by modified time by default");
  assert(await browser.evaluate("!document.querySelector('.note-card .note-created') && document.querySelector('.note-card .note-when').textContent.length > 0"), "cards show only the modified time");
  assert(await browser.evaluate("!document.querySelector('.note-card .note-when').textContent.startsWith('修改 ')"), "the card modified time has no label");
  await browser.evaluate("window.__mock.nextChoose = 'created'");
  await click("#sort-btn");
  await browser.wait(150);
  assert(JSON.stringify(await titles()) === JSON.stringify(["最新创建但最旧修改", "未分类居中", "中间创建中间修改", "最旧创建但最新修改"]), "sorting by created time works");
  await browser.evaluate("window.__mock.nextChoose = 'color'");
  await click("#sort-btn");
  await browser.wait(150);
  assert(JSON.stringify(await titles()) === JSON.stringify(["最旧创建但最新修改", "中间创建中间修改", "最新创建但最旧修改", "未分类居中"]), "sorting by color follows NextTodo's palette order");
  await click(".note-card");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  assert(await browser.evaluate("document.querySelector('#meta-left').textContent === '' && document.querySelector('#meta-time').textContent.length > 0 && !document.querySelector('#meta-time').textContent.startsWith('修改 ')"), "the note top shows only the modified time without a label");
  assert(await browser.evaluate("document.querySelector('#created').textContent.startsWith('创建 ') && document.querySelector('#foot-sep').hidden === false"), "the footer shows the created time next to the character count");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);

  // Card previews keep bullets on plain entries beside ordered items and beside existing bullets.
  await browser.evaluate(`(async () => {
    const set = (key, value) => window.__mock.storage.set(key, value);
    const note = (id, title, text) => ({ v: 1, id, kind: "entries", title, text, tag: null, created: 4000, updated: 4000, pinned: false, archived: null, deleted: null });
    await set("note:mixed-order", note("mixed-order", "有序混合", "1. 有序项\\n普通项"));
    await set("note:mixed-task", note("mixed-task", "勾选混合", "- [ ] 勾选项\\n- 原有圆点\\n普通项"));
    return true;
  })()`);
  await browser.navigate(`${server.url}/preview/page.html?lang=zh`);
  await browser.waitFor("document.querySelectorAll('.note-card').length === 6");
  const previewOf = (title) =>
    browser.evaluate(`(() => {
      const card = [...document.querySelectorAll('.note-card')].find((el) => el.textContent.includes(${JSON.stringify(title)}));
      return card ? card.querySelector('.note-text').getAttribute('text') : null;
    })()`);
  assert((await previewOf("有序混合")) === "1. 有序项\n• 普通项", "ordered list beside plain entries keeps the compact bullet");
  assert((await previewOf("勾选混合")) === "- [ ] 勾选项\n• 原有圆点\n• 普通项", "plain and existing bullet entries use compact bullets beside checkboxes");
  await browser.waitFor("[...document.querySelectorAll('.note-card')].every((card) => card.querySelector('.note-text')?.shadowRoot)");
  assert(
    await browser.evaluate(`(() => {
      const card = [...document.querySelectorAll('.note-card')].find((el) => el.textContent.includes('勾选混合'));
      const root = card.querySelector('.note-text').shadowRoot;
      return root.querySelector('ul.tasks li') !== null && root.textContent.includes('• 原有圆点') && root.textContent.includes('• 普通项');
    })()`),
    "checkbox items stay rendered and compact bullets stay inline in the card",
  );

  // Device-local list state survives NextTodo's page rebuild: sort, filter and scroll come back.
  await browser.navigate(`${server.url}/preview/page.html?fresh=1&demo=1&lang=zh&chrome=1`);
  await browser.waitFor("document.querySelectorAll('.note-card').length === 10");
  assert(
    await browser.evaluate(`(() => {
      const card = [...document.querySelectorAll('.note-card')].find((el) => el.querySelector('.note-text')?.getAttribute('text')?.includes('牛奶、鸡蛋'));
      const text = card?.querySelector('.note-text').getAttribute('text') ?? "";
      return text.includes('牛奶、鸡蛋') && !text.startsWith("•") && !text.startsWith("- ");
    })()`),
    "free notes in the demo show no automatic bullets",
  );
  await browser.evaluate("window.__mock.nextChoose = 'color'");
  await click("#sort-btn");
  await browser.wait(150);
  assert((await titles())[0] === "阳台的薄荷", "the list starts sorted by tag colour");
  await browser.evaluate("(() => { const el = document.querySelector('#scroller'); el.scrollTop = 200; el.dispatchEvent(new Event('scroll')); })()");
  await browser.wait(300);
  await browser.navigate(`${server.url}/preview/page.html?lang=zh`);
  await browser.waitFor("document.querySelectorAll('.note-card').length === 10");
  await browser.wait(200);
  assert((await titles())[0] === "阳台的薄荷", "the chosen sort comes back after the page rebuilds");
  assert((await browser.evaluate("document.querySelector('#scroller').scrollTop")) > 0, "the list scroll position comes back after the page rebuilds");
  await clickText("#chips .chip", "灵感");
  await browser.waitFor("document.querySelectorAll('.note-card').length === 3");
  await browser.navigate(`${server.url}/preview/page.html?lang=zh`);
  await browser.waitFor("document.querySelectorAll('.note-card').length === 3");
  assert(await browser.evaluate("document.querySelector('#chips .chip.on').textContent.includes('灵感')"), "the chosen tag filter comes back after the page rebuilds");

  // The phone's plugin-card widget shows recent note titles, with type buttons and rows that open the notes page.
  await browser.navigate(`${server.url}/preview/page.html?fresh=1&lang=zh`);
  await browser.waitFor("!document.querySelector('#empty').hidden");
  await browser.waitFor("Boolean(window.__mock.storage.get('card:quick'))");
  const emptyCard = await get("card:quick");
  assert(emptyCard.title === "便签" && emptyCard.value === undefined && emptyCard.text === "还没有便签", "the empty widget card says there are no notes");
  assert(
    typeof emptyCard.html === "string" &&
      emptyCard.html.includes('data-open="notes"') &&
      emptyCard.html.includes('data-item="new:entries"') &&
      emptyCard.html.includes('data-item="new:text"') &&
      emptyCard.html.includes('data-action="new:entries"') &&
      emptyCard.html.includes('data-action="new:text"') &&
      emptyCard.html.includes("sn-types"),
    "the widget card html has direct-open entry and free note buttons with an older-host fallback",
  );
  assert(emptyCard.html.length <= 16 * 1024, "the widget card html stays within NextTodo's 16 KB limit");
  await browser.evaluate(`(async () => {
    const set = (key, value) => window.__mock.storage.set(key, value);
    const note = (id, title, text, updated, tag = null) => ({ v: 1, id, kind: "entries", title, text, tag, created: 1, updated, pinned: false, archived: null, deleted: null });
    await set("tag:work", { v: 1, id: "work", name: "工作", color: "green", created: 1 });
    await set("note:a", note("a", "买牛奶", "买牛奶", 3));
    await set("note:b", note("b", "", "写周报", 2, "work"));
    await set("note:c", note("c", "第三条", "第三条内容", 1));
    await set("note:d", note("d", "第四条", "第四条内容", 0));
    return true;
  })()`);
  await browser.waitFor("window.__mock.storage.get('card:quick')?.text?.includes('买牛奶')");
  const quickCard = await get("card:quick");
  assert(quickCard.title === "便签" && quickCard.value === undefined, "the widget card is titled Notes with no extra words");
  assert(quickCard.text.includes("• 买牛奶") && quickCard.text.includes("🟢 写周报") && quickCard.text.includes("• 第四条"), "the widget card lists up to five note titles with tag-colour dots");
  assert(quickCard.html.includes("c-green") && quickCard.html.includes("买牛奶") && quickCard.html.includes("写周报"), "the widget card html draws tag-colour dots and recent titles");
  assert((quickCard.html.match(/class="sn-row/g) ?? []).length === 4, "the widget card html lists the recent notes");
  assert((await get("card:recent")) === undefined, "only one widget card is published");

  // The widget preview draws the card html; tapping the card (not a type button) opens Notes.
  await browser.navigate(`${server.url}/preview/widget.html?lang=zh`);
  await browser.waitFor("document.querySelector('#quick-card')?.shadowRoot?.querySelector('.sn')");
  assert(await browser.evaluate("document.querySelector('#quick-value') === null"), "widget preview keeps the heading at the top-left with no extra value line");
  assert(await browser.evaluate("getComputedStyle(document.querySelector('#quick-card').shadowRoot.querySelector('.sn-title')).display !== 'none'"), "the 2x2 card keeps its notes title beside the type buttons");
  assert(
    await browser.evaluate(`(() => {
      const root = document.querySelector('#quick-card').shadowRoot;
      const title = root.querySelector('.sn-title');
      const buttons = [...root.querySelectorAll('.sn-type')];
      return title.scrollWidth <= title.clientWidth + 1 && buttons.every((button) => button.getBoundingClientRect().width > button.getBoundingClientRect().height);
    })()`),
    "the 2x2 card shows the whole title and uses rectangular type buttons",
  );
  assert(
    await browser.evaluate(`(() => {
      const root = document.querySelector('#quick-card').shadowRoot;
      const rows = [...root.querySelectorAll('.sn-row')];
      const card = root.querySelector('.sn');
      return rows.length > 0 && rows.at(-1).getBoundingClientRect().bottom <= card.getBoundingClientRect().bottom + 1;
    })()`),
    "the 2x2 widget shows its recent rows without clipping",
  );
  assert((await browser.evaluate("document.querySelector('#quick-card').shadowRoot.querySelector('.sn-list').textContent")).includes("写周报"), "widget preview lists recent notes with tag-colour dots");
  assert(
    await browser.evaluate(
      "document.querySelector('#quick-card').shadowRoot.querySelector('[data-open=\"notes\"][data-item=\"new:entries\"]') !== null && document.querySelector('#quick-card').shadowRoot.querySelector('[data-open=\"notes\"][data-item=\"new:text\"]') !== null",
    ),
    "widget preview shows the direct-open entry and free note buttons",
  );
  assert((await count("#recent-card")) === 0, "widget preview shows one card");
  await click("#quick-card");
  await browser.waitFor("location.pathname === '/preview/page.html'");
  await browser.waitFor("document.querySelectorAll('.note-card').length === 4");
  assert(await browser.evaluate("!document.querySelector('#quick-capture')"), "tapping the widget opens the normal Notes page with no quick capture bar");

  // NextTodo 1.9: a type button opens the matching editor in one tap, with no armed marker.
  await browser.navigate(`${server.url}/preview/widget.html?lang=zh`);
  await browser.waitFor("document.querySelector('#quick-card')?.shadowRoot?.querySelector('.sn')");
  await browser.evaluate("document.querySelector('#quick-card').shadowRoot.querySelector('[data-open=\"notes\"][data-item=\"new:text\"]').click()");
  await browser.waitFor("location.pathname === '/preview/page.html'");
  await browser.waitFor("document.querySelector('#app')?.dataset.view === 'note-edit'");
  assert(await browser.evaluate("window.__mock.keyboardCalls > 0"), "the free note button asks NextTodo to show the keyboard");
  assert(await browser.evaluate("window.__mock.goCalls > 0 && new URLSearchParams(location.search).get('item') === null"), "the free note button consumes the card item and clears it from the page address");
  assert(await browser.evaluate("document.querySelector('#overlay').hidden"), "the free note button opens the editor without another kind sheet");
  assert(await browser.evaluate("document.querySelector('.entry-input.text-input') !== null"), "the free note button opens the free-note editor directly");
  await browser.wait(80);
  assert(await browser.evaluate("document.activeElement === document.querySelector('.entry-input.text-input')"), "the free note editor keeps the cursor in its text box after the keyboard opens");
  assert(await browser.evaluate("localStorage.getItem('sticky-preview-device:capture:armed') === null"), "the direct-open button does not arm the older fallback marker");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#app')?.dataset.view === 'list'");
  assert((await count(".note-card")) === 4, "backing out of an empty free note leaves no note");

  // Leaving the Notes tab and coming back remounts the page with the same address; the consumed
  // card item must not open the new-note editor again.
  const notesUrl = await browser.evaluate("location.href");
  assert(!new URL(notesUrl).searchParams.has("item"), "the consumed card item is no longer in the Notes address");
  await browser.navigate(`${server.url}/preview/page.html?demo=1&lang=zh`);
  await browser.waitFor("document.querySelectorAll('.note-card').length === 4");
  await browser.navigate(notesUrl);
  await browser.waitFor("document.querySelectorAll('.note-card').length === 4");
  assert((await view()) === "list", "returning to the Notes tab after backing out does not reopen the new-note editor");

  await browser.navigate(`${server.url}/preview/widget.html?lang=zh`);
  await browser.waitFor("document.querySelector('#quick-card')?.shadowRoot?.querySelector('.sn')");
  await browser.evaluate("document.querySelector('#quick-card').shadowRoot.querySelector('[data-open=\"notes\"][data-item=\"new:entries\"]').click()");
  await browser.waitFor("location.pathname === '/preview/page.html'");
  await browser.waitFor("document.querySelector('#app')?.dataset.view === 'note-edit'");
  assert(await browser.evaluate("window.__mock.keyboardCalls > 0"), "the entry button asks NextTodo to show the keyboard");
  assert(await browser.evaluate("window.__mock.goCalls > 0 && new URLSearchParams(location.search).get('item') === null"), "the entry button consumes the card item");
  assert(await browser.evaluate("document.querySelector('#overlay').hidden"), "the entry button opens the editor without another kind sheet");
  assert((await count(".entry-input")) === 1 && (await browser.evaluate("document.querySelector('.entry-input.text-input') === null")), "the entry button opens the entry-note editor directly");
  await browser.wait(80);
  assert(await browser.evaluate("document.activeElement === document.querySelector('.entry-input')"), "the entry-note editor keeps the cursor in its entry field after the keyboard opens");
  await setEntry(0, "速记一条");
  await browser.waitFor("window.__mock.storage.keys().some((key) => key.startsWith('note:') && window.__mock.storage.get(key)?.text?.includes('速记一条'))");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#app')?.dataset.view === 'note-view'");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#app')?.dataset.view === 'list'");
  await browser.waitFor("window.__mock.storage.get('card:quick')?.text?.includes('速记一条')");
  assert((await get("card:quick")).html.includes("速记一条"), "the card updates after the new note is saved");

  // A data-item that names an existing note opens it directly (the page side of direct open).
  await browser.navigate(`${server.url}/preview/page.html?demo=1&lang=zh&item=b`);
  await browser.waitFor("document.querySelector('#app')?.dataset.view === 'note-view'");
  assert(await browser.evaluate("window.__mock.goCalls > 0 && new URLSearchParams(location.search).get('item') === null"), "the page consumes the note id item and clears it");
  assert(await browser.evaluate("window.__mock.keyboardCalls === 0"), "opening an existing note does not ask for the keyboard");
  assert(await browser.evaluate("document.querySelector('#entries-view nt-markdown')?.getAttribute('text')?.includes('写周报')"), "a note id item opens that note directly");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#app')?.dataset.view === 'list'");

  // Reopening the same card button while the page is already open starts a new note again;
  // a language change with the same item does not.
  await browser.navigate(`${server.url}/preview/page.html?demo=1&lang=zh&item=new%3Aentries`);
  await browser.waitFor("document.querySelector('#app')?.dataset.view === 'note-edit'");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#app')?.dataset.view === 'list'");
  await browser.evaluate("window.__mock.setContext({ item: 'new:entries' })");
  await browser.waitFor("document.querySelector('#app')?.dataset.view === 'note-edit'");
  assert(await browser.evaluate("document.querySelector('.entry-input.text-input') === null && document.querySelectorAll('.entry-input').length === 1"), "reopening the same card button starts a new entry note again");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#app')?.dataset.view === 'list'");
  const beforeLang = await count(".note-card");
  await browser.evaluate("window.__mock.setContext({ language: 'en' })");
  await browser.waitFor("document.querySelector('#search').placeholder === 'Search notes'");
  await browser.wait(200);
  assert((await view()) === "list" && (await count(".note-card")) === beforeLang, "a language change does not start another note");
  await browser.evaluate("window.__mock.setContext({ language: 'zh' })");
  await browser.waitFor("document.querySelector('#search').placeholder === '搜索便签'");

  // A different card button while editing keeps the current note and shows the busy hint.
  await browser.evaluate("window.__mock.setContext({ item: 'new:entries' })");
  await browser.waitFor("document.querySelector('#app')?.dataset.view === 'note-edit'");
  await setEntry(0, "正在写");
  await browser.evaluate("window.__mock.setContext({ item: 'new:text' })");
  await browser.waitFor("window.__mock.toasts.includes('先完成当前便签，再开始新的')");
  assert(await browser.evaluate("document.querySelector('#app')?.dataset.view === 'note-edit' && document.querySelector('.entry-input').value === '正在写'"), "a different card button while editing keeps the current note");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#app')?.dataset.view === 'note-view'");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#app')?.dataset.view === 'list'");

  // Older NextTodo (1.7/1.8) ignores data-open: the type buttons still arm through card.action,
  // the card turns into a big button, and tapping the card opens that editor.
  const beforeLegacy = await count(".note-card");
  await browser.navigate(`${server.url}/preview/widget.html?lang=zh&legacy=1`);
  await browser.waitFor("document.querySelector('#quick-card')?.shadowRoot?.querySelector('.sn')");
  await browser.evaluate("document.querySelector('#quick-card').shadowRoot.querySelector('[data-action=\"new:text\"]').click()");
  await browser.waitFor("document.querySelector('#quick-card')?.shadowRoot?.querySelector('.sn-go')?.textContent.includes('新建整篇便签')");
  const armedCard = await get("card:quick");
  assert(armedCard.html.includes("sn-go") && armedCard.html.includes("sn-type on") && armedCard.text.includes("新建整篇便签"), "the free note button turns the list into a big new-free-note button");
  assert((await browser.evaluate("document.querySelector('#quick-card').shadowRoot.querySelectorAll('.sn-row').length")) === 0, "the armed card clears the recent note list");
  assert(await browser.evaluate("(() => { const go = document.querySelector('#quick-card').shadowRoot.querySelector('.sn-go'); const r = document.createRange(); r.selectNodeContents(go); return r.getClientRects().length === 1; })()"), "the big new-note label stays on one line");
  assert(
    await browser.evaluate(`(() => {
      const root = document.querySelector('#quick-card').shadowRoot;
      const cs = getComputedStyle(root.querySelector('.sn-go'));
      const selected = getComputedStyle(root.querySelector('.sn-type.on'));
      return cs.backgroundColor !== selected.backgroundColor && cs.color === selected.backgroundColor && cs.borderTopWidth === '1px';
    })()`),
    "the big new-note button uses a neutral surface with primary text, not a primary-colour block",
  );
  assert(await browser.evaluate("JSON.parse(localStorage.getItem('sticky-preview-device:capture:armed')) === 'text'"), "the armed kind is stored on this device");
  assert(
    await browser.evaluate("(() => { const go = document.querySelector('#quick-card').shadowRoot.querySelector('.sn-go'); return go.getAttribute('data-open') === 'notes' && go.getAttribute('data-item') === 'new:text'; })()"),
    "the armed big button also carries direct-open attributes for a newer host",
  );
  await browser.evaluate("document.querySelector('#quick-card').shadowRoot.querySelector('[data-action=\"new:text\"]').click()");
  await browser.waitFor("!document.querySelector('#quick-card').shadowRoot.querySelector('.sn-go') && document.querySelector('#quick-card').shadowRoot.querySelectorAll('.sn-row').length > 0");
  assert(await browser.evaluate("localStorage.getItem('sticky-preview-device:capture:armed') === null"), "clicking the selected type again clears the armed kind");
  const normalAgain = await get("card:quick");
  assert(normalAgain.text.includes("买牛奶") && !normalAgain.html.includes("sn-go"), "cancelling brings the recent note list back");
  await browser.evaluate("document.querySelector('#quick-card').shadowRoot.querySelector('[data-action=\"new:entries\"]').click()");
  await browser.waitFor("document.querySelector('#quick-card')?.shadowRoot?.querySelector('.sn-go')?.textContent.includes('新建条目便签')");
  const entryCard = await get("card:quick");
  assert(entryCard.text.includes("新建条目便签"), "the entry button turns the list into a big new-entry-note button");
  await browser.evaluate("document.querySelector('#quick-card').shadowRoot.querySelector('[data-action=\"new:text\"]').click()");
  await browser.waitFor("document.querySelector('#quick-card')?.shadowRoot?.querySelector('.sn-go')?.textContent.includes('新建整篇便签')");
  assert(await browser.evaluate("JSON.parse(localStorage.getItem('sticky-preview-device:capture:armed')) === 'text'"), "picking the other type switches the armed kind");
  await browser.evaluate("document.querySelector('#quick-card').shadowRoot.querySelector('[data-action=\"new:entries\"]').click()");
  await browser.waitFor("document.querySelector('#quick-card')?.shadowRoot?.querySelector('.sn-go')?.textContent.includes('新建条目便签')");
  await click("#quick-card");
  await browser.waitFor("location.pathname === '/preview/page.html'");
  await browser.waitFor("document.querySelector('#app')?.dataset.view === 'note-edit'");
  assert(await browser.evaluate("!new URLSearchParams(location.search).get('item')"), "an older host opens the card without an item");
  assert(await browser.evaluate("document.querySelector('#overlay').hidden"), "the armed card opens the entry editor without another kind sheet");
  assert((await count(".entry-input")) === 1 && (await browser.evaluate("document.querySelector('.entry-input.text-input') === null")), "the entry button opens the entry-note editor");
  assert(await browser.evaluate("localStorage.getItem('sticky-preview-device:capture:armed') === null"), "the armed kind is consumed once");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#app')?.dataset.view === 'list'");
  assert((await count(".note-card")) === beforeLegacy, "backing out of an empty armed note leaves the notes list unchanged");

  // card.refresh rebuilds the card from storage.
  await browser.evaluate(`(async () => {
    const note = { v: 1, id: "refreshed", kind: "entries", title: "刷新后出现", text: "刷新后出现", tag: null, created: 2, updated: 9999999999999, pinned: false, archived: null, deleted: null };
    await window.__mock.storage.set("note:refreshed", note);
    return true;
  })()`);
  await browser.navigate(`${server.url}/preview/widget.html?lang=zh`);
  await browser.waitFor("document.querySelector('#quick-card')?.shadowRoot?.querySelector('.sn')");
  assert(!(await browser.evaluate("document.querySelector('#quick-card').shadowRoot.querySelector('.sn-list').textContent")).includes("刷新后出现"), "the widget shows the published card before a refresh");
  await click("#refresh-card");
  await browser.waitFor("document.querySelector('#quick-card').shadowRoot.querySelector('.sn-list').textContent.includes('刷新后出现')");
  assert(true, "card.refresh rebuilds the card from storage");

  // The cards follow the interface language.
  await browser.navigate(`${server.url}/preview/page.html?demo=1&lang=zh`);
  await browser.waitFor("document.querySelectorAll('.note-card').length > 0");
  await browser.waitFor("Boolean(window.__mock.storage.get('card:quick'))");
  await browser.evaluate(`window.__mock.setContext({ language: "en" })`);
  await browser.waitFor("document.querySelector('#search').placeholder === 'Search notes'");
  await browser.waitFor("window.__mock.storage.get('card:quick')?.title === 'Notes'");
  assert((await get("card:quick")).value === undefined, "the widget card switches to English");

  // Preview-only theme presets: the armed big button (older-host flow) follows the theme's neutral surface,
  // not its primary container.
  await browser.navigate(`${server.url}/preview/widget.html?lang=zh&theme=mint&legacy=1`);
  await browser.waitFor("document.querySelector('#quick-card')?.shadowRoot?.querySelector('.sn')");
  assert(await browser.evaluate("document.documentElement.style.getPropertyValue('--nt-primary-container') === '#a5efd0'"), "the mint preview theme exposes its bright primary container");
  await browser.evaluate("document.querySelector('#quick-card').shadowRoot.querySelector('[data-action=\"new:entries\"]').click()");
  await browser.waitFor("document.querySelector('#quick-card')?.shadowRoot?.querySelector('.sn-go')");
  assert(
    await browser.evaluate("(() => { const cs = getComputedStyle(document.querySelector('#quick-card').shadowRoot.querySelector('.sn-go')); return cs.backgroundColor === 'rgb(223, 236, 229)' && cs.color === 'rgb(31, 92, 69)'; })()"),
    "the mint theme big button uses the neutral surface with primary text, not the mint primary container",
  );
  await browser.navigate(`${server.url}/preview/page.html?demo=1&lang=zh&theme=blue`);
  await browser.waitFor("document.querySelectorAll('.note-card').length > 0");
  assert(await browser.evaluate("document.documentElement.style.getPropertyValue('--nt-primary') === '#1a5fb4'"), "the page preview applies the blue theme variables");
  await browser.navigate(`${server.url}/preview/phone.html`);
  await browser.waitFor("document.querySelector('#theme') && document.querySelector('#theme').options.length >= 6");
  assert(await browser.evaluate("[...document.querySelectorAll('#theme option')].some((o) => o.value === 'mint' && o.textContent.includes('薄荷'))"), "the phone preview offers a theme picker");
  await browser.evaluate("(() => { const t = document.querySelector('#theme'); t.value = 'mint'; t.dispatchEvent(new Event('change', { bubbles: true })); return true; })()");
  assert(await browser.evaluate("document.querySelector('#frame').src.includes('theme=mint')"), "the phone preview passes the selected theme to the iframe");

  // NextTodo waits up to 0.8 s for the phone's font with `display: block`; the page switches such
  // faces to `swap` at once so its text is visible while the font loads.
  const fontScript = await browser.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `
      if (document.fonts) {
        const face = new FontFace("PreviewBlockFont", "local('Arial')", { display: "block" });
        document.fonts.add(face);
        window.__previewBlockFace = face;
      }
    `,
  });
  await browser.navigate(`${server.url}/preview/page.html?demo=1&lang=zh`);
  await browser.waitFor("document.querySelectorAll('.note-card').length > 0");
  assert(await browser.evaluate("window.__previewBlockFace?.display === 'swap'"), "the page shows text at once instead of waiting for the phone font");
  await browser.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: fontScript.identifier });

  /* ------------------------------------------------------------ settings */
  // Start from the demo data again so the opened note and its entries are known.
  await browser.navigate(`${server.url}/preview/page.html?fresh=1&demo=1&lang=zh`);
  await browser.waitFor("document.querySelectorAll('.note-card').length > 0");
  await browser.navigate(`${server.url}/preview/settings.html?lang=zh&chrome=1`);
  await browser.waitFor("document.querySelector('#columns') && document.querySelector('#card-height') && document.querySelector('#tag-layout') && document.querySelector('#show-untagged') && document.querySelector('#entry-height') && document.querySelector('#pin-style') && document.querySelector('#bullet-style') && document.querySelector('#new-note')");
  assert((await count("nt-card")) === 4, "the settings page shows the note wall, entry, card-content and new-note groups");
  assert(
    await browser.evaluate(
      "document.querySelector('#columns').value === 'auto' && document.querySelector('#card-height').value === 'standard' && document.querySelector('#tag-layout').value === 'scroll' && document.querySelector('#show-untagged').value === 'show' && document.querySelector('#entry-height').value === 'medium' && document.querySelector('#pin-style').value === 'text' && document.querySelector('#bullet-style').value === 'compact' && document.querySelector('#new-note').value === 'ask'",
    ),
    "the settings page starts with the default display settings",
  );
  assert(await browser.evaluate("document.querySelector('.custom-height').hidden"), "the custom height slider stays hidden until custom is chosen");
  const setPref = (selector, value) =>
    browser.evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      el.value = ${JSON.stringify(value)};
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`);
  await setPref("#columns", "3");
  await setPref("#card-height", "compact");
  await setPref("#tag-layout", "wrap");
  await setPref("#show-untagged", "hide");
  await setPref("#entry-height", "large");
  await setPref("#pin-style", "icon");
  await setPref("#bullet-style", "standard");
  await setPref("#new-note", "entries");
  await browser.waitFor(`(() => {
    const p = JSON.parse(localStorage.getItem('sticky-preview:ui:prefs') || "{}");
    return p.columns === "3" && p.cardHeight === "compact" && p.tagLayout === "wrap" && p.showUntagged === false && p.entryHeight === "large" && p.pinStyle === "icon" && p.compactBullets === false && p.newNote === "entries";
  })()`);
  const savedPrefs = await prefs();
  assert(
    savedPrefs.columns === "3" && savedPrefs.entryHeight === "large" && savedPrefs.cardHeight === "compact" && savedPrefs.tagLayout === "wrap" && savedPrefs.showUntagged === false && savedPrefs.pinStyle === "icon" && savedPrefs.compactBullets === false && savedPrefs.newNote === "entries",
    "all display settings are saved from the settings page",
  );

  await browser.evaluate("window.__mock.setContext({ language: 'en' })");
  await browser.waitFor("document.querySelector('#columns option')?.textContent === 'Auto'");
  assert(
    await browser.evaluate(
      "[...document.querySelectorAll('#columns option')].map((o) => o.textContent).join('|') === 'Auto|2 columns|3 columns|4 columns' && [...document.querySelectorAll('#tag-layout option')].map((o) => o.textContent).join('|') === 'Horizontal scroll|Show all' && [...document.querySelectorAll('#show-untagged option')].map((o) => o.textContent).join('|') === 'Show|Hide' && [...document.querySelectorAll('#pin-style option')].map((o) => o.textContent).join('|') === 'Word + icon|Icon only' && [...document.querySelectorAll('#bullet-style option')].map((o) => o.textContent).join('|') === 'Compact|Standard'",
    ),
    "the settings page switches to English",
  );
  await browser.evaluate("window.__mock.setContext({ language: 'zh' })");
  await browser.waitFor("document.querySelector('#columns option')?.textContent === '自动'");
  await browser.evaluate(`(async () => {
    await window.__mock.storage.set("note:standard-bullets", {
      v: 1, id: "standard-bullets", kind: "entries", title: "标准圆点", text: "- 标准圆点条目",
      tag: null, created: 5000, updated: 5000, pinned: false, archived: null, deleted: null,
    });
    return true;
  })()`);
  await browser.waitFor("window.__mock.storage.keys().includes('note:standard-bullets')");

  await browser.navigate(`${server.url}/preview/page.html?demo=1&lang=zh&chrome=1`);
  await browser.waitFor("document.querySelectorAll('.note-card').length > 0");
  assert(await browser.evaluate("document.documentElement.dataset.columns === '3'"), "the notes page applies the saved column setting");
  assert(await browser.evaluate("document.documentElement.dataset.tagLayout === 'wrap'"), "the notes page applies the expanded tag layout");
  assert(await browser.evaluate("getComputedStyle(document.querySelector('#chips')).flexWrap === 'wrap'"), "the expanded tag layout wraps tags onto multiple rows");
  assert(await browser.evaluate("(() => { const chips = document.querySelector('#chips'); return chips.scrollWidth <= chips.clientWidth + 1; })()"), "the expanded tag layout needs no horizontal scrolling");
  assert(await browser.evaluate("[...document.querySelectorAll('#chips .chip')].every((el) => !el.textContent.includes('未分类'))"), "hiding untagged removes its filter chip");
  assert(
    await browser.evaluate("getComputedStyle(document.querySelector('#grid')).gridTemplateColumns.split(' ').length === 3"),
    "three-column cards are laid out in three columns",
  );
  assert(await browser.evaluate("getComputedStyle(document.querySelector('.note-card')).height === '132px'"), "the compact card height reaches the note wall");
  assert(
    await browser.evaluate(`(() => {
      const card = [...document.querySelectorAll('.note-card')].find((el) => el.textContent.includes('每日十分钟'));
      const pin = card?.querySelector('.pin-mark');
      return Boolean(pin?.querySelector('nt-icon')) && !pin.textContent.includes('置顶');
    })()`),
    "the icon-only pinned marker replaces the word on cards",
  );
  assert(
    await browser.evaluate(`(() => {
      const card = [...document.querySelectorAll('.note-card')].find((el) => el.querySelector('.note-text')?.getAttribute('text')?.includes('标准圆点条目'));
      return card?.querySelector('.note-text').getAttribute('text').startsWith('- 标准圆点条目');
    })()`),
    "the standard bullet style keeps Markdown list markers",
  );

  await browser.navigate(`${server.url}/preview/page.html?demo=1&lang=zh&open=note&chrome=1`);
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  assert(
    await browser.evaluate(`(() => {
      const pin = document.querySelector('#pin-btn');
      const label = pin.querySelector('#pin-label');
      return pin.classList.contains('icon-only') && label.hidden && getComputedStyle(label).display === 'none' && pin.innerText.trim() === '' && pin.getAttribute('aria-label') === '置顶';
    })()`),
    "the icon-only pinned marker also hides the word in the note detail",
  );
  assert(await browser.evaluate("getComputedStyle(document.querySelector('.entry')).minHeight === '68px'"), "the large entry height reaches the note view");
  assert(
    await browser.evaluate(
      "document.querySelectorAll('.entry-menu')[0].querySelectorAll('svg circle').length === 3 && [...document.querySelectorAll('.entry-menu')[0].querySelectorAll('svg circle')].map((c) => c.getAttribute('cy')).join(',') === '5,12,19'",
    ),
    "each entry uses a vertical three-dot menu",
  );
  assert(await browser.evaluate("document.querySelector('.entry-menu').getBoundingClientRect().width === 32"), "the entry menu takes less horizontal room");
  assert(await browser.evaluate("document.querySelector('#back-btn') === null"), "the note view has no duplicate in-page back button");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);
  assert(true, "the host back layer returns from a note to the list");

  await browser.evaluate("document.querySelector('.note-card').click()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  await click("#mode-btn");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-edit"`);
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  assert(true, "the host back layer leaves editing before leaving the note");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);

  await click("#fab");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-edit"`);
  assert(await browser.evaluate("document.querySelector('#overlay').hidden && document.querySelector('.entry-input') !== null"), "the + button starts the default entry note without asking");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);

  await browser.navigate(`${server.url}/preview/settings.html?lang=zh`);
  await browser.waitFor("document.querySelector('#entry-height')");
  await setPref("#entry-height", "custom");
  assert(await browser.evaluate("!document.querySelector('.custom-height').hidden"), "choosing custom reveals the height slider");
  assert((await browser.evaluate("document.querySelector('#entry-height-custom').min")) === "16", "the custom entry height can go down to 16px");
  await browser.evaluate(`(() => {
    const input = document.querySelector('#entry-height-custom');
    input.value = "16";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  })()`);
  await browser.waitFor(`localStorage.getItem('sticky-preview:ui:prefs')?.includes('"entryHeightCustom":16')`);
  await browser.navigate(`${server.url}/preview/page.html?demo=1&lang=zh&open=note`);
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  assert(
    await browser.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--entry-row-height').trim() === '16px'"),
    "a custom entry height is applied as pixels",
  );
  assert(
    await browser.evaluate("getComputedStyle(document.querySelector('.entry-body nt-markdown')).lineHeight === '20.4px'"),
    "the smallest custom row height also tightens the entry line height",
  );
  assert(
    await browser.evaluate("parseFloat(getComputedStyle(document.querySelector('.entry')).height) <= 32"),
    "the smallest custom row is more compact than the old 32px floor",
  );

  await browser.navigate(`${server.url}/preview/settings.html?lang=zh`);
  await browser.waitFor("document.querySelector('#reset-settings')");
  await browser.evaluate("window.__mock.confirmResult = true");
  await click("#reset-settings");
  await browser.waitFor(`(() => {
    const p = JSON.parse(localStorage.getItem('sticky-preview:ui:prefs') || "{}");
    return p.columns === "auto" && p.entryHeight === "medium" && p.newNote === "ask" && p.cardHeight === "standard" && p.pinStyle === "text" && p.compactBullets === true && p.tagLayout === "scroll" && p.showUntagged === true;
  })()`);
  assert((await prefs()).newNote === "ask", "restoring defaults also returns to asking for the new-note type");
  await browser.navigate(`${server.url}/preview/page.html?demo=1&lang=zh`);
  await browser.waitFor("document.querySelectorAll('.note-card').length > 0");
  assert(await browser.evaluate("document.documentElement.dataset.columns === 'auto'"), "the restored defaults are applied to the notes page");
  assert(await browser.evaluate("document.documentElement.dataset.tagLayout === 'scroll'"), "the restored tag layout is applied");
  assert(await browser.evaluate("[...document.querySelectorAll('#chips .chip')].some((el) => el.textContent.includes('未分类'))"), "the restored settings show the untagged filter again");
  assert(await browser.evaluate("getComputedStyle(document.querySelector('.note-card')).height === '156px'"), "the restored card height is applied");
  assert(await browser.evaluate("document.querySelector('.note-card .pin-mark').textContent.includes('置顶')"), "the restored pinned marker shows its word again");
  assert(
    await browser.evaluate(`(() => {
      const card = [...document.querySelectorAll('.note-card')].find((el) => el.querySelector('.note-text')?.getAttribute('text')?.includes('标准圆点条目'));
      return card?.querySelector('.note-text').getAttribute('text').startsWith('• 标准圆点条目');
    })()`),
    "the restored compact bullet style is applied",
  );

  await browser.evaluate(`(async () => {
    await window.__mock.storage.set("note:compact-view", {
      v: 1, id: "compact-view", kind: "entries", title: "紧凑圆点", text: "- 圆点条目\\n- [ ] 勾选条目",
      tag: null, created: 5000, updated: 9999999999999, pinned: false, archived: null, deleted: null,
    });
    return true;
  })()`);
  await browser.waitFor("window.__mock.storage.keys().includes('note:compact-view')");
  await browser.waitFor("[...document.querySelectorAll('.note-card')].some((el) => el.textContent.includes('紧凑圆点'))");
  await browser.evaluate(`[...document.querySelectorAll('.note-card')].find((el) => el.textContent.includes('紧凑圆点')).click()`);
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "note-view"`);
  assert(
    await browser.evaluate("document.querySelector('#entries-view nt-markdown').getAttribute('text') === '• 圆点条目'"),
    "the note view draws an unordered list entry with the compact bullet",
  );
  await browser.waitFor("document.querySelectorAll('#entries-view nt-markdown')[1]?.shadowRoot?.querySelector('.box') !== null");
  await browser.evaluate("document.querySelectorAll('#entries-view nt-markdown')[1].shadowRoot.querySelector('.box').click()");
  await browser.waitFor(`window.__mock.storage.get('note:compact-view')?.text === "- 圆点条目\\n- [x] 勾选条目"`);
  assert(
    await browser.evaluate(`window.__mock.storage.get('note:compact-view')?.text === "- 圆点条目\\n- [x] 勾选条目"`),
    "the compact display never changes the stored Markdown",
  );
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app')?.dataset.view === "list"`);

  // Dragging tags and notes changes their order.
  await browser.navigate(`${server.url}/preview/page.html?fresh=1&lang=zh`);
  await browser.waitFor("!document.querySelector('#empty').hidden");
  await browser.evaluate(`(async () => {
    const set = (key, value) => window.__mock.storage.set(key, value);
    await set("tag:a", { v: 1, id: "a", name: "甲", color: "red", created: 1 });
    await set("tag:b", { v: 1, id: "b", name: "乙", color: "green", created: 2 });
    await set("tag:c", { v: 1, id: "c", name: "丙", color: "blue", created: 3 });
    const note = (id, title, created, updated, tag) => ({ v: 1, id, kind: "entries", title, text: title, tag, created, updated, pinned: false, archived: null, deleted: null });
    await set("note:one", note("one", "第一条", 1000, 4000, "a"));
    await set("note:two", note("two", "第二条", 2000, 3000, "b"));
    await set("note:three", note("three", "第三条", 3000, 2000, "c"));
    await set("note:four", note("four", "第四条", 4000, 1000, null));
    return true;
  })()`);
  await browser.navigate(`${server.url}/preview/page.html?lang=zh`);
  await browser.waitFor("document.querySelectorAll('.note-card').length === 4");
  await click(".add-chip");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  const tagRows = () => browser.evaluate("[...document.querySelectorAll('.tag-list > .tag-manage-row .tag-row-name')].map((el) => el.textContent)");
  assert(JSON.stringify(await tagRows()) === JSON.stringify(["#甲", "#乙", "#丙"]), "the tag manager lists tags in their saved order");
  assert((await count(".tag-drag-handle")) === 3, "each tag row has a drag handle");
  await dragTag(0, 2);
  await browser.waitFor("[...document.querySelectorAll('.tag-list > .tag-manage-row .tag-row-name')].map((el) => el.textContent).join(',') === '#乙,#丙,#甲'");
  assert(JSON.stringify((await get("tagOrder"))?.ids) === JSON.stringify(["b", "c", "a"]), "dragging a tag saves its new order");
  await click("#sheet-close");
  await browser.waitFor("document.querySelector('#overlay').hidden");
  const chipTags = () => browser.evaluate("[...document.querySelectorAll('#chips .chip.tag-tint')].map((el) => el.textContent.trim())");
  assert(JSON.stringify(await chipTags()) === JSON.stringify(["乙", "丙", "甲"]), "dragging a tag reorders the filter chips");
  const chipLabels = () => browser.evaluate("[...document.querySelectorAll('#chips .chip')].map((el) => el.textContent.trim()).filter((text) => text !== '标签')");
  assert(JSON.stringify(await chipLabels()) === JSON.stringify(["全部", "乙", "丙", "甲", "未分类"]), "the untagged filter sits after all tags");
  await browser.navigate(`${server.url}/preview/page.html?lang=zh`);
  await browser.waitFor("document.querySelectorAll('.note-card').length === 4");
  assert(JSON.stringify(await chipTags()) === JSON.stringify(["乙", "丙", "甲"]), "tag order survives a page rebuild");
  await click(".add-chip");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  await browser.evaluate("document.querySelector('.tag-list > .tag-manage-row .tag-drag-handle').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))");
  await browser.waitFor("[...document.querySelectorAll('.tag-list > .tag-manage-row .tag-row-name')].map((el) => el.textContent).join(',') === '#丙,#乙,#甲'");
  assert(JSON.stringify((await get("tagOrder"))?.ids) === JSON.stringify(["c", "b", "a"]), "arrow keys on a tag handle move it");
  await setValue("#tag-search", "乙");
  await browser.waitFor("document.querySelectorAll('.tag-drag-handle').length === 0");
  assert(true, "tag drag handles hide while searching tags");
  await setValue("#tag-search", "");
  await browser.waitFor("document.querySelectorAll('.tag-drag-handle').length === 3");
  await click("#sheet-close");
  await browser.waitFor("document.querySelector('#overlay').hidden");

  await browser.evaluate("window.__mock.nextChoose = 'manual'");
  await click("#sort-btn");
  await browser.waitFor("document.querySelectorAll('.note-drag-handle').length === 4");
  assert(JSON.stringify(await titles()) === JSON.stringify(["第一条", "第二条", "第三条", "第四条"]), "manual sorting starts from the modified-time order");
  assert((await browser.evaluate("window.__mock.deviceStorage.get('ui:list')?.sort")) === "manual", "the manual sort choice is saved on this device");
  await dragNote(0, 2);
  await browser.waitFor("[...document.querySelectorAll('.note-card .note-title')].map((el) => el.textContent).join(',') === '第二条,第三条,第一条,第四条'");
  assert(JSON.stringify((await get("noteOrder"))?.ids) === JSON.stringify(["two", "three", "one", "four"]), "dragging a note saves its manual order");
  await browser.navigate(`${server.url}/preview/page.html?lang=zh`);
  await browser.waitFor("document.querySelectorAll('.note-card').length === 4");
  await browser.waitFor("document.querySelectorAll('.note-drag-handle').length === 4");
  assert(JSON.stringify(await titles()) === JSON.stringify(["第二条", "第三条", "第一条", "第四条"]), "manual note order survives a page rebuild");
  await browser.evaluate("document.querySelector('.note-cell .note-drag-handle').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))");
  await browser.waitFor("[...document.querySelectorAll('.note-card .note-title')].map((el) => el.textContent).join(',') === '第三条,第二条,第一条,第四条'");
  assert(JSON.stringify((await get("noteOrder"))?.ids) === JSON.stringify(["three", "two", "one", "four"]), "arrow keys on a note handle move it");
  await browser.evaluate(`(async () => {
    await window.__mock.storage.set("note:pin", {
      v: 1, id: "pin", kind: "entries", title: "钉住", text: "钉住", tag: null,
      created: 5000, updated: 9000, pinned: true, archived: null, deleted: null,
    });
    return true;
  })()`);
  await browser.waitFor("document.querySelectorAll('.note-card').length === 5");
  await browser.waitFor("document.querySelectorAll('.note-drag-handle').length === 5");
  assert(JSON.stringify(await titles()) === JSON.stringify(["钉住", "第三条", "第二条", "第一条", "第四条"]), "a pinned note stays above the manual order");
  await dragNote(1, 0);
  await browser.wait(250);
  assert(JSON.stringify(await titles()) === JSON.stringify(["钉住", "第三条", "第二条", "第一条", "第四条"]), "dragging an unpinned note cannot cross a pinned note");
  await browser.evaluate("document.querySelectorAll('.note-cell')[1].querySelector('.note-drag-handle').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))");
  await browser.wait(150);
  assert(JSON.stringify(await titles()) === JSON.stringify(["钉住", "第三条", "第二条", "第一条", "第四条"]), "arrow keys also keep an unpinned note below pinned notes");

  const errors = browser.errors.filter((line) => !line.includes("favicon"));
  assert(errors.length === 0, `no console or runtime errors${errors.length ? `: ${errors.join(" | ")}` : ""}`);
  console.log(`\nAll ${passed} checks passed.`);
} catch (error) {
  console.error(error.message);
  console.error("Browser errors:", browser.errors);
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}
