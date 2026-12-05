// Applies the saved (or system) colour theme BEFORE the first paint, so dark-mode visitors never
// see a white flash. Loaded as a blocking file from <head>: the CSP forbids inline scripts.
// The toggle in the header (src/scripts/theme-toggle.ts) saves the choice under "theme".
(function () {
  var dark;
  try {
    var saved = localStorage.getItem('theme');
    dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    dark = false; // storage blocked: light theme
  }
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();
