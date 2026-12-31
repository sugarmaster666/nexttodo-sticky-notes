/** NextTodo's folder colours, and the custom `#rrggbb` colours a tag may use instead. */
export const COLORS = [
  "red",
  "orange",
  "amber",
  "yellow",
  "lime",
  "green",
  "teal",
  "cyan",
  "blue",
  "indigo",
  "purple",
  "pink",
  "brown",
  "gray",
] as const;

export type NoteColor = (typeof COLORS)[number];
export type TagColor = NoteColor | `#${string}`;

export type Rgb = [number, number, number];
export type Hsv = [number, number, number];

/** Close values of NextTodo's palette, for starting a custom colour and for the widget's text dot. */
export const PRESET_HEX: Record<NoteColor, `#${string}`> = {
  red: "#e53935",
  orange: "#fb8c00",
  amber: "#ffb300",
  yellow: "#fdd835",
  lime: "#7cb342",
  green: "#43a047",
  teal: "#00897b",
  cyan: "#00acc1",
  blue: "#1e88e5",
  indigo: "#3949ab",
  purple: "#8e24aa",
  pink: "#d81b60",
  brown: "#6d4c41",
  gray: "#757575",
};

export function isNoteColor(value: unknown): value is NoteColor {
  return typeof value === "string" && (COLORS as readonly string[]).includes(value);
}

/** `#rrggbb` of what was typed, with or without `#`, in either case. Null if it is none. */
export function parseHex(value: string): `#${string}` | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(value.trim());
  return match ? (`#${match[1].toLowerCase()}` as `#${string}`) : null;
}

export function isTagColor(value: unknown): value is TagColor {
  return isNoteColor(value) || (typeof value === "string" && parseHex(value) !== null);
}

export function normalizeTagColor(value: unknown): TagColor | null {
  if (isNoteColor(value)) return value;
  if (typeof value === "string") return parseHex(value);
  return null;
}

/** Gives `element` the tag colour through the CSS variable its styles already use. */
export function paintColor(element: HTMLElement, color: TagColor | null | undefined): void {
  if (!color) {
    delete element.dataset.color;
    element.style.removeProperty("--note-color");
    return;
  }
  if (isNoteColor(color)) {
    element.dataset.color = color;
    element.style.removeProperty("--note-color");
  } else {
    delete element.dataset.color;
    element.style.setProperty("--note-color", color);
  }
}

export function rgbOf(hex: string): Rgb {
  const part = (index: number) => parseInt(hex.slice(index, index + 2), 16);
  return [part(1), part(3), part(5)];
}

export function hexOf([r, g, b]: Rgb): `#${string}` {
  return `#${[r, g, b].map((value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0")).join("")}`;
}

export function rgbOfHsv([h, s, v]: Hsv): Rgb {
  const part = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round(255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return [part(5), part(3), part(1)];
}

export function hsvOfRgb([r, g, b]: Rgb): Hsv {
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  const hue = delta === 0 ? 0 : max === r ? ((g - b) / delta + 6) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return [hue * 60, max === 0 ? 0 : delta / max, max / 255];
}

export function hexForColor(color: TagColor | null): `#${string}` | null {
  if (!color) return null;
  return isNoteColor(color) ? PRESET_HEX[color] : parseHex(color);
}

/** The palette entry closest to a custom colour, for widgets that can only draw a palette dot as text. */
export function nearestPreset(color: TagColor): NoteColor {
  if (isNoteColor(color)) return color;
  const [r, g, b] = rgbOf(color);
  let best: NoteColor = "gray";
  let distance = Infinity;
  for (const name of COLORS) {
    const [pr, pg, pb] = rgbOf(PRESET_HEX[name]);
    const next = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2;
    if (next < distance) {
      distance = next;
      best = name;
    }
  }
  return best;
}

/** Palette colours first in NextTodo's order, then custom colours by hue, then no colour. */
export function colorOrder(color: TagColor | null): number {
  if (!color) return COLORS.length + 2;
  if (isNoteColor(color)) return COLORS.indexOf(color);
  return COLORS.length + hsvOfRgb(rgbOf(color))[0] / 360;
}
