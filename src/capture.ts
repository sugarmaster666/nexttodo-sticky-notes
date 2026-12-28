/** Device-local key: on NextTodo 1.7/1.8 the widget's type button armed a new note; the next time Notes
 * opens it starts that kind. NextTodo 1.9+ opens the page with `nt.context.item` instead. */
const CAPTURE_KEY = "capture:armed";

export type CaptureKind = "entries" | "text";

function deviceStorage() {
  const device = (nt as { device?: typeof nt.device }).device;
  return device?.storage;
}

function kindOf(value: unknown): CaptureKind | null {
  if (value === "entries" || value === "text") return value;
  // Earlier builds stored just a timestamp; keep those as an entry note.
  if (typeof value === "number" || value === true) return "entries";
  return null;
}

/** Marks a new note of `kind` as ready on this device. Returns whether it could be saved. */
export async function armCapture(kind: CaptureKind): Promise<boolean> {
  const storage = deviceStorage();
  if (!storage) return false;
  try {
    await storage.set(CAPTURE_KEY, kind);
    return true;
  } catch {
    return false;
  }
}

/** Clears the armed kind, so the card goes back to the recent list. */
export async function clearCapture(): Promise<void> {
  const storage = deviceStorage();
  if (!storage) return;
  try {
    await storage.remove(CAPTURE_KEY);
  } catch {
    // Nothing else to do: the card still shows the list if it could not be cleared.
  }
}

/** Reads and clears the armed kind. Non-null once, for the page that opens the editor. */
export async function takeCapture(): Promise<CaptureKind | null> {
  const storage = deviceStorage();
  if (!storage) return null;
  try {
    const armed = await storage.get(CAPTURE_KEY);
    const kind = kindOf(armed);
    if (!kind) return null;
    await storage.remove(CAPTURE_KEY);
    return kind;
  } catch {
    return null;
  }
}

/** The kind of new note armed, without clearing it. Used by the background when it redraws the card. */
export async function captureArmed(): Promise<CaptureKind | null> {
  const storage = deviceStorage();
  if (!storage) return null;
  try {
    return kindOf(await storage.get(CAPTURE_KEY));
  } catch {
    return null;
  }
}
