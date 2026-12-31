import { hexOf, hsvOfRgb, parseHex, rgbOf, rgbOfHsv, type Hsv } from "./color";

export interface ColorPickerLabels {
  saturation: string;
  hue: string;
  hex: string;
}

export interface ColorPickerHandle {
  element: HTMLElement;
  setValue(value: `#${string}`): void;
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Keeps hue and saturation of a grey or black colour where they were dragged to. */
function kept([h, s]: Hsv, value: `#${string}`): Hsv {
  const [nextHue, nextSaturation, nextValue] = hsvOfRgb(rgbOf(value));
  return [nextSaturation && nextValue ? nextHue : h, nextValue ? nextSaturation : s, nextValue];
}

/** The saturation/value square and hue bar NextTodo's own tag panel uses, for a custom `#rrggbb`. */
export function createColorPicker(
  initial: `#${string}`,
  labels: ColorPickerLabels,
  onChange: (value: `#${string}`) => void,
): ColorPickerHandle {
  let value = initial;
  let hsv = hsvOfRgb(rgbOf(value));
  let typed: string | null = null;

  const element = document.createElement("div");
  element.className = "color-picker";

  const pad = (className: string, label: string, line: boolean) => {
    const node = document.createElement("div");
    node.className = className;
    node.setAttribute("role", "slider");
    node.tabIndex = 0;
    node.setAttribute("aria-label", label);
    const thumb = document.createElement("span");
    thumb.className = "color-thumb";
    node.append(thumb);
    const at = (event: PointerEvent): [number, number] => {
      const rect = node.getBoundingClientRect();
      return [clamp((event.clientX - rect.left) / rect.width), clamp((event.clientY - rect.top) / rect.height)];
    };
    const moveTo = (x: number, y: number) => {
      if (line) {
        hsv = [x * 360, hsv[1], hsv[2]];
      } else {
        hsv = [hsv[0], x, 1 - y];
      }
      typed = null;
      value = hexOf(rgbOfHsv(hsv));
      onChange(value);
      paint();
    };
    node.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      node.setPointerCapture(event.pointerId);
      moveTo(...at(event));
    });
    node.addEventListener("pointermove", (event) => {
      if (!node.hasPointerCapture(event.pointerId)) return;
      moveTo(...at(event));
    });
    const release = (event: PointerEvent) => {
      if (node.hasPointerCapture(event.pointerId)) node.releasePointerCapture(event.pointerId);
    };
    node.addEventListener("pointerup", release);
    node.addEventListener("pointercancel", release);
    node.addEventListener("keydown", (event) => {
      const step = event.shiftKey ? 0.1 : 0.01;
      const moves = new Map<string, [number, number]>([
        ["ArrowLeft", [-step, 0]],
        ["ArrowRight", [step, 0]],
        ["ArrowUp", line ? [step, 0] : [0, -step]],
        ["ArrowDown", line ? [-step, 0] : [0, step]],
      ]);
      const move = moves.get(event.key);
      if (!move) return;
      event.preventDefault();
      const x = line ? hsv[0] / 360 : hsv[1];
      const y = 1 - hsv[2];
      moveTo(clamp(x + move[0]), clamp(y + move[1]));
    });
    return { node, thumb };
  };

  const sv = pad("color-sv", labels.saturation, false);
  const hue = pad("color-hue", labels.hue, true);
  sv.node.style.background =
    "linear-gradient(to top, #000, rgba(0, 0, 0, 0)), linear-gradient(to right, #fff, rgba(255, 255, 255, 0)), hsl(var(--hue, 0) 100% 50%)";
  hue.node.style.background = "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)";
  for (const thumb of [sv.thumb, hue.thumb]) {
    thumb.style.border = "2px solid #fff";
    thumb.style.boxShadow = "0 0 0 1px rgba(0, 0, 0, 0.35)";
  }
  element.append(sv.node, hue.node);

  const fields = document.createElement("div");
  fields.className = "color-fields";
  const label = document.createElement("label");
  const hash = document.createElement("span");
  hash.textContent = "#";
  const input = document.createElement("input");
  input.type = "text";
  input.maxLength = 6;
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("aria-label", labels.hex);
  label.append(hash, input);
  fields.append(label);
  element.append(fields);

  input.addEventListener("input", () => {
    typed = input.value;
    const parsed = parseHex(input.value);
    if (!parsed) return;
    value = parsed;
    hsv = kept(hsv, value);
    onChange(value);
    paint();
  });
  input.addEventListener("blur", () => {
    typed = null;
    paint();
  });

  function paint(): void {
    const [h, s, v] = hsv;
    sv.node.style.setProperty("--hue", String(h));
    sv.node.style.setProperty("--thumb", value);
    sv.thumb.style.left = `${s * 100}%`;
    sv.thumb.style.top = `${(1 - v) * 100}%`;
    sv.node.setAttribute("aria-valuetext", `${Math.round(s * 100)}% / ${Math.round(v * 100)}%`);
    sv.node.setAttribute("aria-valuenow", String(Math.round(s * 100)));
    hue.node.style.setProperty("--thumb", `hsl(${h} 100% 50%)`);
    hue.thumb.style.left = `${(h / 360) * 100}%`;
    hue.node.setAttribute("aria-valuetext", `${Math.round(h)}°`);
    hue.node.setAttribute("aria-valuenow", String(Math.round(h)));
    input.value = typed ?? value.slice(1);
  }

  paint();
  return {
    element,
    setValue(next: `#${string}`) {
      if (next === value) return;
      value = next;
      hsv = kept(hsv, value);
      typed = null;
      paint();
    },
  };
}
