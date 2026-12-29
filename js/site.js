const qs = new URLSearchParams(location.search);
const siteKey = qs.get('site') || '';
const w = (v) => Math.min(10, Math.max(1, Math.round(Number(v) || 5)));

function isDelivered(endDate) {
  const raw = String(endDate || '').trim();
  if (!raw) return false;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return false;
  const t = new Date(); t.setHours(0,0,0,0); d.setHours(0,0,0,0);
  return d <= t;
}

(async function init() {
  const [partners, sites, references] = await Promise.all([
    fetch('data/partners.json').then((r) => r.ok ? r.json() : []),
    fetch('data/sites.json').then((r) => r.ok ? r.json() : []),
    fetch('data/references.json').then((r) => r.ok ? r.json() : {}),
    RefCard.loadPages()
  ]);

  const site = (Array.isArray(sites) ? sites : []).find((s) => String(s.slug || '') === siteKey || String(s.id) === siteKey);
  const grid = document.getElementById('siteProjectsGrid');
  if (!site) {
    // Sans ce garde-fou, l'id vide correspondait à tous les projets sans site
    document.getElementById('siteTitle').textContent = 'Site introuvable';
    document.title = 'Site introuvable — CEA Ingénierie';
    grid.innerHTML = '<p class="references-empty">Ce site n\'existe pas ou n\'est plus affiché.</p>';
    return;
  }
  document.getElementById('siteTitle').textContent = site.name;
  setPageMeta(site.name, `Projets réalisés par CEA Ingénierie, bureau d'étude électrique, sur le site ${site.name}.`);

  const partnerById = new Map((Array.isArray(partners) ? partners : []).map((p) => [String(p.id), p]));
  const partner = partnerById.get(String(site.partnerId || ''));
  if (partner) {
    document.getElementById('backToPartner').href = `partner.html?partner=${encodeURIComponent(String(partner.slug || partner.id))}`;
  }

  const flatRefs = Object.keys(references || {}).flatMap((cat) =>
    (Array.isArray(references[cat]) ? references[cat] : []).map((r) => {
      const rawCategory = String(r.category || cat || '').trim();
      return { ...r, category: categoryAliases[rawCategory] || rawCategory };
    })
  );
  const linked = flatRefs.filter((r) => String(r.siteId || '') === String(site.id));

  if (!linked.length) {
    grid.innerHTML = '<p class="references-empty">Aucun projet lié à ce site.</p>';
    return;
  }

  linked.sort((a, b) => w(b.weight) - w(a.weight) || new Date(b.date || 0) - new Date(a.date || 0));
  const delivered = linked.filter((r) => isDelivered(r.endDate));
  const ongoing = linked.filter((r) => !isDelivered(r.endDate));
  const ordered = [...delivered.slice(0, 2), ...ongoing, ...delivered.slice(2)];

  // Mêmes cartes que les pages partenaire / références (libellé de catégorie, partenaire du projet, lien vers la fiche)
  grid.innerHTML = ordered.map((r) => RefCard.buildHTML(r, partnerById.get(String(r.partnerId || '')), site)).join('');
  grid.querySelectorAll('.ref-content[data-project-url]').forEach((panel) => {
    panel.addEventListener('click', (e) => {
      if (e.target.closest('a, button')) return;
      const url = panel.getAttribute('data-project-url');
      if (url) window.location.href = url;
    });
  });
})();
