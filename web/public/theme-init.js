try {
  var t = localStorage.getItem('airbag-theme');
  document.documentElement.setAttribute('data-theme', t === 'dark' || t === 'light' ? t : 'light');
} catch (e) {
  document.documentElement.setAttribute('data-theme', 'light');
}
