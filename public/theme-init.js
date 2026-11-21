// Run before styles or React so stored preferences also apply on a cold load.
(() => {
  let theme;
  try { theme = localStorage.getItem("hnedu-theme"); } catch { /* Storage may be blocked. */ }
  if (theme !== "light" && theme !== "dark") {
    theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  document.documentElement.dataset.theme = theme;
})();
