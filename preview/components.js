/* Preview-only mock of the NextTodo components this plugin uses (not packaged). */
(() => {
  const ICONS = {
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    "chevron-left": '<path d="m15 18-6-6 6-6"/>',
    "chevron-right": '<path d="m9 18 6-6-6-6"/>',
    "rotate-ccw": '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    "trash-2": '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
    flag: '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/>',
    tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
    search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    ellipsis: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    "circle-check": '<circle cx="12" cy="12" r="10"/><path d="m16 9-5.5 5.5L8 12"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    "share-2": '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
    "external-link": '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    download: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
    upload: '<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
    "file-text": '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    list: '<path d="M3 5h.01"/><path d="M3 12h.01"/><path d="M3 19h.01"/><path d="M8 5h13"/><path d="M8 12h13"/><path d="M8 19h13"/>',
    "refresh-cw": '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    "chevrons-up-down": '<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>',
    calendar: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/>',
    folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
    settings: '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
  };

  const svg = (name, size, stroke = 1.8) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] ?? ""}</svg>`;

  const define = (name, watched, draw, css) => {
    const roots = new WeakMap();
    customElements.define(
      name,
      class extends HTMLElement {
        static observedAttributes = watched;
        connectedCallback() {
          if (roots.has(this)) return;
          const root = this.attachShadow({ mode: "open" });
          roots.set(this, root);
          root.innerHTML = `<style>:host([hidden]){display:none!important} *{box-sizing:border-box} ${css}</style><div class="in"></div>`;
          this.redraw();
        }
        attributeChangedCallback() {
          this.redraw();
        }
        redraw() {
          const inner = roots.get(this)?.querySelector(".in");
          if (inner) inner.innerHTML = draw(this);
        }
      },
    );
  };

  define(
    "nt-icon",
    ["name", "size"],
    (h) => svg(h.getAttribute("name") ?? "", Number(h.getAttribute("size")) || 20),
    ":host { display: inline-flex; vertical-align: middle; } .in { display: contents; }",
  );

  define(
    "nt-button",
    ["variant", "disabled"],
    (h) => {
      const variant = h.getAttribute("variant");
      const look = variant === "tonal" ? "tonal" : variant === "text" || variant === "danger" ? "" : "filled";
      return `<button class="press ${look}" ${h.hasAttribute("disabled") ? "disabled" : ""}><slot></slot></button>`;
    },
    `:host { display: inline-flex; } .in { display: contents; }
     button { position: relative; flex: auto; min-height: 40px; padding: 0 20px; border: 0; border-radius: var(--nt-radius-button); font: inherit; font-size: 14px; font-weight: 600; white-space: nowrap; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 8px; color: var(--nt-on-primary); background: var(--nt-primary); }
     button.tonal { color: var(--nt-on-primary-container); background: var(--nt-primary-container); }
     :host([variant="text"]) button { color: var(--nt-primary); background: none; padding: 0 14px; }
     :host([variant="danger"]) button { color: var(--nt-error); background: none; padding: 0 14px; }
     button:disabled { opacity: .45; cursor: default; }`,
  );

  define(
    "nt-card",
    ["label"],
    (h) => {
      const label = (h.getAttribute("label") ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
      return `<div class="label"${label ? "" : " hidden"}>${label}</div><div class="card"><slot></slot></div>`;
    },
    `:host { display: block; margin-inline: var(--nt-card-margin); }
     .label { margin: 0 4px 6px; color: var(--nt-text-variant); font-size: 13px; }
     .label[hidden] { display: none; }
     .card { overflow: hidden; border-radius: var(--nt-radius); background: var(--nt-group); box-shadow: var(--nt-card-edge); }`,
  );

  class NtSegmented extends HTMLElement {
    static observedAttributes = ["value"];
    root;

    get value() {
      return this.getAttribute("value") ?? "";
    }

    set value(value) {
      this.setAttribute("value", value);
    }

    connectedCallback() {
      if (this.root) return;
      this.root = this.attachShadow({ mode: "open" });
      this.root.innerHTML = `<style>
        :host { display: inline-flex; }
        .seg { position: relative; flex: 1; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }
        .seg::before { content: ""; position: absolute; top: 4px; bottom: 4px; left: 0; width: calc(100% / var(--n)); border-radius: var(--nt-radius-button); background: var(--nt-primary-container); transform: translateX(calc(var(--i) * 100%)); transition: transform .18s ease; }
        .seg:not(:has(.on))::before { opacity: 0; }
        button { position: relative; min-width: 0; min-height: 40px; padding: 0 10px; border: 0; background: none; color: var(--nt-text-variant); font: inherit; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer; }
        button.on { color: var(--nt-on-primary-container); font-weight: 600; }
        button:focus-visible { outline: 2px solid var(--nt-primary); outline-offset: -2px; }
      </style><div class="seg"></div>`;
      this.root.addEventListener("click", (event) => {
        const button = event.target instanceof Element ? event.target.closest("button") : null;
        if (!button || button.dataset.value === this.value) return;
        this.value = button.dataset.value;
        this.dispatchEvent(new Event("change", { bubbles: true }));
      });
      new MutationObserver(() => this.draw()).observe(this, { childList: true, subtree: true, characterData: true });
      this.draw();
    }

    attributeChangedCallback() {
      this.mark();
    }

    draw() {
      if (!this.root) return;
      const seg = this.root.querySelector(".seg");
      const options = [...this.querySelectorAll("option")];
      seg.innerHTML = options.map((option) => `<button type="button" data-value="${option.value.replace(/"/g, "&quot;")}">${(option.textContent ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;")}</button>`).join("");
      seg.style.setProperty("--n", String(Math.max(options.length, 1)));
      this.mark();
    }

    mark() {
      if (!this.root) return;
      const buttons = [...this.root.querySelectorAll("button")];
      for (const button of buttons) {
        const on = button.dataset.value === this.value;
        button.classList.toggle("on", on);
        button.setAttribute("aria-pressed", String(on));
      }
      this.root.querySelector(".seg")?.style.setProperty("--i", String(Math.max(0, buttons.findIndex((button) => button.dataset.value === this.value))));
    }
  }
  customElements.define("nt-segmented", NtSegmented);

  define(
    "nt-empty",
    ["icon"],
    (h) => `${h.hasAttribute("icon") ? svg(h.getAttribute("icon"), 40) : ""}<div class="title"><slot></slot></div><div class="sub"><slot name="sub"></slot></div>`,
    `:host { display: block; padding: 48px var(--nt-space); text-align: center; color: var(--nt-text-variant); }
     svg { opacity: .6; margin-bottom: 12px; }
     .title { font-size: 17px; color: var(--nt-text); }
     .sub { margin-top: 4px; font-size: 14px; }`,
  );

  class NtMarkdown extends HTMLElement {
    static observedAttributes = ["text"];
    root;
    shown = "";

    connectedCallback() {
      if (this.root) return;
      this.root = this.attachShadow({ mode: "open" });
      this.root.addEventListener("click", (event) => {
        const box = event.target instanceof Element ? event.target.closest(".box") : null;
        const item = box?.closest("li.ck");
        if (!box || !item || !this.hasAttribute("checkable")) return;
        const lines = this.shown.split("\n");
        const n = Number(item.dataset.line) - 1;
        lines[n] = lines[n].replace(/^(\s*[-*+]\s\[)([ xX])(\]\s+)/, (_, open, mark, close) => `${open}${mark === " " ? "x" : " "}${close}`);
        this.shown = lines.join("\n");
        this.setAttribute("text", this.shown);
        box.dataset.checked = String(item.classList.toggle("on"));
        this.dispatchEvent(new CustomEvent("change", { detail: { text: this.shown } }));
      });
      this.draw();
    }

    attributeChangedCallback() {
      this.draw();
    }

    async draw() {
      if (!this.root) return;
      const text = this.getAttribute("text") ?? "";
      const html = await nt.format.markdown(text);
      this.shown = text;
      this.root.innerHTML = `<style>
        :host { display: block; line-height: 1.65; overflow-wrap: anywhere; }
        * { box-sizing: border-box; }
        .md > :first-child { margin-top: 0; } .md > :last-child { margin-bottom: 0; }
        :is(h1, h2, h3, h4, h5, h6) { margin: 12px 0 4px; font-size: inherit; font-weight: 600; }
        p { margin: 6px 0; }
        :is(ul, ol) { margin: 6px 0; padding-left: 20px; }
        a { color: var(--nt-primary); text-decoration: underline; cursor: pointer; }
        pre { overflow-x: auto; margin: 8px 0; padding: 10px 12px; border-radius: 10px; background: var(--nt-surface-container); }
        code { font: 13px ui-monospace, Menlo, monospace; background: var(--nt-surface-container); padding: 1px 5px; border-radius: 5px; }
        pre code { padding: 0; background: none; }
        ul.tasks { list-style: none; padding-left: 0; }
        li.ck { position: relative; padding-left: 28px; list-style: none; }
        li.ck.on { color: var(--nt-outline); text-decoration: line-through; }
        .box { position: absolute; left: 0; top: 4px; width: 18px; height: 18px; border-radius: 5px; border: 1.8px solid var(--nt-outline); display: grid; place-items: center; cursor: pointer; }
        .box[data-checked="true"] { background: var(--nt-primary); border-color: var(--nt-primary); color: var(--nt-on-primary); }
        .box[data-checked="true"]::after { content: "✓"; font-size: 12px; color: var(--nt-on-primary); }
      </style><div class="md">${html}</div>`;
    }
  }
  customElements.define("nt-markdown", NtMarkdown);
})();
