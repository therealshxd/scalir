// Staging (staging.scalir.org) serves the same build as production. Keep it out of search
// indexes so it can't create duplicate-content competition with scalir.org.
if (location.hostname === 'staging.scalir.org') {
  var m = document.createElement('meta');
  m.name = 'robots';
  m.content = 'noindex, nofollow';
  document.head.appendChild(m);
}
