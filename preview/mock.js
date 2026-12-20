/* Preview-only mock of NextTodo's `nt` global, backed by localStorage (not packaged). */
(() => {
  const params = new URLSearchParams(location.search);
  const PREFIX = "sticky-preview:";
  const listeners = new Map();
  const backStack = [];
  const toasts = [];

  const emit = (event, value) => {
    for (const fn of listeners.get(event) ?? []) {
      try {
        fn(value);
      } catch (error) {
        console.error(error);
      }
    }
  };

  const raw = {
    get(key) {
      const value = localStorage.getItem(PREFIX + key);
      return value == null ? undefined : JSON.parse(value);
    },
    set(key, value) {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
      setTimeout(() => emit("data", undefined), 0);
    },
    remove(key) {
      localStorage.removeItem(PREFIX + key);
      setTimeout(() => emit("data", undefined), 0);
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

  const now = Date.now();
  const demo = {
    tags: [
      { id: "t1", name: "灵感", color: "purple", created: now - 9e6 },
      { id: "t2", name: "生活", color: "green", created: now - 8e6 },
      { id: "t3", name: "购物", color: "orange", created: now - 7e6 },
      { id: "t4", name: "工作", color: "blue", created: now - 6e6 },
    ],
    notes: [
      { id: "n1", text: "每天留十分钟，什么都不做，只是坐着。", tag: "t1", created: now - 864e5 * 3, updated: now - 3e5, pinned: true, archived: null, deleted: null },
      { id: "n9", text: "给阳台的薄荷浇水。", tag: "t2", created: now - 864e5 * 2, updated: now - 36e5, pinned: true, archived: null, deleted: null },
      { id: "n2", text: "周会提到的三个问题：\n1. 首页加载慢\n2. 搜索结果排序\n3. 新手引导太长", tag: "t4", created: now - 864e5 * 2, updated: now - 12e5, pinned: false, archived: null, deleted: null },
      { id: "n3", text: "牛奶、鸡蛋、全麦面包、咖啡豆\n洗衣液也快用完了", tag: "t3", created: now - 864e5, updated: now - 72e5, pinned: false, archived: null, deleted: null },
      { id: "n12", text: "如果不知道写什么，就先写今天看到的一件小事。", tag: "t1", created: now - 864e5, updated: now - 9e6, pinned: false, archived: null, deleted: null },
      { id: "n4", text: "周末去趟花鸟市场，看看有没有合适的绿萝。\n顺便买点猫粮。", tag: "t2", created: now - 864e5 * 3, updated: now - 864e5 - 36e5, pinned: false, archived: null, deleted: null },
      { id: "n10", text: "试着把手机放在另一个房间，专心读半小时书。", tag: "t4", created: now - 864e5 * 4, updated: now - 864e5 * 2, pinned: false, archived: null, deleted: null },
      { id: "n5", text: "突然想到：把每天遇到的一个新词记下来，周末翻一翻，说不定能攒成一本自己的小词典。", tag: "t1", created: now - 864e5 * 5, updated: now - 864e5 * 2 - 36e5, pinned: false, archived: null, deleted: null },
      { id: "n11", text: "想学的三道菜：番茄牛腩、蒜蓉西兰花、葱油拌面。", tag: null, created: now - 864e5 * 6, updated: now - 864e5 * 3, pinned: false, archived: null, deleted: null },
      { id: "n6", text: "下次旅行想去看一次海边的日出。", tag: null, created: now - 864e5 * 7, updated: now - 864e5 * 4, pinned: false, archived: null, deleted: null },
      { id: "n7", text: "上个月复盘：把零散的想法放进便签，比硬塞进待办轻松多了。", tag: "t4", created: now - 864e5 * 8, updated: now - 864e5, pinned: false, archived: now - 864e5, deleted: null },
      { id: "n8", text: "过期的购物清单", tag: "t3", created: now - 864e5 * 9, updated: now - 864e5, pinned: false, archived: null, deleted: now - 864e5 },
    ],
  };

  const seedDemo = () => {
    raw.clear();
    for (const tag of demo.tags) raw.set("tag:" + tag.id, { v: 1, ...tag });
    for (const note of demo.notes) raw.set("note:" + note.id, { v: 1, ...note });
  };

  if (params.get("fresh") === "1") raw.clear();
  if (params.get("seed") === "1" || (params.get("demo") === "1" && raw.keys().length === 0)) seedDemo();

  const place = params.get("place") === "panel" ? "panel" : "page";
  const language = params.get("lang") === "en" ? "en" : "zh";
  const dark = params.get("dark") === "1";
  document.documentElement.dataset.dark = dark ? "1" : "0";
  document.documentElement.dataset.place = place;

  const context = {
    plugin: "sugarmaster666/nexttodo-sticky-notes",
    place,
    id: place === "panel" ? "quick" : "notes",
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
  document.addEventListener("DOMContentLoaded", () => document.body.append(toastEl));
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
    saved: null,
    copied: null,
    nextImportFiles: [],
    confirmResult: undefined,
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
        const layer = { back, title: options?.title ?? "" };
        backStack.push(layer);
        return () => {
          const index = backStack.indexOf(layer);
          if (index >= 0) backStack.splice(index, 1);
        };
      },
      async choose() {
        return null;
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
      async copy(text) {
        mock.copied = text;
      },
      storage: {
        async get() {
          return undefined;
        },
        async set() {},
        async remove() {},
        async keys() {
          return [];
        },
      },
    },
  };

  // For the editor screenshot: open the note with "周会" in it once the page has rendered.
  if (params.get("open") === "editor") {
    const tryOpen = (attempt = 0) => {
      const card = [...document.querySelectorAll(".note-card")].find((el) => el.textContent.includes("周会"));
      if (card) card.click();
      else if (attempt < 40) setTimeout(() => tryOpen(attempt + 1), 100);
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
