// Apply the saved or system theme before first paint (no flash).
// A separate file rather than an inline script so the strict Content-Security-Policy stays on.
(function () {
  var pref = localStorage.getItem('chit:theme') || 'system';
  var light = pref === 'light' || (pref === 'system' && matchMedia('(prefers-color-scheme: light)').matches);
  document.documentElement.classList.toggle('light', light);
})();
