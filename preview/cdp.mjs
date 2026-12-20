// A tiny static server and Chrome DevTools Protocol driver for checking the plugin's pages outside NextTodo.
// Preview-only (not packaged).
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, normalize, resolve } from "node:path";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};

export async function serve(root, port = 0) {
  const base = resolve(root);
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://x");
    if (url.pathname === "/favicon.ico") {
      res.statusCode = 204;
      res.end();
      return;
    }
    let path = normalize(join(base, decodeURIComponent(url.pathname)));
    if (!path.startsWith(base)) {
      res.statusCode = 403;
      res.end();
      return;
    }
    if (existsSync(path) && statSync(path).isDirectory()) path = join(path, "index.html");
    if (!existsSync(path) || !statSync(path).isFile()) {
      res.statusCode = 404;
      res.end("not found");
      return;
    }
    res.setHeader("Content-Type", TYPES[extname(path).toLowerCase()] ?? "application/octet-stream");
    res.end(readFileSync(path));
  });
  await new Promise((done) => server.listen(port, "127.0.0.1", done));
  const address = server.address();
  return { url: `http://127.0.0.1:${address.port}`, close: () => new Promise((done) => server.close(done)) };
}

export async function launch({ port = 9333 } = {}) {
  const chrome = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((path) => existsSync(path));
  if (!chrome) throw new Error("No Chrome or Edge found");
  const profile = mkdtempSync(join(tmpdir(), "sticky-preview-"));
  const proc = spawn(
    chrome,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--hide-scrollbars",
      "--disable-extensions",
      "--disable-background-networking",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  let version;
  for (let i = 0; i < 100; i += 1) {
    try {
      version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      break;
    } catch {
      await new Promise((done) => setTimeout(done, 100));
    }
  }
  if (!version) {
    proc.kill();
    throw new Error("Chrome did not start");
  }
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done, fail) => {
    ws.onopen = done;
    ws.onerror = fail;
  });
  let id = 0;
  const pending = new Map();
  const listeners = new Map();
  const errors = [];
  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const waiting = pending.get(message.id);
      if (!waiting) return;
      pending.delete(message.id);
      if (message.error) waiting.reject(new Error(message.error.message));
      else waiting.resolve(message.result);
      return;
    }
    if (message.method === "Runtime.exceptionThrown") {
      errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    }
    if (message.method === "Log.entryAdded" && message.params.entry.level === "error") {
      errors.push(message.params.entry.text);
    }
    for (const fn of listeners.get(message.method) ?? []) fn(message.params);
  };
  const send = (method, params = {}) =>
    new Promise((resolvePromise, reject) => {
      const mid = ++id;
      pending.set(mid, { resolve: resolvePromise, reject });
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
  const on = (method, fn) => {
    const list = listeners.get(method) ?? [];
    list.push(fn);
    listeners.set(method, list);
  };
  const once = (method) =>
    new Promise((resolvePromise) => {
      const fn = (params) => {
        listeners.set(
          method,
          (listeners.get(method) ?? []).filter((item) => item !== fn),
        );
        resolvePromise(params);
      };
      on(method, fn);
    });
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Log.enable");
  const evaluate = async (expression) => {
    const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  };
  const navigate = async (url) => {
    const loaded = once("Page.loadEventFired");
    await send("Page.navigate", { url });
    await loaded;
  };
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const waitFor = async (expression, timeout = 6000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (await evaluate(`Boolean(${expression})`)) return true;
      await wait(100);
    }
    throw new Error(`Timed out waiting for: ${expression}`);
  };
  const setViewport = (width, height, scale = 1, mobile = false) =>
    send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile });
  const screenshot = async (path) => {
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, Buffer.from(data, "base64"));
  };
  const close = async () => {
    ws.close();
    proc.kill();
    await wait(400);
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {
      // The browser may still hold a file; the temp folder is harmless.
    }
  };
  return { send, evaluate, navigate, wait, waitFor, setViewport, screenshot, on, close, errors };
}
