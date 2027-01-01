// Renders the mock pages to PNGs: the two packaged screenshots, plus previews/out for checking themes and layouts.
// Run after `npm run build && node preview/build.mjs`: node preview/shots.mjs
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { launch, serve } from "./cdp.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const out = join(here, "out");
const server = await serve(root);
const browser = await launch({ port: 9341 });

async function shot(name, url, { width = 390, height = 844, scale = 2, mobile = true, ready } = {}) {
  await browser.setViewport(width, height, scale, mobile);
  await browser.navigate(`${server.url}${url}`);
  if (ready) await browser.waitFor(ready);
  await browser.wait(350);
  const file = join(out, name);
  await browser.screenshot(file);
  console.log(`preview/out/${name}`);
}

try {
  await browser.setViewport(390, 844, 2, true);
  await browser.navigate(`${server.url}/preview/page.html?demo=1&lang=zh&chrome=1`);
  await browser.waitFor(`document.querySelectorAll('.note-card').length > 0`);
  await browser.wait(350);
  await browser.screenshot(join(root, "screenshot.png"));
  console.log("screenshot.png");

  await browser.navigate(`${server.url}/preview/page.html?demo=1&lang=zh&open=note&chrome=1`);
  await browser.waitFor(`document.querySelector('#app').dataset.view === "note-view"`);
  await browser.wait(450);
  await browser.screenshot(join(root, "screenshot-note.png"));
  console.log("screenshot-note.png");

  await browser.navigate(`${server.url}/preview/page.html?demo=1&lang=zh&open=editor&chrome=1`);
  await browser.waitFor(`document.querySelector('#app').dataset.view === "note-edit"`);
  await browser.wait(450);
  await browser.screenshot(join(root, "screenshot-editor.png"));
  console.log("screenshot-editor.png");

  await browser.navigate(`${server.url}/preview/page.html?demo=1&lang=zh&chrome=1`);
  await browser.waitFor(`document.querySelectorAll('.note-card').length > 0`);
  await browser.evaluate("document.querySelector('#fab').click()");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  await browser.wait(300);
  await browser.screenshot(join(root, "screenshot-new.png"));
  console.log("screenshot-new.png");

  await browser.navigate(`${server.url}/preview/page.html?demo=1&lang=zh&chrome=1`);
  await browser.waitFor(`document.querySelectorAll('.note-card').length > 0`);
  await browser.evaluate("document.querySelector('#more-btn').click()");
  await browser.waitFor("!document.querySelector('#overlay').hidden");
  await browser.evaluate("[...document.querySelectorAll('.menu-row')].find((el) => el.textContent.includes('多选')).click()");
  await browser.waitFor("!document.querySelector('#select-bar').hidden");
  await browser.evaluate("document.querySelectorAll('.note-card')[0].click()");
  await browser.wait(80);
  await browser.evaluate("document.querySelectorAll('.note-card')[1].click()");
  await browser.wait(250);
  await browser.screenshot(join(root, "screenshot-select.png"));
  console.log("screenshot-select.png");

  await shot("phone-light.png", "/preview/page.html?demo=1&lang=zh&chrome=1", { ready: `document.querySelectorAll('.note-card').length > 0` });
  await shot("phone-dark.png", "/preview/page.html?demo=1&lang=zh&dark=1&chrome=1", { ready: `document.querySelectorAll('.note-card').length > 0` });
  await shot("phone-en.png", "/preview/page.html?demo=1&lang=en&chrome=1", { ready: `document.querySelectorAll('.note-card').length > 0` });
  await shot("phone-empty.png", "/preview/page.html?fresh=1&lang=zh&chrome=1", { ready: `!document.querySelector('#empty').hidden` });
  await shot("phone-tags.png", "/preview/page.html?demo=1&lang=zh&open=tags&chrome=1", { ready: `!document.querySelector('#overlay').hidden` });
  await shot("phone-settings.png", "/preview/settings.html?lang=zh&chrome=1", { ready: `document.querySelectorAll('nt-card').length === 4` });
  await shot("phone-settings-dark.png", "/preview/settings.html?lang=zh&dark=1&chrome=1", { ready: `document.querySelectorAll('nt-card').length === 4` });
  await shot("phone-note.png", "/preview/page.html?demo=1&lang=zh&open=note&chrome=1", { ready: `document.querySelector('#app').dataset.view === "note-view"` });
  await shot("phone-note-dark.png", "/preview/page.html?demo=1&lang=zh&dark=1&open=note&chrome=1", { ready: `document.querySelector('#app').dataset.view === "note-view"` });
  await shot("phone-editor-dark.png", "/preview/page.html?demo=1&lang=zh&dark=1&open=editor&chrome=1", { ready: `document.querySelector('#app').dataset.view === "note-edit"` });
  // Seed the demo notes first so the widget screenshots show the real published card html.
  await browser.navigate(`${server.url}/preview/page.html?demo=1&lang=zh`);
  await browser.waitFor("Boolean(window.__mock.storage.get('card:quick')?.html)");
  await shot("widget-preview.png", "/preview/widget.html?lang=zh", { ready: "document.querySelector('#quick-card')?.shadowRoot?.querySelector('.sn')" });
  await shot("widget-preview-dark.png", "/preview/widget.html?lang=zh&dark=1", { ready: "document.querySelector('#quick-card')?.shadowRoot?.querySelector('.sn')" });
  await shot("wide-light.png", "/preview/page.html?demo=1&lang=zh&wide=1", { width: 1100, height: 760, scale: 1, mobile: false, ready: `document.querySelectorAll('.note-card').length > 0` });
  await shot("wide-note.png", "/preview/page.html?demo=1&lang=zh&wide=1&open=note", { width: 1100, height: 760, scale: 1, mobile: false, ready: `document.querySelector('#app').dataset.view === "note-view"` });
} finally {
  await browser.close();
  await server.close();
}
