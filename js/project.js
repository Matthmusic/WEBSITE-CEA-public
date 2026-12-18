const qp = new URLSearchParams(location.search);
// project.html?project=<id>, ou page statique /projets/<slug>.html (<body data-project="<id>">)
const projectKey = qp.get('project') || document.body.dataset.project || '';

function imageList(reference) {
  if (Array.isArray(reference?.images) && reference.images.length) return reference.images.filter(Boolean);
  if (reference?.imageUrl) return [reference.imageUrl];
  return [];
}

function slugify(v) {
  return String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

class SimpleGallery {
  constructor() {
    this.modal = document.getElementById('gallery-modal');
    if (!this.modal) return;
    this.modalImg = document.getElementById('gallery-image');
    this.counter = document.getElementById('gallery-counter');
    this.closeBtn = this.modal.querySelector('.gallery-close');
    this.prevBtn = this.modal.querySelector('.gallery-prev');
    this.nextBtn = this.modal.querySelector('.gallery-next');
    this.items = [];
    this.index = 0;
    this.bind();
  }
  bind() {
    document.addEventListener('click', (e) => {
      const card = e.target.closest('[data-gallery][data-gallery-click="image"]');
      if (!card) return;
      if (!e.target.closest('.proj-hero-bg, .ref-image, .ref-img, .project-gallery-thumb, .project-bento-item')) return;
      try { this.items = JSON.parse(card.getAttribute('data-gallery') || '[]'); } catch { this.items = []; }
      if (!this.items.length) return;
      const idx = Number(card.dataset.galleryIndex ?? 0);
      this.open(Math.min(idx, this.items.length - 1));
    });
    this.closeBtn.addEventListener('click', () => this.close());
    this.modal.addEventListener('click', (e) => { if (e.target === this.modal) this.close(); });
    this.prevBtn.addEventListener('click', () => this.open((this.index - 1 + this.items.length) % this.items.length));
    this.nextBtn.addEventListener('click', () => this.open((this.index + 1) % this.items.length));
    document.addEventListener('keydown', (e) => {
      if (!this.modal.classList.contains('visible')) return;
      if (e.key === 'Escape') this.close();
      if (e.key === 'ArrowLeft') this.open((this.index - 1 + this.items.length) % this.items.length);
      if (e.key === 'ArrowRight') this.open((this.index + 1) % this.items.length);
    });
  }
  open(i) {
    this.index = i;
    this.modalImg.src = this.items[i];
    this.modalImg.alt = `Photo ${i + 1} / ${this.items.length}`;
    this.counter.textContent = `${i + 1} / ${this.items.length}`;
    this.modal.classList.add('visible');
    document.body.style.overflow = 'hidden';
  }
  close() {
    this.modal.classList.remove('visible');
    document.body.style.overflow = 'auto';
  }
}

// Ancienne adresse project.html?project=… : le lien canonique désigne la page statique du projet
// (générée à la publication) ; la page statique porte déjà le sien dans le <head>.
function setCanonical(pages) {
  if (document.querySelector('link[rel="canonical"]')) return;
  const link = document.createElement('link');
  link.rel = 'canonical';
  link.href = 'https://www.cea-ingenierie.fr/' + (pages[projectKey] || `project.html?project=${encodeURIComponent(projectKey)}`);
  document.head.appendChild(link);
}

// Sous la fiche : projets du même site, puis du même secteur, et liens projet précédent / suivant
function renderRelated(match, flat, partners, sites, pages) {
  const box = document.getElementById('projRelated');
  if (!box || typeof RefCard === 'undefined') return;
  const byId = (list, id) => (Array.isArray(list) ? list : []).find((x) => String(x.id) === String(id || ''));
  const weight = (r) => Number(r.weight) || 0;
  const ranked = (list) => list.sort((a, b) => weight(b) - weight(a) || new Date(b.date || 0) - new Date(a.date || 0));
  const others = flat.filter((r) => r !== match);
  const sameSite = match.siteId ? ranked(others.filter((r) => String(r.siteId || '') === String(match.siteId))).slice(0, 3) : [];
  const sameCategory = ranked(others.filter((r) => r.category === match.category && !sameSite.includes(r))).slice(0, 3);
  const urlOf = (r) => pages[r.id] || `project.html?project=${encodeURIComponent(r.id || '')}`;
  const cards = (list) => list.map((r) => RefCard.buildHTML(r, byId(partners, r.partnerId), byId(sites, r.siteId))).join('');

  const site = byId(sites, match.siteId);
  const groups = [
    sameSite.length && `<div class="proj-related-group"><h2>Sur le même site${site?.name ? ` : ${esc(site.name)}` : ''}</h2><div class="references-page-grid">${cards(sameSite)}</div></div>`,
    sameCategory.length && `<div class="proj-related-group"><h2>Dans le même secteur</h2><div class="references-page-grid">${cards(sameCategory)}</div></div>`
  ].filter(Boolean);

  const i = flat.indexOf(match);
  const prev = flat[(i - 1 + flat.length) % flat.length];
  const next = flat[(i + 1) % flat.length];
  const pager = flat.length > 1 ? `
    <nav class="proj-pager" aria-label="Autres projets">
      <a href="${esc(urlOf(prev))}" class="proj-pager-prev"><small>← Projet précédent</small>${esc(prev.title || 'Projet')}</a>
      ${next !== prev ? `<a href="${esc(urlOf(next))}" class="proj-pager-next"><small>Projet suivant →</small>${esc(next.title || 'Projet')}</a>` : ''}
    </nav>` : '';

  if (!groups.length && !pager) return;
  box.innerHTML = groups.join('') + pager;
  box.hidden = false;
  // Cartes cliquables comme sur les pages site et partenaire (sauf liens internes), vers la page statique
  const shown = [...sameSite, ...sameCategory];
  box.querySelectorAll('.ref-card').forEach((card, n) => {
    const url = urlOf(shown[n]);
    card.addEventListener('click', (e) => {
      if (e.target.closest('a, button')) return;
      window.location.href = url;
    });
    const titleLink = card.querySelector('.ref-card-title-link');
    if (titleLink) titleLink.href = url;
  });
}

(async function init() {
  new SimpleGallery();

  const [partners, sites, references, pages] = await Promise.all([
    fetch('data/partners.json').then((r) => r.ok ? r.json() : []),
    fetch('data/sites.json').then((r) => r.ok ? r.json() : []),
    fetch('data/references.json').then((r) => r.ok ? r.json() : {}),
    fetch('data/project-pages.json').then((r) => r.ok ? r.json() : {}).catch(() => ({}))
  ]);
  setCanonical(pages);

  const flat = Object.keys(references || {}).flatMap((category) =>
    (Array.isArray(references[category]) ? references[category] : []).map((ref) => ({ ...ref, category }))
  );

  // Sans id, les cartes construisent « catégorie-titre » avec la catégorie normalisée
  // (transports → aeroportuaire…) : on retombe sur le titre seul si la clé brute ne correspond pas.
  const match = flat.find((r) => String(r.id || '') === projectKey)
    || flat.find((r) => `${r.category}-${slugify(r.title || 'projet')}` === projectKey)
    || flat.find((r) => !r.id && projectKey.endsWith(`-${slugify(r.title || 'projet')}`));

  const projContent = document.getElementById('projContent');

  if (!match) {
    document.title = 'Projet introuvable — CEA Ingénierie';
    projContent.innerHTML = `
      <div class="proj-body">
        <h1 class="proj-not-found-title">Projet introuvable</h1>
        <p class="proj-sub">Aucun projet correspondant à cet identifiant.</p>
      </div>`;
    return;
  }

  const partner = (Array.isArray(partners) ? partners : []).find((p) => String(p.id) === String(match.partnerId || ''));
  const site = (Array.isArray(sites) ? sites : []).find((s) => String(s.id) === String(match.siteId || ''));
  const status = statusOf(match.endDate);
  const images = imageList(match);
  const hero = images[0] || '';
  const galleryJson = JSON.stringify(images).replace(/"/g, '&quot;');

  const partnerLogo = String(partner?.logo || '').trim();
  const partnerCertified = !!partner?.certified;
  const partnerSlug = String(partner?.slug || '').trim();
  const partnerUrl = partnerSlug ? `partner.html?partner=${encodeURIComponent(partnerSlug)}` : '';

  const budget = (match.showBudget && Number.isFinite(Number(match.budgetAmount)) && Number(match.budgetAmount) > 0)
    ? budgetShort(match.budgetAmount)
    : '';

  const badgeHtml = partnerCertified
    ? `<span class="ac-badge-tooltip-wrap proj-logo-badge"><span class="ref-card-certified-badge ac-iridescent-badge" aria-label="Partenaire certifié"><svg class="ac-badge-check" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8"/><path d="M4.6 8.3l2.2 2.2 4.6-4.8"/></svg><span class="ac-iridescent-badge__core">Accord-cadre</span></span></span>`
    : '';

  // Site et client portent parfois le même nom (« Pôle Santé Saint Jean ») : on ne l'affiche qu'une fois
  const subParts = [...new Set([site?.name, partner?.name].filter(Boolean))];
  setPageMeta(match.title || 'Projet', match.description || `Projet ${subParts.join(' — ')} réalisé par CEA Ingénierie, bureau d'étude électrique.`);

  projContent.innerHTML = `
    <div class="proj-hero" data-gallery="${galleryJson}" data-gallery-click="image">
      <div class="proj-hero-bg">
        ${hero
          ? `<img src="${esc(hero)}" alt="${esc(match.title || 'Projet')}" class="proj-hero-img" loading="eager" fetchpriority="high">`
          : `<div class="proj-hero-empty"><i class="fas fa-image"></i></div>`}
      </div>
      <div class="proj-hero-overlay">
        ${partnerLogo ? `
        <div class="proj-logo-card">
          ${partnerUrl ? `<a href="${esc(partnerUrl)}" class="proj-logo-link">` : `<span class="proj-logo-link">`}
            <img src="${esc(partnerLogo)}" alt="${esc(partner?.name || 'Partenaire')}" loading="eager" fetchpriority="high">
          ${partnerUrl ? `</a>` : `</span>`}
          ${badgeHtml}
        </div>
        ` : ''}
        <h1 class="proj-title">${esc(match.title || 'Projet')}</h1>
      </div>
    </div>
    <div class="proj-body">
      ${subParts.length ? `<p class="proj-sub">${subParts.map(esc).join('<span class="proj-sub-dot"> · </span>')}</p>` : ''}
      <div class="proj-meta">
        <div class="proj-meta-dates">
          ${match.date ? `<span class="proj-date"><i class="fas fa-calendar-day"></i> Début&nbsp;: ${esc(formatDate(match.date))}</span>` : ''}
          ${match.endDate ? `<span class="proj-date"><i class="fas fa-calendar-check"></i> Fin&nbsp;: ${esc(formatDate(match.endDate))}</span>` : ''}
        </div>
        <div class="proj-meta-right">
          <span class="project-status-badge project-status-badge--${status.key}">${esc(status.label)}</span>
          ${budget ? `<span class="budget-chip"><i class="fas fa-money-bill-wave"></i> ${esc(budget)}</span>` : ''}
        </div>
      </div>
      ${match.description ? `<p class="proj-desc">${esc(match.description)}</p>` : ''}
    </div>
  `;

  renderRelated(match, flat, partners, sites, pages);

  const galleryEl = document.getElementById('projectGalleryGrid');
  if (!images.length) {
    galleryEl.innerHTML = '<p class="references-empty">Aucune photo disponible.</p>';
    return;
  }

  const orientations = await Promise.all(images.map((src) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const r = img.naturalWidth / img.naturalHeight;
      resolve(r > 1.2 ? 'landscape' : r < 0.85 ? 'portrait' : 'square');
    };
    img.onerror = () => resolve('landscape');
    img.src = src;
  })));

  galleryEl.innerHTML = images.map((img, i) => `
    <div class="project-bento-item" data-orientation="${orientations[i]}" data-gallery="${galleryJson}" data-gallery-click="image" data-gallery-index="${i}">
      <img src="${esc(img)}" alt="${esc(match.title || `Photo ${i + 1}`)}">
    </div>
  `).join('');
})();
