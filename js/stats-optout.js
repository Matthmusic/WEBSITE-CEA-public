// Bouton d'opposition à la mesure d'audience (Umami ignore les visites si localStorage « umami.disabled » est posé)
(() => {
  const btn = document.getElementById('stats-optout');
  if (!btn) return;
  const KEY = 'umami.disabled';
  const read = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
  const render = () => {
    btn.textContent = read() ? 'Réactiver la mesure de mes visites' : 'Ne plus mesurer mes visites';
  };
  btn.addEventListener('click', () => {
    try {
      if (read()) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, '1');
    } catch {}
    render();
  });
  render();
})();
