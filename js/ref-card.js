const RefCard = (() => {
    const categoryIcons = {
        aeroportuaire: 'fa-plane-departure',
        portuaire: 'fa-anchor',
        transports: 'fa-bus',
        hospitalier: 'fa-hospital',
        datacenter: 'fa-server',
        public: 'fa-landmark',
        parking: 'fa-parking',
        hotellerie: 'fa-hotel',
        commerces: 'fa-store',
        bureaux: 'fa-briefcase'
    };

    const categoryLabels = {
        aeroportuaire: 'Aéroportuaire',
        portuaire: 'Portuaire',
        transports: 'Transports',
        hospitalier: 'Hospitalier',
        datacenter: 'Data Center',
        public: 'Établissement Public',
        parking: 'Parking',
        hotellerie: 'Hôtellerie',
        commerces: 'Commerces',
        bureaux: 'Bureaux'
    };

    // Échappe aussi " et ' : utilisé dans des attributs (src="…", alt="…")
    function esc(s) {
        return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    }

    function getStatus(endDate) {
        const raw = String(endDate || '').trim();
        if (!raw) return { key: 'ongoing', label: 'En cours' };
        const end = new Date(raw);
        if (Number.isNaN(end.getTime())) return { key: 'ongoing', label: 'En cours' };
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        end.setHours(0, 0, 0, 0);
        return end <= today ? { key: 'delivered', label: 'Livré' } : { key: 'ongoing', label: 'En cours' };
    }

    function formatDate(value) {
        const raw = String(value || '').trim();
        if (!raw) return '';
        const d = new Date(raw);
        if (Number.isNaN(d.getTime())) return raw;
        return d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    }

    function budgetShort(amount) {
        const n = Number(amount);
        if (!Number.isFinite(n) || n <= 0) return '';
        if (n >= 1e6) return `${(n / 1e6).toFixed(n % 1e6 ? 1 : 0)} M€`;
        if (n >= 1e3) return `${(n / 1e3).toFixed(n % 1e3 ? 1 : 0)} k€`;
        return `${new Intl.NumberFormat('fr-FR').format(n)} €`;
    }

    function getImages(ref, base) {
        const raw = Array.isArray(ref.images) && ref.images.length ? ref.images.filter(Boolean) : ref.imageUrl ? [ref.imageUrl] : [];
        if (!base) return raw;
        return raw.map((p) => /^https?:|^data:|^blob:|^\//.test(p) ? p : base + p);
    }

    function slugify(value) {
        return String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'projet';
    }

    // Adresse des pages projet statiques (data/project-pages.json : id → projets/<slug>.html).
    // À charger avant buildHTML ; sans elle, repli sur project.html?project=<id>.
    let pages = {};
    const setPages = (map) => { pages = map && typeof map === 'object' ? map : {}; };
    // Aperçus flous (data/image-previews.json : chemin → petite image), affichés pendant le chargement des photos
    let previews = {};
    const setPreviews = (map) => { previews = map && typeof map === 'object' ? map : {}; };
    const getJson = (url) => fetch(url).then((r) => r.ok ? r.json() : {}).catch(() => ({}));
    const loadPages = () => Promise.all([getJson('data/project-pages.json'), getJson('data/image-previews.json')])
        .then(([map, blur]) => { setPages(map); setPreviews(blur); return pages; });
    const projectUrlOf = (id) => pages[id] || `project.html?project=${encodeURIComponent(String(id))}`;

    // opts.basePath   — '' (public) | '../' (admin)
    // opts.projectBase — 'project.html' (default) | null (no link)
    // opts.priority   — vrai pour la première carte de la page : photo chargée tout de suite
    // opts.extraClass — additional class on the article (e.g. 'swiper-slide')
    function buildHTML(reference, partner, site, opts = {}) {
        const base = opts.basePath || '';
        const projectBase = opts.projectBase !== undefined ? opts.projectBase : 'project.html';
        const extraClass = opts.extraClass ? ' ' + opts.extraClass : '';

        const images = getImages(reference, base);
        const primaryImage = images[0] || '';
        const status = getStatus(reference.endDate);
        const startDate = formatDate(reference.date);
        const endDate = formatDate(reference.endDate);
        const budget = reference.showBudget ? budgetShort(reference.budgetAmount) : '';
        const category = reference.category || '';

        const rawLogo = String(partner?.logo || '').trim();
        const resolvedLogo = rawLogo && !/^https?:|^data:|^blob:|^\//.test(rawLogo) ? base + rawLogo : rawLogo;
        const partnerCertified = !!partner?.certified;
        const galleryData = images.length ? ` data-gallery="${JSON.stringify(images).replace(/"/g, '&quot;')}"` : '';
        const projectKey = encodeURIComponent(String(reference.id || `${category}-${slugify(reference.title || 'projet')}`));
        const projectUrl = !projectBase ? '' : pages[reference.id] ? base + pages[reference.id] : `${projectBase}?project=${projectKey}`;
        const rawPartnerSlug = String(partner?.slug || '').trim();
        const partnerUrl = rawPartnerSlug ? `${base}partner.html?partner=${encodeURIComponent(rawPartnerSlug)}` : '';

        return `<article class="ref-card reference-detail-card${extraClass}"${galleryData}>
  <div class="ref-image">
    <div class="project-status-badge project-status-badge--${esc(status.key)}">${esc(status.label)}</div>
    <span class="reference-category-chip reference-category-chip--bridge">${esc(categoryLabels[category] || category)}</span>
    ${previews[primaryImage] ? `<img src="${esc(previews[primaryImage])}" alt="" aria-hidden="true" class="ref-blur">` : ''}
    ${primaryImage ? `<img src="${esc(primaryImage)}" alt="${esc(altOf(reference, site))}" class="ref-img" ${opts.priority ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'}>` : ''}
    <div class="image-placeholder"><i class="fas ${categoryIcons[category] || 'fa-folder-open'}"></i></div>
    ${images.length > 1 ? `<div class="photo-count-badge"><i class="fas fa-images"></i> ${images.length}</div>` : ''}
  </div>
  <div class="ref-content"${projectUrl ? ` data-project-url="${esc(projectUrl)}"` : ''}>
    <div class="ref-card-meta">
      <div class="ref-card-partner">
        ${partnerUrl ? `<a class="ref-card-partner-link" href="${esc(partnerUrl)}">` : '<div class="ref-card-partner-link ref-card-partner-link--static">'}
          <div class="ref-card-partner-logo">
            ${resolvedLogo ? `<img src="${esc(resolvedLogo)}" alt="${esc(partner?.name || 'Partenaire')}" loading="lazy">` : '<i class="fas fa-building"></i>'}
            ${partnerCertified ? '<span class="ac-badge-tooltip-wrap"><span class="ref-card-certified-badge ac-iridescent-badge" aria-label="Partenaire certifié"><svg class="ac-badge-check" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8"/><path d="M4.6 8.3l2.2 2.2 4.6-4.8"/></svg><span class="ac-iridescent-badge__core">Accord-cadre</span></span></span>' : ''}
          </div>
          <div class="reference-partner">${esc(partner?.name || 'Partenaire non renseigné')}</div>
        ${partnerUrl ? '</a>' : '</div>'}
      </div>
    </div>
    <h4>${projectUrl ? `<a class="ref-card-title-link" href="${esc(projectUrl)}">${esc(reference.title || 'Projet')}</a>` : esc(reference.title || 'Projet')}</h4>
    <p>${esc(reference.description || '')}</p>
    <div class="ref-card-bottom">
      <div class="ref-card-dates">
        ${startDate ? `<div class="reference-date"><i class="fas fa-calendar-day"></i> Début: ${esc(startDate)}</div>` : ''}
        ${endDate ? `<div class="reference-date"><i class="fas fa-calendar-check"></i> Fin: ${esc(endDate)}</div>` : ''}
      </div>
      <div class="ref-card-footer">
        <div class="ref-card-site-bottom">
          <i class="fas fa-location-dot"></i>
          <span>${esc(site?.name || 'Site non renseigné')}</span>
        </div>
        <div class="ref-card-footer-chips">
          ${budget ? `<span class="budget-chip"><i class="fas fa-money-bill-wave"></i> ${esc(budget)}</span>` : ''}
        </div>
      </div>
    </div>
  </div>
</article>`;
    }

    // Métiers d'un projet, d'après son titre et sa description (sert aux « projets similaires » et aux données pour Google)
    const TRADES = [
        { key: 'gtb', label: 'GTB / GTC', test: /\bGT[BC]\b|gestion technique/i },
        { key: 'surete', label: 'Contrôle d’accès et vidéosurveillance', test: /contr[ôo]le d.acc[èe]s|vid[ée]o ?surveillance|\bPARIF\b/i },
        { key: 'tgbt', label: 'TGBT et distribution basse tension', test: /\bTGBT\b/i },
        { key: 'hta', label: 'Postes HTA/BT', test: /\bHTA\b|\bHT\/BT\b|poste de transformation/i }
    ];
    // Texte descriptif d'une photo : titre du projet et lieu
    const altOf = (r, site) => [r?.title || 'Projet', site?.name].filter((v, i, a) => v && (i === 0 || !a[0].includes(v))).join(' – ');

    const tradesOf = (r) => TRADES.filter((t) => t.test.test(`${r?.title || ''} ${r?.description || ''}`));

    // Bas des fiches projet : même site, même métier, même secteur, puis projet précédent / suivant.
    // Écrit dans le HTML par le serveur (liens lisibles par Google sans JS), puis repris à l'identique par project.js.
    function relatedHTML(match, flat, partners, sites) {
        const byId = (list, id) => (Array.isArray(list) ? list : []).find((x) => String(x.id) === String(id || ''));
        const weight = (r) => Number(r.weight) || 0;
        const shown = [];
        const pick = (test, max) => {
            const list = flat.filter((r) => String(r.id) !== String(match.id) && !shown.includes(r) && test(r))
                .sort((a, b) => weight(b) - weight(a) || new Date(b.date || 0) - new Date(a.date || 0)).slice(0, Math.max(0, max));
            shown.push(...list);
            return list;
        };
        const group = (title, list) => list.length ? `<div class="proj-related-group"><h2>${esc(title)}</h2><div class="references-page-grid">${list.map((r) => buildHTML(r, byId(partners, r.partnerId), byId(sites, r.siteId))).join('')}</div></div>` : '';
        const site = byId(sites, match.siteId);
        const trade = tradesOf(match)[0];
        const html = [
            group(`Sur le même site${site?.name ? ` : ${site.name}` : ''}`, match.siteId ? pick((r) => String(r.siteId || '') === String(match.siteId), 3) : []),
            group(`Projets similaires : ${trade?.label}`, trade ? pick((r) => tradesOf(r).some((t) => t.key === trade.key), 3) : []),
            group('Dans le même secteur', pick((r) => r.category === match.category, Math.min(3, 6 - shown.length)))
        ].join('');
        const i = flat.findIndex((r) => String(r.id) === String(match.id));
        const prev = flat[(i - 1 + flat.length) % flat.length], next = flat[(i + 1) % flat.length];
        const pager = flat.length > 1 ? `<nav class="proj-pager" aria-label="Autres projets"><a href="${esc(projectUrlOf(prev.id))}" class="proj-pager-prev"><small>← Projet précédent</small>${esc(prev.title || 'Projet')}</a>${next !== prev ? `<a href="${esc(projectUrlOf(next.id))}" class="proj-pager-next"><small>Projet suivant →</small>${esc(next.title || 'Projet')}</a>` : ''}</nav>` : '';
        return html + pager;
    }

    return { buildHTML, altOf, tradesOf, relatedHTML, setPages, setPreviews, loadPages, projectUrlOf, categoryIcons, categoryLabels, getImages, getStatus, formatDate, budgetShort, slugify };
})();

if (typeof window !== 'undefined') {
    window.RefCard = RefCard;
}
