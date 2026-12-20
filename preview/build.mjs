// Makes preview/page.html and preview/panel.html from the built plugin pages, adding the mock `nt` and components.
// Run after `npm run build`: node preview/build.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const head = `<link rel="stylesheet" href="./base.css" />
    <script src="./components.js"></script>
    <script src="./mock.js"></script>
    `;

for (const [from, to] of [
  ["index.html", "page.html"],
  ["panel.html", "panel.html"],
]) {
  const source = readFileSync(join(root, "dist", "plugin", from), "utf8");
  const injected = source.replace(/<meta\s+name="viewport"[^>]*>/i, (tag) => `${tag}\n    ${head}`);
  if (injected === source) throw new Error(`No viewport meta in ${from}`);
  writeFileSync(join(here, to), injected);
  console.log(`preview/${to}`);
}
