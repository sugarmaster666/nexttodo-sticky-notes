// Preview-only theme presets for the phone mock: `?theme=mint&dark=1` sets the same `--nt-*`
// variables NextTodo gives the plugin, so the page and the widget card can be checked in other themes.
(() => {
  const themes = {
    purple: {
      label: "默认紫",
      light: {
        primary: "#6750a4", onPrimary: "#ffffff", primaryContainer: "#eaddff", onPrimaryContainer: "#21005d",
        surface: "#fdf8fd", surfaceLow: "#f7f2fa", surfaceContainer: "#f3edf7", surfaceHigh: "#ece6f0", group: "#ffffff",
        text: "#1d1b20", textVariant: "#49454f", outline: "#79747e", outlineVariant: "#cac4d0", bg: "#f4eef7",
      },
      dark: {
        primary: "#d0bcff", onPrimary: "#381e72", primaryContainer: "#4f378b", onPrimaryContainer: "#eaddff",
        surface: "#141218", surfaceLow: "#1d1b20", surfaceContainer: "#211f26", surfaceHigh: "#2b2930", group: "#1d1b20",
        text: "#e6e0e9", textVariant: "#cac4d0", outline: "#938f99", outlineVariant: "#49454f", bg: "#0f0d13",
      },
    },
    green: {
      label: "翡翠绿",
      light: {
        primary: "#2f6f4e", onPrimary: "#ffffff", primaryContainer: "#d7eadf", onPrimaryContainer: "#173d2a",
        surface: "#fbfdfb", surfaceLow: "#f3f8f4", surfaceContainer: "#e8f1eb", surfaceHigh: "#dde9e1", group: "#ffffff",
        text: "#18211c", textVariant: "#4b5a51", outline: "#727f76", outlineVariant: "#c2cec6", bg: "#e8eff0",
      },
      dark: {
        primary: "#8fd6b0", onPrimary: "#003825", primaryContainer: "#255a42", onPrimaryContainer: "#b1f2d0",
        surface: "#101713", surfaceLow: "#161f1a", surfaceContainer: "#1c2822", surfaceHigh: "#26342d", group: "#161f1a",
        text: "#e3efe8", textVariant: "#b9c9c0", outline: "#88998f", outlineVariant: "#3e5148", bg: "#0c1310",
      },
    },
    mint: {
      label: "薄荷玻璃（截图主题）",
      light: {
        primary: "#1f5c45", onPrimary: "#ffffff", primaryContainer: "#a5efd0", onPrimaryContainer: "#002113",
        surface: "#f4faf7", surfaceLow: "#eaf4ef", surfaceContainer: "#dfece5", surfaceHigh: "#d2e3da", group: "#ffffff",
        text: "#15211b", textVariant: "#465a50", outline: "#6e8177", outlineVariant: "#bfd3c8", bg: "#dcece4",
      },
      dark: {
        primary: "#8fd6b5", onPrimary: "#003825", primaryContainer: "#1f5c45", onPrimaryContainer: "#a5efd0",
        surface: "#0f1612", surfaceLow: "#16221b", surfaceContainer: "#1d2b23", surfaceHigh: "#27382e", group: "#16221b",
        text: "#e2efe7", textVariant: "#b7cbc0", outline: "#879b90", outlineVariant: "#3d5247", bg: "#0b120e",
      },
    },
    blue: {
      label: "海洋蓝",
      light: {
        primary: "#1a5fb4", onPrimary: "#ffffff", primaryContainer: "#cfe5ff", onPrimaryContainer: "#001d36",
        surface: "#f7faff", surfaceLow: "#eff5ff", surfaceContainer: "#e5eefa", surfaceHigh: "#d8e6f6", group: "#ffffff",
        text: "#101b2b", textVariant: "#435268", outline: "#6f7f96", outlineVariant: "#c4d3e6", bg: "#e6eef8",
      },
      dark: {
        primary: "#9ecaff", onPrimary: "#003258", primaryContainer: "#25486b", onPrimaryContainer: "#d3e4ff",
        surface: "#10151b", surfaceLow: "#161d26", surfaceContainer: "#1d2732", surfaceHigh: "#283545", group: "#161d26",
        text: "#e7eef7", textVariant: "#b7c4d4", outline: "#8797aa", outlineVariant: "#3b4a5e", bg: "#0c1117",
      },
    },
    warm: {
      label: "暖阳橙",
      light: {
        primary: "#8a4b00", onPrimary: "#ffffff", primaryContainer: "#ffddb0", onPrimaryContainer: "#2c1600",
        surface: "#fff8f2", surfaceLow: "#fbf1e7", surfaceContainer: "#f5e7d8", surfaceHigh: "#eddcc9", group: "#ffffff",
        text: "#241a10", textVariant: "#5a4a3a", outline: "#82715f", outlineVariant: "#e0cdb6", bg: "#f5ece0",
      },
      dark: {
        primary: "#ffb86b", onPrimary: "#4a2800", primaryContainer: "#6a3d00", onPrimaryContainer: "#ffddb0",
        surface: "#16110d", surfaceLow: "#1f1812", surfaceContainer: "#292018", surfaceHigh: "#362a20", group: "#1f1812",
        text: "#f3e7db", textVariant: "#d0bfae", outline: "#9a8978", outlineVariant: "#524435", bg: "#110d09",
      },
    },
    rose: {
      label: "粉紫",
      light: {
        primary: "#8e2d63", onPrimary: "#ffffff", primaryContainer: "#ffd8e8", onPrimaryContainer: "#3d0026",
        surface: "#fff8fb", surfaceLow: "#fbf0f5", surfaceContainer: "#f5e6ee", surfaceHigh: "#ecdae4", group: "#ffffff",
        text: "#2a1520", textVariant: "#5d4450", outline: "#846b78", outlineVariant: "#e4c6d4", bg: "#f7eaf1",
      },
      dark: {
        primary: "#ffb0cc", onPrimary: "#571d41", primaryContainer: "#7a2d5e", onPrimaryContainer: "#ffd8e8",
        surface: "#171115", surfaceLow: "#21171d", surfaceContainer: "#2c1e25", surfaceHigh: "#3a2932", group: "#21171d",
        text: "#f8e8ef", textVariant: "#d8bcc8", outline: "#a48b98", outlineVariant: "#59404b", bg: "#120c10",
      },
    },
  };

  const varsOf = (t, dark) => ({
    "--nt-primary": t.primary,
    "--nt-on-primary": t.onPrimary,
    "--nt-primary-container": t.primaryContainer,
    "--nt-on-primary-container": t.onPrimaryContainer,
    "--nt-surface": t.surface,
    "--nt-surface-low": t.surfaceLow,
    "--nt-surface-container": t.surfaceContainer,
    "--nt-surface-high": t.surfaceHigh,
    "--nt-group": t.group,
    "--nt-text": t.text,
    "--nt-text-variant": t.textVariant,
    "--nt-outline": t.outline,
    "--nt-outline-variant": t.outlineVariant,
    "--nt-warn": dark ? "#ffb870" : "#8a5100",
    "--nt-on-warn": dark ? "#4a2800" : "#ffffff",
    "--nt-error": dark ? "#f2b8b5" : "#b3261e",
    "--nt-error-container": dark ? "#8c1d18" : "#f9dedc",
    "--nt-success": dark ? "#8fd18f" : "#2e7d32",
    "--nt-press": dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)",
    "--nt-selection": t.primaryContainer,
    "--nt-on-selection": t.onPrimaryContainer,
    "--nt-inverse-surface": t.text,
    "--nt-on-inverse-surface": t.surface,
    "--nt-inverse-primary": t.primary,
    "--nt-rail": t.outlineVariant,
    "--nt-card-edge": dark ? "0 1px 2px rgba(0,0,0,0.4)" : "0 1px 2px rgba(0,0,0,0.08)",
    "--bg": t.bg,
    "--surface": t.surface,
    "--text": t.text,
    "--muted": t.textVariant,
    "--outline": t.outlineVariant,
    "--shadow": dark ? "0 12px 32px rgba(0,0,0,0.35)" : "0 12px 32px rgba(0,0,0,0.14)",
    "--accent": t.primary,
  });

  window.__previewThemes = themes;
  const params = new URLSearchParams(location.search);
  const requested = params.get("theme");
  if (!requested) return;
  const id = themes[requested] ? requested : "purple";
  const dark = params.get("dark") === "1";
  const root = document.documentElement;
  root.dataset.theme = id;
  root.dataset.dark = dark ? "1" : "0";
  const theme = themes[id];
  for (const [name, value] of Object.entries(varsOf(dark ? theme.dark : theme.light, dark))) {
    root.style.setProperty(name, value);
  }
})();
