const categoryLabels = {
  aeroportuaire: 'Aéroportuaire',
  hospitalier: 'Hospitalier',
  portuaire: 'Portuaire',
  transports: 'Transports',
  public: 'Établissement Public',
  hotellerie: 'Hôtellerie',
  commerces: 'Commerces',
  bureaux: 'Bureaux',
  parking: 'Parking',
  datacenter: 'Data Center'
};

const categoryAliases = {
  aeroport: 'aeroportuaire',
  port: 'portuaire'
};

// Échappe aussi " et ' : utilisé dans des attributs (src="…", alt="…")
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Titre, description et aperçu de partage propres à la page (projet, partenaire, site),
// sinon toutes ces pages se ressemblent pour Google.
function setPageMeta(title, description) {
  const text = String(description || '').replace(/\s+/g, ' ').trim();
  const short = text.length > 160 ? `${text.slice(0, 157).replace(/\s+\S*$/, '')}…` : text;
  document.title = `${title} — CEA Ingénierie`;
  const metas = { 'name=description': short, 'property=og:title': document.title, 'property=og:description': short };
  for (const [key, value] of Object.entries(metas)) {
    if (!value) continue;
    const [attr, name] = key.split('=');
    let el = document.head.querySelector(`meta[${attr}="${name}"]`);
    if (!el) { el = document.createElement('meta'); el.setAttribute(attr, name); document.head.appendChild(el); }
    el.setAttribute('content', value);
  }
}

function budgetShort(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n >= 1e6) return `${(n / 1e6).toFixed(n % 1e6 ? 1 : 0)} M€`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n % 1e3 ? 1 : 0)} k€`;
  return `${new Intl.NumberFormat('fr-FR').format(n)} €`;
}

function formatDate(value) {
  const raw = String(value || '').trim();
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
}

function statusOf(endDate) {
  const raw = String(endDate || '').trim();
  if (!raw) return { key: 'ongoing', label: 'En cours' };
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return { key: 'ongoing', label: 'En cours' };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return d <= today ? { key: 'delivered', label: 'Terminé' } : { key: 'ongoing', label: 'En cours' };
}
