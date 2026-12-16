// Canonical : seulement ?<param>=… (sans utm ni autre paramètre).
// Usage : <script src="js/canonical.js" data-page="project.html" data-param="project"></script>
(() => {
  const { page, param } = document.currentScript.dataset;
  const link = document.createElement('link');
  link.rel = 'canonical';
  link.href = `https://www.cea-ingenierie.fr/${page}?${param}=` + encodeURIComponent(new URLSearchParams(location.search).get(param) || '');
  document.head.appendChild(link);
})();
