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

try {
  await browser.setViewport(390, 844, 2, true);

  /* ---------------------------------------------------------- page: notes */
  await browser.navigate(`${server.url}/preview/page.html?fresh=1&lang=zh`);
  await browser.waitFor("!document.querySelector('#empty').hidden");
  assert((await browser.evaluate("document.querySelector('#title').textContent")) === "便签", "empty page opens with its title");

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

  // New note, autosave, pin, tag.
  await click("#fab");
  await browser.waitFor("!document.querySelector('#editor-view').hidden");
  await setValue("#editor", "第一条便签\n第二行");
  await browser.waitFor("window.__mock.storage.keys().some((key) => key.startsWith('note:'))", 6000);
  const noteKey = (await keys()).find((key) => key.startsWith("note:"));
  let note = await get(noteKey);
  assert(note.text === "第一条便签\n第二行", "note text is autosaved");
  assert(note.tag === null && note.pinned === false, "new note starts untagged and unpinned");
  await browser.waitFor("document.querySelector('#status').textContent === '已保存'");

  await click("#pin-btn");
  await browser.wait(400);
  note = await get(noteKey);
  assert(note.pinned === true, "pin is saved");

  await clickText("#tag-picker .chip", "测试");
  await browser.wait(400);
  note = await get(noteKey);
  assert(note.tag === tagKey.slice(4), "tag is set on the note");

  // Android back closes the editor.
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#editor-view').hidden");
  assert((await count(".note-card")) === 1, "note card shows after the editor closes");
  assert(await browser.evaluate("document.querySelector('.note-card').textContent.includes('第一条便签')"), "card shows the note text");

  // Search and tag filter.
  await setValue("#search", "第二行");
  assert((await count(".note-card")) === 1, "search finds the note by a later line");
  await setValue("#search", "不存在");
  await browser.waitFor("!document.querySelector('#empty').hidden");
  await setValue("#search", "");
  await clickText("#chips .chip", "测试");
  assert((await count(".note-card")) === 1, "tag filter shows the tagged note");
  await clickText("#chips .chip", "全部");

  // Archive and unarchive.
  await click(".note-card");
  await browser.waitFor("!document.querySelector('#editor-view').hidden");
  await click("#more-btn");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  await clickText(".menu-row", "归档");
  await browser.waitFor("document.querySelector('#editor-view').hidden");
  assert((await count(".note-card")) === 0, "archived note leaves the main list");
  await click("#more-btn");
  await clickText(".menu-row", "归档");
  await browser.waitFor("document.querySelector('#title').textContent === '归档'");
  assert((await count(".note-card")) === 1, "archived note is listed under Archive");
  await click(".note-card");
  await browser.waitFor("!document.querySelector('#editor-view').hidden");
  await click("#more-btn");
  await clickText(".menu-row", "取消归档");
  await browser.waitFor("document.querySelector('#editor-view').hidden");
  assert((await count(".note-card")) === 0, "unarchived note leaves Archive");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#title').textContent === '便签'");
  assert((await count(".note-card")) === 1, "note is back in the main list");

  // Trash, read-only editor, restore.
  await click(".note-card");
  await click("#more-btn");
  await clickText(".menu-row", "移到回收站");
  await browser.waitFor("document.querySelector('#editor-view').hidden");
  assert((await count(".note-card")) === 0, "trashed note leaves the main list");
  await click("#more-btn");
  await clickText(".menu-row", "回收站");
  await browser.waitFor("document.querySelector('#title').textContent === '回收站'");
  assert((await count(".note-card")) === 1, "trashed note is listed under Trash");
  await click(".note-card");
  await browser.waitFor("!document.querySelector('#editor-view').hidden");
  assert(await browser.evaluate("document.querySelector('#editor').readOnly === true"), "trashed note opens read-only");
  await click("#more-btn");
  await clickText(".menu-row", "恢复");
  await browser.waitFor("document.querySelector('#editor-view').hidden");
  assert((await count(".note-card")) === 0, "restored note leaves Trash");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#title').textContent === '便签'");
  assert((await count(".note-card")) === 1, "restored note is back in the main list");

  // Export and import.
  await click("#more-btn");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  await clickText(".menu-row", "导出");
  await browser.waitFor("window.__mock.saved !== null");
  const exported = JSON.parse(await browser.evaluate("window.__mock.saved.text"));
  assert(exported.format === "nexttodo-sticky-notes" && exported.notes.length === 1 && exported.tags.length === 1, "export has the note and the tag");

  await browser.evaluate(`window.__mock.nextImportFiles = [new File([JSON.stringify({
    format: "nexttodo-sticky-notes", version: 1, exportedAt: new Date().toISOString(),
    notes: [{ id: "imp-1", text: "导入的便签", tag: null, created: Date.now(), updated: Date.now(), pinned: false, archived: null, deleted: null }],
    tags: [],
  })], "import.json", { type: "application/json" })]`);
  await click("#more-btn");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  await clickText(".menu-row", "导入");
  await browser.waitFor("window.__mock.storage.keys().includes('note:imp-1')");
  await browser.waitFor("document.querySelectorAll('.note-card').length === 2");
  assert((await get("note:imp-1")).text === "导入的便签", "import adds a note from the file");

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
  await browser.waitFor("document.querySelector('#title').textContent === '回收站'");
  await click(".note-card");
  await browser.waitFor("!document.querySelector('#editor-view').hidden");
  await click("#more-btn");
  await clickText(".menu-row", "彻底删除");
  await browser.waitFor("document.querySelector('#editor-view').hidden");
  await browser.waitFor(`!window.__mock.storage.keys().includes(${JSON.stringify(noteKey)})`);
  assert(true, "permanent delete removes the note from storage");
  await browser.evaluate("window.__mock.back()");
  await browser.waitFor("document.querySelector('#title').textContent === '便签'");

  // Language switch.
  await browser.evaluate(`window.__mock.setContext({ language: "en" })`);
  await browser.waitFor("document.querySelector('#title').textContent === 'Notes'");
  assert((await browser.evaluate("document.querySelector('#search').placeholder")) === "Search notes", "context change switches the language");

  /* ---------------------------------------------------------------- panel */
  await browser.navigate(`${server.url}/preview/panel.html?seed=1&place=panel&lang=zh`);
  await browser.waitFor("!document.querySelector('#pinned').hidden");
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
