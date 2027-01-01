/* Preview-only mock of NextTodo's `nt` global, backed by localStorage (not packaged). */
(() => {
  const params = new URLSearchParams(location.search);
  // The preview page is the plugin frame: treat it as focused so showKeyboard can put the field back.
  document.hasFocus = () => true;
  const PREFIX = "sticky-preview:";
  const listeners = new Map();
  const backStack = [];
  const toasts = [];

  const emit = (event, value) => {
    const pending = [];
    for (const fn of listeners.get(event) ?? []) {
      try {
        pending.push(Promise.resolve(fn(value)));
      } catch (error) {
        console.error(error);
        pending.push(Promise.reject(error));
      }
    }
    return Promise.allSettled(pending);
  };

  const raw = {
    get(key) {
      const value = localStorage.getItem(PREFIX + key);
      return value == null ? undefined : JSON.parse(value);
    },
    set(key, value) {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
      setTimeout(() => void emit("data", undefined), 0);
    },
    remove(key) {
      localStorage.removeItem(PREFIX + key);
      setTimeout(() => void emit("data", undefined), 0);
    },
    keys() {
      return Object.keys(localStorage)
        .filter((key) => key.startsWith(PREFIX))
        .map((key) => key.slice(PREFIX.length));
    },
    clear() {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith(PREFIX)) localStorage.removeItem(key);
      }
    },
  };

  // Device-local storage, like `nt.device.storage`: kept on this preview browser only.
  const DEVICE_PREFIX = "sticky-preview-device:";
  const deviceRaw = {
    get(key) {
      const value = localStorage.getItem(DEVICE_PREFIX + key);
      return value == null ? undefined : JSON.parse(value);
    },
    set(key, value) {
      localStorage.setItem(DEVICE_PREFIX + key, JSON.stringify(value));
    },
    remove(key) {
      localStorage.removeItem(DEVICE_PREFIX + key);
    },
    keys() {
      return Object.keys(localStorage)
        .filter((key) => key.startsWith(DEVICE_PREFIX))
        .map((key) => key.slice(DEVICE_PREFIX.length));
    },
    clear() {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith(DEVICE_PREFIX)) localStorage.removeItem(key);
      }
    },
  };

  const now = Date.now();
  const demo = {
    tags: [
      { id: "t1", name: "灵感", color: "purple", created: now - 9e6 },
      { id: "t2", name: "生活", color: "green", created: now - 8e6 },
      { id: "t3", name: "购物", color: "orange", created: now - 7e6 },
      { id: "t4", name: "工作", color: "blue", created: now - 6e6 },
    ],
    notes: [
      { id: "n1", kind: "entries", title: "每日十分钟", text: "每天留十分钟，什么都不做，只是坐着。\n\n- [ ] 关掉手机通知\n- [ ] 看看窗外", tag: "t1", created: now - 864e5 * 3, updated: now - 3e5, pinned: true, archived: null, deleted: null },
      { id: "n9", kind: "entries", title: "阳台的薄荷", text: "给阳台的薄荷浇水。", tag: "t2", created: now - 864e5 * 2, updated: now - 36e5, pinned: true, archived: null, deleted: null },
      { id: "n2", kind: "entries", title: "周会问题", text: "**周会提到的三个问题：**\n\n1. 首页加载慢\n2. 搜索结果排序\n3. 新手引导太长", tag: "t4", created: now - 864e5 * 2, updated: now - 12e5, pinned: false, archived: null, deleted: null },
      { id: "n3", kind: "text", title: "", text: "牛奶、鸡蛋、全麦面包、咖啡豆\n\n洗衣液也快用完了", tag: "t3", created: now - 864e5, updated: now - 72e5, pinned: false, archived: null, deleted: null },
      { id: "n12", kind: "text", title: "", text: "如果不知道写什么，就先写今天看到的一件小事。", tag: "t1", created: now - 864e5, updated: now - 9e6, pinned: false, archived: null, deleted: null },
      { id: "n4", kind: "entries", title: "", text: "周末去趟花鸟市场，看看有没有合适的绿萝。\n\n- [ ] 绿萝\n- [ ] 猫粮", tag: "t2", created: now - 864e5 * 3, updated: now - 864e5 - 36e5, pinned: false, archived: null, deleted: null },
      { id: "n10", kind: "text", title: "", text: "试着把手机放在另一个房间，专心读半小时书。", tag: "t4", created: now - 864e5 * 4, updated: now - 864e5 * 2, pinned: false, archived: null, deleted: null },
      { id: "n5", kind: "text", title: "", text: "突然想到：把每天遇到的一个新词记下来，周末翻一翻，说不定能攒成一本自己的小词典。", tag: "t1", created: now - 864e5 * 5, updated: now - 864e5 * 2 - 36e5, pinned: false, archived: null, deleted: null },
      { id: "n11", kind: "text", title: "", text: "想学的三道菜：番茄牛腩、蒜蓉西兰花、葱油拌面。", tag: null, created: now - 864e5 * 6, updated: now - 864e5 * 3, pinned: false, archived: null, deleted: null },
      { id: "n6", kind: "text", title: "", text: "下次旅行想去看一次海边的日出。", tag: null, created: now - 864e5 * 7, updated: now - 864e5 * 4, pinned: false, archived: null, deleted: null },
      { id: "n7", kind: "text", title: "", text: "上个月复盘：把零散的想法放进便签，比硬塞进待办轻松多了。", tag: "t4", created: now - 864e5 * 8, updated: now - 864e5, pinned: false, archived: now - 864e5, deleted: null },
      { id: "n8", kind: "text", title: "", text: "过期的购物清单", tag: "t3", created: now - 864e5 * 9, updated: now - 864e5, pinned: false, archived: null, deleted: now - 864e5 },
    ],
  };

  const seedDemo = () => {
    raw.clear();
    for (const tag of demo.tags) raw.set("tag:" + tag.id, { v: 1, ...tag });
    for (const note of demo.notes) raw.set("note:" + note.id, { v: 1, ...note });
  };

  if (params.get("fresh") === "1") {
    raw.clear();
    deviceRaw.clear();
  }
  const hasNotesOrTags = raw.keys().some((key) => key.startsWith("note:") || key.startsWith("tag:"));
  if (params.get("seed") === "1" || (params.get("demo") === "1" && !hasNotesOrTags)) seedDemo();
  // Demo data from earlier previews had no `kind` on any note, so every card got entry-note
  // bullets. Upgrade those known demo ids in place so an already-open preview shows the
  // difference between entry notes and free notes without clearing the user's preview data.
  for (const id of ["n3", "n12", "n10", "n5", "n11", "n6", "n7", "n8"]) {
    const key = `note:${id}`;
    const note = raw.get(key);
    if (note && !note.kind) raw.set(key, { ...note, kind: "text" });
  }

  const language = params.get("lang") === "en" ? "en" : "zh";
  const dark = params.get("dark") === "1";
  const chrome = params.get("chrome") === "1";
  document.documentElement.dataset.dark = dark ? "1" : "0";
  document.documentElement.dataset.chrome = chrome ? "1" : "0";

  const settingsPage = params.get("place") === "settings" || location.pathname.endsWith("/settings.html");
  const context = {
    plugin: "sugarmaster666/nexttodo-sticky-notes",
    place: settingsPage ? "settings" : params.get("place") === "background" ? "background" : "page",
    id: settingsPage ? undefined : "notes",
    // NextTodo 1.9 passes a card button's data-item here; page.html?item=new%3Aentries simulates it.
    item: params.get("item") || undefined,
    user: "preview",
    language,
    theme: { base: "default", controls: "default", motion: "default", dark },
    layout: params.get("wide") === "1" ? "wide" : "narrow",
    can: { notify: false, notifyActions: false, notifyWindow: false, paste: true, share: true, vibrate: true, keepAwake: true, location: false },
  };

  const toastEl = document.createElement("div");
  toastEl.id = "mock-toast";
  toastEl.hidden = true;
  toastEl.style.cssText =
    "position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:9999;max-width:80%;padding:10px 16px;border-radius:999px;background:var(--nt-inverse-surface);color:var(--nt-on-inverse-surface);font:500 14px var(--nt-font);box-shadow:var(--nt-card-edge);pointer-events:none;text-align:center;";
  document.addEventListener("DOMContentLoaded", () => {
    document.body.append(toastEl);
    if (!chrome) return;
    const app = document.querySelector("#app");
    if (!app) return;
    const head = document.createElement("div");
    head.className = "mock-page-head";
    const heading = document.createElement("h1");
    heading.textContent = language === "zh" ? "便签" : "Notes";
    head.append(heading);
    app.before(head);
    const tabs = document.createElement("nav");
    tabs.className = "mock-tabbar";
    const items =
      language === "zh"
        ? [
            ["circle-check", "接下来"],
            ["calendar", "日历"],
            ["folder", "文件夹"],
            ["file-text", "便签", true],
            ["settings", "设置"],
          ]
        : [
            ["circle-check", "Next"],
            ["calendar", "Calendar"],
            ["folder", "Folders"],
            ["file-text", "Notes", true],
            ["settings", "Settings"],
          ];
    for (const [icon, label, on] of items) {
      const tab = document.createElement("div");
      tab.className = on ? "mock-tab on" : "mock-tab";
      const glyph = document.createElement("nt-icon");
      glyph.setAttribute("name", icon);
      glyph.setAttribute("size", "22");
      const text = document.createElement("span");
      text.textContent = label;
      tab.append(glyph, text);
      tabs.append(tab);
    }
    app.after(tabs);
  });
  let toastTimer;
  const showToast = (text) => {
    toasts.push(text);
    toastEl.textContent = text;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toastEl.hidden = true), 2200);
  };

  const mock = {
    toasts,
    storage: raw,
    deviceStorage: deviceRaw,
    saved: null,
    shared: null,
    copied: null,
    nextImportFiles: [],
    nextChoose: null,
    confirmResult: undefined,
    keyboardCalls: 0,
    goCalls: 0,
    seedDemo,
    emit,
    back() {
      const layer = backStack.pop();
      if (layer) layer.back();
      return Boolean(layer);
    },
    layers: backStack,
    setContext(patch) {
      Object.assign(context, patch);
      if (patch.language) {
        document.documentElement.lang = patch.language;
      }
      if (patch.theme) {
        context.theme = { ...context.theme, ...patch.theme };
        document.documentElement.dataset.dark = context.theme.dark ? "1" : "0";
      }
      emit("context", context);
    },
  };
  window.__mock = mock;

  const escapeHtml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inline = (text) =>
    escapeHtml(text)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>")
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');

  const markdown = (text) => {
    const lines = text.split("\n");
    const out = [];
    let list = null;
    let paragraph = [];
    let inCode = false;
    let code = [];
    const flushParagraph = () => {
      if (paragraph.length) {
        out.push(`<p>${paragraph.map(inline).join("<br>")}</p>`);
        paragraph = [];
      }
    };
    const closeList = () => {
      if (list) {
        out.push(`</${list}>`);
        list = null;
      }
    };
    lines.forEach((line, index) => {
      if (line.startsWith("```")) {
        if (inCode) {
          out.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
          code = [];
          inCode = false;
        } else {
          flushParagraph();
          closeList();
          inCode = true;
        }
        return;
      }
      if (inCode) {
        code.push(line);
        return;
      }
      const check = line.match(/^\s*[-*+]\s\[([ xX])\]\s+(.*)$/);
      const bullet = line.match(/^\s*[-*+]\s+(.*)$/);
      const numbered = line.match(/^\s*(\d+)\.\s+(.*)$/);
      const heading = line.match(/^(#{1,6})\s+(.*)$/);
      if (check) {
        flushParagraph();
        if (list !== "task") {
          closeList();
          list = "task";
          out.push('<ul class="tasks">');
        }
        out.push(`<li class="ck${check[1].toLowerCase() === "x" ? " on" : ""}" data-line="${index + 1}"><span class="box" data-checked="${check[1].toLowerCase() === "x"}"></span>${inline(check[2])}</li>`);
        return;
      }
      if (bullet) {
        flushParagraph();
        if (list !== "ul") {
          closeList();
          list = "ul";
          out.push("<ul>");
        }
        out.push(`<li>${inline(bullet[1])}</li>`);
        return;
      }
      if (numbered) {
        flushParagraph();
        if (list !== "ol") {
          closeList();
          list = "ol";
          out.push(`<ol start="${numbered[1]}">`);
        }
        out.push(`<li>${inline(numbered[2])}</li>`);
        return;
      }
      if (heading) {
        flushParagraph();
        closeList();
        out.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`);
        return;
      }
      if (line.trim() === "") {
        flushParagraph();
        closeList();
        return;
      }
      closeList();
      paragraph.push(line);
    });
    if (inCode) out.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
    flushParagraph();
    closeList();
    return out.join("");
  };

  window.nt = {
    context,
    on(event, fn) {
      const list = listeners.get(event) ?? [];
      list.push(fn);
      listeners.set(event, list);
      return () => {
        const rest = (listeners.get(event) ?? []).filter((item) => item !== fn);
        listeners.set(event, rest);
      };
    },
    id() {
      return crypto.randomUUID();
    },
    cards: {
      async set(nameOrCards, maybe) {
        const cards = typeof nameOrCards === "string" ? { [nameOrCards]: maybe } : nameOrCards;
        for (const [name, card] of Object.entries(cards)) {
          if (card == null) raw.remove("card:" + name);
          else raw.set("card:" + name, JSON.parse(JSON.stringify(card)));
        }
      },
      async list() {
        return raw
          .keys()
          .filter((key) => key.startsWith("card:"))
          .map((key) => ({ name: key.slice(5), card: raw.get(key) }));
      },
    },
    storage: {
      async get(key) {
        const value = raw.get(key);
        return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
      },
      async set(key, value) {
        raw.set(key, JSON.parse(JSON.stringify(value)));
      },
      async remove(key) {
        raw.remove(key);
      },
      async keys() {
        return raw.keys();
      },
    },
    ui: {
      async toast(text) {
        showToast(text);
      },
      async confirm(text) {
        if (typeof mock.confirmResult === "boolean") return mock.confirmResult;
        return window.confirm(text);
      },
      onBack(back, options) {
        const layer = { back, title: options?.title ?? null };
        backStack.push(layer);
        return () => {
          const index = backStack.indexOf(layer);
          if (index >= 0) backStack.splice(index, 1);
        };
      },
      async choose() {
        if (typeof mock.nextChoose === "string") {
          const choice = mock.nextChoose;
          mock.nextChoose = null;
          return choice;
        }
        return null;
      },
      async showKeyboard() {
        mock.keyboardCalls += 1;
        // NextTodo focuses the plugin's frame a moment after the call, which can drop the focused
        // field inside it. Simulate the delay so the plugin cannot restore once and stop too early.
        await new Promise((resolve) => setTimeout(resolve, 30));
        const active = document.activeElement;
        if (active instanceof HTMLElement) active.blur();
        // The host resolves once the keyboard is up, well after focusing the frame; the field must be
        // focused again before that, or the phone shows a keyboard with no cursor.
        await new Promise((resolve) => setTimeout(resolve, 300));
      },
      async go(page, options = {}) {
        if (page !== "page" || options?.id !== "notes") return;
        mock.goCalls += 1;
        const next = new URLSearchParams(location.search);
        if (options.item) next.set("item", options.item);
        else next.delete("item");
        const query = next.toString();
        history.replaceState(null, "", `${location.pathname}${query ? `?${query}` : ""}`);
        mock.setContext({ item: options.item || undefined });
      },
    },
    files: {
      async open() {
        const files = mock.nextImportFiles;
        mock.nextImportFiles = [];
        return files;
      },
      async save(blob, name) {
        mock.saved = { name, blob, text: await blob.text() };
      },
    },
    device: {
      async share(data) {
        mock.shared = data;
      },
      async copy(text) {
        mock.copied = text;
      },
      async vibrate() {},
      storage: {
        async get(key) {
          const value = deviceRaw.get(key);
          return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
        },
        async set(key, value) {
          deviceRaw.set(key, JSON.parse(JSON.stringify(value)));
        },
        async remove(key) {
          deviceRaw.remove(key);
        },
        async keys() {
          return deviceRaw.keys();
        },
      },
    },
    format: {
      async markdown(text) {
        return markdown(text);
      },
    },
  };

  // For the editor screenshot: open the note with "周会" in it once the page has rendered.
  if (params.get("open") === "editor" || params.get("open") === "note") {
    const tryOpen = (attempt = 0) => {
      const card = [...document.querySelectorAll(".note-card")].find((el) => el.textContent.includes("周会问题"));
      if (!card) {
        if (attempt < 40) setTimeout(() => tryOpen(attempt + 1), 100);
        return;
      }
      card.click();
      if (params.get("open") !== "editor") return;
      setTimeout(() => {
        const mode = document.querySelector("#mode-btn");
        if (mode && !mode.hidden) mode.click();
      }, 250);
    };
    setTimeout(() => tryOpen(), 300);
  }
  if (params.get("open") === "tags") {
    const tryOpen = (attempt = 0) => {
      const button = document.querySelector("#tags-btn");
      if (button) button.click();
      else if (attempt < 40) setTimeout(() => tryOpen(attempt + 1), 100);
    };
    setTimeout(() => tryOpen(), 300);
  }
})();
