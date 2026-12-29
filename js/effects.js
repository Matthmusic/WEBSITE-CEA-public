// Effets « le courant passe » : jauge de lecture sous le menu, titres de section qui se câblent,
// frise des missions qui s'allume au défilement, boutons d'action aimantés, cartes de domaines
// éclairées sous la souris, soleil / lune du bouton de thème. Styles dans style.css (section « Effets courant »).
(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scrollHandlers = [];

  // Safari sur iPhone n'applique :active (bouton enfoncé) que si la page écoute le toucher
  document.addEventListener('touchstart', () => {}, { passive: true });

  // Précharge la page visée : après 65 ms de survol à la souris, ou dès l'appui du doigt
  const dejaCharge = new Set([location.pathname + location.search]);
  const precharger = (cible) => {
    if (navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType || '')) return;
    const adresse = cible.closest?.('a[href]')?.href || cible.closest?.('[data-project-url]')?.dataset.projectUrl;
    if (!adresse) return;
    const url = new URL(adresse, document.baseURI), cle = url.pathname + url.search;
    if (url.origin !== location.origin || !/(\/|\.html)$/.test(url.pathname) || dejaCharge.has(cle)) return;
    dejaCharge.add(cle);
    const lien = document.createElement('link');
    lien.rel = 'prefetch';
    lien.href = cle;
    document.head.appendChild(lien);
  };
  let survol;
  document.addEventListener('pointerover', (e) => {
    clearTimeout(survol);
    if (e.pointerType === 'mouse') survol = setTimeout(() => precharger(e.target), 65);
  }, { passive: true });
  document.addEventListener('pointerdown', (e) => precharger(e.target), { passive: true });

  // Menu mobile et galerie : retient le point de départ (bouton ou photo cliquée) pour s'ouvrir depuis lui
  // et s'y refermer. Posé sans transition, sinon l'ancien point de départ serait animé.
  const poserDepart = (el, vars) => {
    el.style.transition = 'none';
    Object.entries(vars).forEach(([k, v]) => el.style.setProperty(k, `${Math.round(v)}px`));
    void el.offsetWidth;
    el.style.transition = '';
  };
  document.addEventListener('click', (e) => {
    const burger = e.target.closest?.('.hamburger');
    const menu = document.getElementById('nav-menu-list');
    if (burger && menu && !menu.classList.contains('active')) {
      const b = burger.getBoundingClientRect(), m = menu.getBoundingClientRect();
      const x = b.left + b.width / 2 - m.left, y = b.top + b.height / 2 - m.top;
      poserDepart(menu, { '--ox': x, '--oy': y, '--or': Math.hypot(Math.max(x, m.width - x), Math.max(y, m.height + 160 - y)) }); // 160 : sous-menu déplié
    }
    const card = e.target.closest?.('[data-gallery]');
    const modal = document.getElementById('gallery-modal');
    const photo = modal?.querySelector('.gallery-content');
    if (card && photo && !modal.classList.contains('visible')) {
      const r = card.getBoundingClientRect();
      const x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2;
      poserDepart(photo, { '--gx': x - window.innerWidth / 2, '--gy': y - window.innerHeight / 2 });
    }
  }, true);
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; scrollHandlers.forEach((fn) => fn()); });
  };

  // Jauge de lecture : trait orange sous le menu, rempli selon la position dans la page
  const navbar = document.querySelector('.navbar');
  if (navbar) {
    const bar = document.createElement('div');
    bar.className = 'nav-progress';
    bar.setAttribute('aria-hidden', 'true');
    navbar.appendChild(bar);
    scrollHandlers.push(() => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.classList.toggle('is-idle', max < 200);
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    });
  }

  // Titres de section : les mots montent un à un, puis la barre orange se trace avec une étincelle.
  // Les titres avec un id sont remplis par script (partenaire, site) : on n'y touche pas.
  const headers = [...document.querySelectorAll('.section-header, .references-page-hero')]
    .filter((h) => h.querySelector('.section-title:not([id])'));
  if (headers.length && !reduceMotion && 'IntersectionObserver' in window) {
    headers.forEach((header) => {
      const title = header.querySelector('.section-title:not([id])');
      const words = title.textContent.trim().split(/\s+/);
      title.textContent = '';
      words.forEach((word, i) => {
        const span = document.createElement('span');
        span.className = 'wire-word';
        span.textContent = word;
        span.style.setProperty('--i', i);
        title.append(span, i < words.length - 1 ? ' ' : '');
      });
      title.setAttribute('aria-label', words.join(' '));
      header.classList.add('wire-header');
    });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-wired');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.35 });
    headers.forEach((h) => io.observe(h));
  }

  // Frise des missions : la ligne se remplit jusqu'au milieu de l'écran, chaque étape atteinte s'allume
  const timeline = document.querySelector('.timeline');
  if (timeline) {
    const current = document.createElement('div');
    current.className = 'timeline-current';
    current.setAttribute('aria-hidden', 'true');
    timeline.prepend(current);
    const items = [...timeline.querySelectorAll('.timeline-item')];
    scrollHandlers.push(() => {
      const box = timeline.getBoundingClientRect();
      if (box.bottom < -200 || box.top > window.innerHeight + 200) return;
      // le trait s'arrête au centre de la dernière icône
      const lastIcon = items.length ? (items[items.length - 1].querySelector('.timeline-icon') || items[items.length - 1]).getBoundingClientRect() : box;
      const end = lastIcon.top + lastIcon.height / 2 - box.top;
      const reach = Math.max(0, Math.min(end, window.innerHeight * 0.6 - box.top));
      current.style.height = `${reach}px`;
      current.classList.toggle('is-flowing', reach > 0 && reach < end);
      items.forEach((item) => {
        const icon = item.querySelector('.timeline-icon') || item;
        const r = icon.getBoundingClientRect();
        item.classList.toggle('is-lit', r.top + r.height / 2 - box.top <= reach);
      });
    });
  }

  // Boutons d'action aimantés : ils glissent vers la souris qui approche, puis reviennent avec un ressort.
  // Le reflet qui balaie le bouton au survol est en CSS (classe btn-magnetic).
  const magnets = [...document.querySelectorAll('.hero-buttons .btn, .contact-form button[type="submit"]')];
  magnets.forEach((btn) => btn.classList.add('btn-magnetic'));
  if (magnets.length && !reduceMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const clamp = (v, max) => Math.max(-max, Math.min(max, v));
    let mx = -1e4, my = -1e4, frame = 0;
    const pull = () => {
      frame = 0;
      magnets.forEach((btn) => {
        const b = btn.getBoundingClientRect();
        const dx = mx - (b.left + b.width / 2), dy = my - (b.top + b.height / 2);
        const near = Math.abs(dx) < b.width / 2 + 40 && Math.abs(dy) < b.height / 2 + 40;
        btn.classList.toggle('is-pulled', near);
        btn.style.setProperty('--mx', `${near ? clamp(dx * 0.22, 12) : 0}px`);
        btn.style.setProperty('--my', `${near ? clamp(dy * 0.3, 10) : 0}px`);
        btn.style.setProperty('--tx', `${near ? clamp(dx * 0.08, 6) : 0}px`);
        btn.style.setProperty('--ty', `${near ? clamp(dy * 0.1, 4) : 0}px`);
      });
    };
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      if (!frame) frame = requestAnimationFrame(pull);
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => {
      mx = -1e4; my = -1e4;
      if (!frame) frame = requestAnimationFrame(pull);
    });
  }

  // Cartes de domaines : une lueur orange suit la souris et allume le bord le plus proche
  const litCards = [...document.querySelectorAll('.domain-card, .domain-services-card')];
  if (litCards.length && !reduceMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    litCards.forEach((card) => {
      let frame = 0, px = 0, py = 0;
      card.classList.add('is-lightable');
      card.addEventListener('pointermove', (e) => {
        const b = card.getBoundingClientRect();
        px = e.clientX - b.left; py = e.clientY - b.top;
        card.classList.add('is-lit');
        if (frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          card.style.setProperty('--lx', `${px}px`);
          card.style.setProperty('--ly', `${py}px`);
        });
      });
      card.addEventListener('pointerleave', () => card.classList.remove('is-lit'));
    });
  }

  // Bouton de thème : soleil dessiné en SVG qui se change en lune (l'icône d'origine reste, masquée,
  // car script.js et nav.js changent encore sa classe)
  const themeToggle = document.querySelector('.theme-toggle');
  if (themeToggle) {
    const NS = 'http://www.w3.org/2000/svg';
    const make = (tag, attrs) => {
      const node = document.createElementNS(NS, tag);
      Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
      return node;
    };
    const svg = make('svg', { viewBox: '0 0 40 40', class: 'theme-icon', 'aria-hidden': 'true', focusable: 'false' });
    const mask = make('mask', { id: 'theme-icon-moon' });
    mask.append(make('rect', { x: '-10', y: '-10', width: '60', height: '60', fill: '#fff' }), make('circle', { class: 'theme-icon-bite', cx: '20', cy: '20', r: '11', fill: '#000' }));
    const rays = make('g', { class: 'theme-icon-rays' });
    rays.append(make('path', { d: 'M20 3v5M20 32v5M3 20h5M32 20h5M8 8l3.5 3.5M28.5 28.5L32 32M8 32l3.5-3.5M28.5 11.5L32 8' }));
    svg.append(mask, rays, make('circle', { class: 'theme-icon-core', cx: '20', cy: '20', r: '9', mask: 'url(#theme-icon-moon)' }));
    themeToggle.append(svg);
    themeToggle.classList.add('theme-toggle--svg');
  }

  if (scrollHandlers.length) {
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();
  }
})();
