import { useSyncExternalStore } from "react";

type Theme = "light" | "dark";
const STORAGE_KEY = "hnedu-theme";
const system = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set<() => void>();
function readPreference(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch { return null; }
}
let preference = readPreference();
let currentTheme: Theme = preference ?? (system.matches ? "dark" : "light");
function publish() {
  const next = preference ?? (system.matches ? "dark" : "light");
  document.documentElement.dataset.theme = next;
  if (currentTheme === next) return;
  currentTheme = next;
  listeners.forEach(listener => listener());
}
document.documentElement.dataset.theme = currentTheme;
system.addEventListener("change", () => { if (preference === null) publish(); });
window.addEventListener("storage", event => {
  if (event.key === STORAGE_KEY || event.key === null) { preference = readPreference(); publish(); }
});
function subscribe(listener: () => void) { listeners.add(listener); return () => listeners.delete(listener); }
function getSnapshot() { return currentTheme; }

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getSnapshot);
  function setPreference(next: Theme | null) {
    preference = next;
    try {
      if (next) localStorage.setItem(STORAGE_KEY, next);
      else localStorage.removeItem(STORAGE_KEY);
    } catch { /* The preference still works for the current tab. */ }
    publish();
  }
  return {
    theme, toggleTheme: () => setPreference(currentTheme === "dark" ? "light" : "dark"),
    followSystemTheme: () => setPreference(null)
  };
}
