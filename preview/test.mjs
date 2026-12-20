// Functional checks of the built page and panel against the mock `nt`, driven through Chrome DevTools Protocol.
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
const keys = () => browser.evaluate("window.__mock.storage.keys()");
const get = (key) => browser.evaluate(`window.__mock.storage.get(${JSON.stringify(key)})`);
const count = (selector) => browser.evaluate(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
const view = () => browser.evaluate("document.querySelector('#app').dataset.view");
const selectEditor = (start, end) =>
  browser.evaluate(`(() => { const el = document.querySelector('#editor'); el.focus(); el.setSelectionRange(${start}, ${end}); return el.value; })()`);
const pressEnter = () =>
  browser.evaluate(`(() => {
    const el = document.querySelector('#editor');
    el.focus();
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    return el.value;
  })()`);

try {
  await browser.setViewport(390, 844, 2, true);

  /* ---------------------------------------------------------- page: notes */
  await browser.navigate(`${server.url}/preview/page.html?fresh=1&lang=zh`);
  await browser.waitFor("!document.querySelector('#empty').hidden");
  assert((await view()) === "list", "empty page opens on the list");
  assert((await browser.evaluate("document.querySelector('#search').placeholder")) === "搜索便签", "search placeholder is in Chinese");

  // Create a tag.
  await click(".add-chip");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  await setValue("#tag-name", "测试");
  await click('.swatch[data-color="green"]');
  await click(".tag-actions nt-button");
  await browser.waitFor("document.querySelectorAll('.tag-row').length === 1");
  const tagKey = (await keys()).find((key) => key.startsWith("tag:"));
  const tag = await get(tagKey);
  assert(tag.name === "测试" && tag.color === "green", "tag is saved with its name and colour");
  await click("#sheet-close");
  await browser.waitFor("document.querySelector('#overlay').hidden");

  // New note: title, body, Markdown toolbar, preview and checkboxes.
  await click("#fab");
  await browser.waitFor("!document.querySelector('#editor-view').hidden");
  assert((await view()) === "editor", "new note opens the editor");
  assert(await browser.evaluate("document.querySelector('#editor').hidden === false"), "new note starts in editing mode");
  assert((await browser.evaluate("document.querySelector('#pin-label').textContent")) === "置顶", "pin button has a text label");
  await setValue("#title-input", "测试标题");
  await setValue("#editor", "第一条便签\n第二行");

  await selectEditor(0, "第一条便签\n第二行".length);
  await click("#fmt-bullet");
  assert((await browser.evaluate("document.querySelector('#editor').value")) === "- 第一条便签\n- 第二行", "bullet list prefixes the selected lines");
  await click("#fmt-numbered");
  assert((await browser.evaluate("document.querySelector('#editor').value")) === "1. 第一条便签\n2. 第二行", "numbered list replaces the bullet prefix");
  await selectEditor(0, "1. 第一条便签".length);
  await click("#fmt-indent");
  assert((await browser.evaluate("document.querySelector('#editor').value")).startsWith("  1. 第一条便签"), "indent adds two spaces");
  await click("#fmt-outdent");
  assert((await browser.evaluate("document.querySelector('#editor').value")).startsWith("1. 第一条便签"), "outdent removes the indentation");
  await selectEditor(0, "1. 第一条便签\n2. 第二行".length);
  await click("#fmt-checkbox");
  assert((await browser.evaluate("document.querySelector('#editor').value")) === "- [ ] 第一条便签\n- [ ] 第二行", "checkbox list adds Markdown checkboxes");
  await click("#fmt-undo");
  assert((await browser.evaluate("document.querySelector('#editor').value")) === "1. 第一条便签\n2. 第二行", "undo restores the previous text");

  // Enter continues checkboxes and lists, and an empty item leaves the list.
  await setValue("#editor", "- [ ] 第一项");
  await selectEditor("- [ ] 第一项".length, "- [ ] 第一项".length);
  assert((await pressEnter()) === "- [ ] 第一项\n- [ ] ", "Enter continues a checkbox item");
  await setValue("#editor", "1. 第一项");
  await selectEditor("1. 第一项".length, "1. 第一项".length);
  assert((await pressEnter()) === "1. 第一项\n2. ", "Enter continues a numbered list and counts up");
  await setValue("#editor", "- 第一项");
  await selectEditor("- 第一项".length, "- 第一项".length);
  assert((await pressEnter()) === "- 第一项\n- ", "Enter continues a bulleted list");
  await setValue("#editor", "- [ ] 第一项\n- [ ] ");
  await selectEditor("- [ ] 第一项\n- [ ] ".length, "- [ ] 第一项\n- [ ] ".length);
  assert((await pressEnter()) === "- [ ] 第一项\n", "Enter on an empty item leaves the list");

  // Preview, then tick a checkbox in it.
  await setValue("#editor", "- [ ] 任务一\n- [ ] 任务二");
  await browser.waitFor("window.__mock.storage.keys().some((key) => key.startsWith('note:'))", 6000);
  const noteKey = (await keys()).find((key) => key.startsWith("note:"));
  await browser.waitFor("window.__mock.storage.get(window.__mock.storage.keys().find((key) => key.startsWith('note:'))).title === '测试标题'");
  await click("#toggle-preview");
  await browser.waitFor("document.querySelector('#preview').hidden === false && document.querySelector('#editor').hidden === true");
  assert((await browser.evaluate("document.querySelector('#preview-label').textContent")) === "编辑", "preview button becomes Edit");
  await browser.waitFor("document.querySelector('#preview').shadowRoot.querySelector('.box') !== null");
  await browser.evaluate("document.querySelector('#preview').shadowRoot.querySelector('.box').click()");
  await browser.waitFor(`window.__mock.storage.get(${JSON.stringify(noteKey)}).text.includes('- [x] 任务一')`, 6000);
  assert(true, "ticking a checkbox in the preview saves the Markdown");
  await click("#toggle-preview");
  await browser.waitFor("document.querySelector('#editor').hidden === false");
  assert((await browser.evaluate("document.querySelector('#editor').value")).includes("- [x] 任务一"), "editing mode shows the ticked checkbox");

  await setValue("#editor", "第一条便签\n第二行");
  await browser.waitFor(`window.__mock.storage.get(${JSON.stringify(noteKey)}).text === '第一条便签\\n第二行'`, 6000);
  let note = await get(noteKey);
  assert(note.title === "测试标题" && note.text === "第一条便签\n第二行", "title and body are autosaved");
  assert(note.tag === null && note.pinned === false, "new note starts untagged and unpinned");
  await browser.waitFor("document.querySelector('#status').textContent === '已保存'");

  await click("#pin-btn");
  await browser.wait(400);
  note = await get(noteKey);
  assert(note.pinned === true, "pin is saved");
  assert((await browser.evaluate("document.querySelector('#pin-label').textContent")) === "已置顶", "pin button shows the pinned state");

  await clickText("#tag-picker .chip", "测试");
  await browser.wait(400);
  note = await get(noteKey);
  assert(note.tag === tagKey.slice(4), "tag is set on the note");

  // Android back closes the editor.
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#editor-view').hidden");
  assert((await count(".note-card")) === 1, "note card shows after the editor closes");
  assert(await browser.evaluate("document.querySelector('.note-card').textContent.includes('测试标题')"), "card shows the title");
  assert(await browser.evaluate("document.querySelector('.note-card .pin-badge').textContent === '已置顶'"), "card shows a pinned badge");

  // A title-only note is saved, shown and can be opened again.
  await click("#fab");
  await browser.waitFor("!document.querySelector('#editor-view').hidden");
  await setValue("#title-input", "只有标题");
  await browser.waitFor("window.__mock.storage.keys().filter((key) => key.startsWith('note:')).some((key) => window.__mock.storage.get(key).title === '只有标题')", 6000);
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#editor-view').hidden");
  assert((await count(".note-card")) === 2, "a title-only note is kept in the list");
  assert(await browser.evaluate("[...document.querySelectorAll('.note-card')].some((el) => el.textContent.includes('只有标题'))"), "the title-only card shows its title");
  await browser.evaluate(`[...document.querySelectorAll('.note-card')].find((el) => el.textContent.includes('只有标题')).click()`);
  await browser.waitFor("!document.querySelector('#editor-view').hidden");
  assert((await browser.evaluate("document.querySelector('#title-input').value")) === "只有标题", "the title-only note opens with its title");
  await setValue("#title-input", "");
  await browser.waitFor("window.__mock.storage.keys().filter((key) => key.startsWith('note:')).every((key) => window.__mock.storage.get(key).title !== '只有标题')", 6000);
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#editor-view').hidden");
  await browser.waitFor("document.querySelectorAll('.note-card').length === 1");

  // Clearing the body (and then the title too) must not close the editor while it is still open.
  await click(".note-card");
  await browser.waitFor("!document.querySelector('#editor-view').hidden");
  await click("#toggle-preview");
  await browser.waitFor("document.querySelector('#editor').hidden === false");
  await setValue("#editor", "");
  await browser.waitFor(`window.__mock.storage.get(${JSON.stringify(noteKey)}).text === ""`, 6000);
  await browser.wait(300);
  assert(await browser.evaluate("document.querySelector('#editor-view').hidden === false && document.querySelector('#app').dataset.view === 'editor'"), "clearing the body keeps the editor open");
  await setValue("#title-input", "");
  await browser.waitFor(`window.__mock.storage.get(${JSON.stringify(noteKey)}).title === ""`, 6000);
  await browser.wait(300);
  assert(await browser.evaluate("document.querySelector('#editor-view').hidden === false && document.querySelector('#app').dataset.view === 'editor'"), "clearing the title too keeps the editor open");
  await setValue("#title-input", "测试标题");
  await setValue("#editor", "第一条便签\n第二行");
  await browser.waitFor(`window.__mock.storage.get(${JSON.stringify(noteKey)}).text === '第一条便签\\n第二行'`, 6000);
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#editor-view').hidden");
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

  // Existing notes open rendered; Archive and unarchive.
  await click(".note-card");
  await browser.waitFor("!document.querySelector('#editor-view').hidden");
  assert(await browser.evaluate("document.querySelector('#preview').hidden === false && document.querySelector('#editor').hidden === true"), "existing note opens in preview mode");
  await click("#more-btn");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  await clickText(".menu-row", "归档");
  await browser.waitFor("document.querySelector('#editor-view').hidden");
  assert((await count(".note-card")) === 0, "archived note leaves the main list");
  await click("#more-btn");
  await clickText(".menu-row", "归档");
  await browser.waitFor(`document.querySelector('#app').dataset.view === "archive"`);
  assert((await count(".note-card")) === 1, "archived note is listed under Archive");
  await click(".note-card");
  await browser.waitFor("!document.querySelector('#editor-view').hidden");
  await click("#more-btn");
  await clickText(".menu-row", "取消归档");
  await browser.waitFor("document.querySelector('#editor-view').hidden");
  assert((await count(".note-card")) === 0, "unarchived note leaves Archive");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app').dataset.view === "list"`);
  assert((await count(".note-card")) === 1, "note is back in the main list");

  // Trash, read-only preview, restore.
  await click(".note-card");
  await click("#more-btn");
  await clickText(".menu-row", "移到回收站");
  await browser.waitFor("document.querySelector('#editor-view').hidden");
  assert((await count(".note-card")) === 0, "trashed note leaves the main list");
  await click("#more-btn");
  await clickText(".menu-row", "回收站");
  await browser.waitFor(`document.querySelector('#app').dataset.view === "trash"`);
  assert((await count(".note-card")) === 1, "trashed note is listed under Trash");
  await click(".note-card");
  await browser.waitFor("!document.querySelector('#editor-view').hidden");
  assert(await browser.evaluate("document.querySelector('#preview').hidden === false && !document.querySelector('#preview').hasAttribute('checkable')"), "trashed note opens as a read-only preview");
  await click("#more-btn");
  await clickText(".menu-row", "恢复");
  await browser.waitFor("document.querySelector('#editor-view').hidden");
  assert((await count(".note-card")) === 0, "restored note leaves Trash");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app').dataset.view === "list"`);
  assert((await count(".note-card")) === 1, "restored note is back in the main list");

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
    notes: [{ id: "imp-1", title: "导入标题", text: "导入的便签", tag: null, created: Date.now(), updated: Date.now(), pinned: false, archived: null, deleted: null }],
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
  await browser.evaluate(`document.querySelector('.tag-row .icon-btn[aria-label="删除"]').click()`);
  await browser.waitFor("window.__mock.storage.keys().filter((key) => key.startsWith('tag:')).length === 0");
  await click("#sheet-close");
  await browser.waitFor("document.querySelector('#overlay').hidden");
  await browser.evaluate(`[...document.querySelectorAll('.note-card')].find((el) => el.textContent.includes('第一条便签')).click()`);
  await browser.waitFor("!document.querySelector('#editor-view').hidden");
  assert(await browser.evaluate("document.querySelector('#tag-picker .chip.on').textContent.includes('未分类')"), "deleted tag shows the note as untagged");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#editor-view').hidden");

  // Permanent delete from Trash.
  await browser.evaluate(`[...document.querySelectorAll('.note-card')].find((el) => el.textContent.includes('第一条便签')).click()`);
  await click("#more-btn");
  await clickText(".menu-row", "移到回收站");
  await browser.waitFor("document.querySelector('#editor-view').hidden");
  await click("#more-btn");
  await clickText(".menu-row", "回收站");
  await browser.waitFor(`document.querySelector('#app').dataset.view === "trash"`);
  await click(".note-card");
  await browser.waitFor("!document.querySelector('#editor-view').hidden");
  await click("#more-btn");
  await clickText(".menu-row", "彻底删除");
  await browser.waitFor("document.querySelector('#editor-view').hidden");
  await browser.waitFor(`!window.__mock.storage.keys().includes(${JSON.stringify(noteKey)})`);
  assert(true, "permanent delete removes the note from storage");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor(`document.querySelector('#app').dataset.view === "list"`);

  // Language switch.
  await browser.evaluate(`window.__mock.setContext({ language: "en" })`);
  await browser.waitFor(`document.querySelector('#search').placeholder === "Search notes"`);
  assert(true, "context change switches the language");
  await click(".note-card");
  await browser.waitFor("!document.querySelector('#editor-view').hidden");
  assert((await browser.evaluate("document.querySelector('#preview-label').textContent")) === "Edit", "preview button is translated");
  assert((await browser.evaluate("document.querySelector('#title-input').placeholder")) === "Title (optional)", "title placeholder is translated");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#editor-view').hidden");

  /* ---------------------------------------------------------------- panel */
  await browser.navigate(`${server.url}/preview/panel.html?seed=1&place=panel&lang=zh`);
  await browser.waitFor("!document.querySelector('#pinned').hidden");
  assert((await browser.evaluate("document.querySelector('#pinned-list .pinned-text').textContent")) === "每日十分钟", "panel shows pinned note titles");
  const before = (await keys()).length;
  await setValue("#text", "面板里记的一条");
  await clickText("#chips .chip", "工作");
  await click("#save");
  await browser.waitFor(`window.__mock.storage.keys().length > ${before}`);
  const panelNote = await browser.evaluate(`(() => {
    for (const key of window.__mock.storage.keys().filter((key) => key.startsWith("note:"))) {
      const value = window.__mock.storage.get(key);
      if (value.text === "面板里记的一条") return value;
    }
    return null;
  })()`);
  assert(panelNote !== null, "panel quick note is saved");
  assert(panelNote.tag === "t4", "panel quick note keeps the selected tag");
  assert(panelNote.title === "", "panel quick note has an empty title");
  assert((await browser.evaluate("document.querySelector('#text').value")) === "", "panel clears after saving");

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
