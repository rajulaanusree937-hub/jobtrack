// Runs before React loads (see index.html) so the saved theme is applied before
// the first paint, avoiding a white flash in dark mode. Kept in its own file
// (not inline) so it is allowed by the server's Content-Security-Policy.
(() => {
  let theme = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  try {
    const savedTheme = window.localStorage.getItem('jobtrack-theme');
    if (savedTheme === 'light' || savedTheme === 'dark') theme = savedTheme;
  } catch {
    // Theme state in the app will use the operating system preference.
  }
  if (theme === 'dark') document.documentElement.dataset.theme = 'dark';
})();
