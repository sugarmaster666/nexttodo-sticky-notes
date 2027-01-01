// Makes preview/page.html from the built plugin page, adding the mock `nt` and components.
// Run after `npm run build`: node preview/build.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const pageHead = `<link rel="stylesheet" href="./base.css" />
    <script src="./theme.js"></script>
    <script src="./components.js"></script>
    <script src="./mock.js"></script>
    `;
const backgroundHead = `<script src="./mock.js"></script>`;

for (const [from, to, head] of [
  ["index.html", "page.html", pageHead],
  ["settings.html", "settings.html", pageHead],
  ["background.html", "background.html", backgroundHead],
]) {
  const source = readFileSync(join(root, "dist", "plugin", from), "utf8");
  const injected = /<meta\s+name="viewport"[^>]*>/i.test(source)
    ? source.replace(/<meta\s+name="viewport"[^>]*>/i, (tag) => `${tag}\n    ${head}`)
    : source.replace(/<head[^>]*>/i, (tag) => `${tag}\n    ${head}`);
  if (injected === source) throw new Error(`No viewport meta in ${from}`);
  writeFileSync(join(here, to), injected);
  console.log(`preview/${to}`);
}
