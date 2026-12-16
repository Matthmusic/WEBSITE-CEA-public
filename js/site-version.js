// Affiche la version publiée (data/version.json, incrémentée à chaque « Publier sur OVH »)
fetch('data/version.json').then((r) => r.json()).then((d) => {
  const el = document.getElementById('site-version');
  if (!el || !d.version) return;
  el.textContent = `Version du site : ${d.version}`;
  el.hidden = false;
}).catch(() => {});
