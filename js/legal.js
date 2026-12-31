/* Page légale : contenu éditable dans content/legal-fr.json ou content/legal-en.json. */
(() => {
  const isEn = document.documentElement.lang.toLowerCase().startsWith('en');
  const base = isEn ? '../' : '';
  const main = document.querySelector('.legal-main');
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

  function inline(raw) {
    let text = esc(raw);
    text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (all, label, href) => {
      const url = href.replace(/&amp;/g, '&');
      if (!/^(https?:\/\/|mailto:|#|index\.html)/i.test(url)) return label;
      const external = /^https?:\/\//i.test(url);
      return `<a href="${href}"${external ? ' target="_blank" rel="noopener"' : ''}>${label}</a>`;
    });
    return text;
  }

  function blocks(raw) {
    return String(raw || '').split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean).map((part) => {
      const lines = part.split('\n').map((line) => line.trim()).filter(Boolean);
      if (lines.length && lines.every((line) => line.startsWith('- '))) return '<ul>' + lines.map((line) => '<li>' + inline(line.slice(2)) + '</li>').join('') + '</ul>';
      return '<p>' + inline(lines.join(' ')) + '</p>';
    }).join('\n');
  }

  async function loadLegal() {
    if (!main) return;
    try {
      let data = null;
      if (['localhost', '127.0.0.1'].includes(location.hostname)) {
        try { const saved = JSON.parse(localStorage.getItem('cbb-admin-draft-v1') || 'null'); if (saved && saved.version === 1 && saved.state) data = saved.state[isEn ? 'legalEn' : 'legalFr'] || null; } catch (_) { data = null; }
      }
      if (!data) {
        const response = await fetch(base + 'content/legal-' + (isEn ? 'en' : 'fr') + '.json', { cache: 'no-cache' });
        if (!response.ok) return;
        data = await response.json();
      }
      const title = String(data.titre || '').split('\n').map(esc).join('<br>');
      main.innerHTML = `<p class="kicker"><span class="beam" aria-hidden="true"></span>${esc(data.kicker)}</p>
        <h1>${title}</h1>
        <p class="legal-updated">${esc(data.mise_a_jour)}</p>
        <div class="legal-box"><p>${inline(data.intro)}</p></div>
        ${(data.sections || []).map((section) => `<h2>${esc(section.titre)}</h2>\n${blocks(section.texte)}`).join('\n')}
        <div class="after-grid"><a class="after-link" href="./">${isEn ? 'Back to home' : 'Retour à l’accueil'} <span aria-hidden="true">→</span></a></div>`;
    } catch (error) {
      console.warn('Contenu légal dynamique indisponible, affichage de la version de secours.');
    }
  }

  async function loadBrandLogo() {
    try {
      let settings = null;
      if (['localhost', '127.0.0.1'].includes(location.hostname)) {
        try { const saved = JSON.parse(localStorage.getItem('cbb-admin-draft-v1') || 'null'); if (saved && saved.version === 1 && saved.state) settings = saved.state.reglages || null; } catch (_) { settings = null; }
      }
      if (!settings) {
        const response = await fetch(base + 'content/reglages.json', { cache: 'no-cache' });
        if (!response.ok) return;
        settings = await response.json();
      }
      const path = String(settings.logo_entete || '').trim();
      if (!path) return;
      const url = /^(?:[a-z][a-z0-9+.-]*:|\/|\.\.?\/)/i.test(path) ? path : base + path;
      document.querySelectorAll('.brand-logo').forEach((image) => { image.src = url; });
      applyAnnouncement(settings.annonce);
    } catch (error) { /* Le logo statique reste affiché. */ }
  }

  function applyAnnouncement(annonce) {
    let banner = document.getElementById('site-announcement');
    const message = annonce && annonce.actif === true ? String(isEn ? annonce.message_en || '' : annonce.message_fr || '').trim() : '';
    if (!message) return;
    if (!banner) { banner = document.createElement('div'); banner.id = 'site-announcement'; banner.className = 'site-announcement'; document.body.insertBefore(banner, document.body.firstChild); }
    banner.innerHTML = '';
    const track = document.createElement('div'); track.className = 'site-announcement-track';
    const linkLabel = isEn ? annonce.lien_texte_en || annonce.lien_texte : annonce.lien_texte;
    const makeItem = (primary) => {
      const item = document.createElement('span'); item.className = 'site-announcement-item'; if (!primary) item.setAttribute('aria-hidden', 'true');
      const text = document.createElement('span'); text.textContent = message; item.appendChild(text);
      if (linkLabel && /^https?:\/\//i.test(annonce.lien_url || '')) { const link = document.createElement('a'); link.href = annonce.lien_url; link.target = '_blank'; link.rel = 'noopener'; if (!primary) link.tabIndex = -1; link.textContent = linkLabel + ' →'; item.appendChild(link); }
      return item;
    };
    const buildTicker = () => {
      track.innerHTML = ''; const first = makeItem(true); track.appendChild(first); const itemWidth = Math.max(1, first.getBoundingClientRect().width);
      const copies = Math.max(2, Math.ceil(window.innerWidth / itemWidth) + 2);
      for (let copy = 1; copy < copies; copy += 1) track.appendChild(makeItem(false));
      track.style.setProperty('--annonce-shift', -itemWidth.toFixed(2) + 'px');
      track.style.animationDuration = Math.max(8, itemWidth / 45) + 's';
    };
    banner.appendChild(track); buildTicker();
    document.documentElement.classList.add('has-announcement');
    const updateHeight = () => { document.documentElement.style.setProperty('--annonce-height', banner.offsetHeight + 'px'); };
    updateHeight(); window.addEventListener('resize', () => { buildTicker(); updateHeight(); });
  }

  async function loadFooterTagline() {
    try {
      let content = null;
      if (['localhost', '127.0.0.1'].includes(location.hostname)) {
        try { const saved = JSON.parse(localStorage.getItem('cbb-admin-draft-v1') || 'null'); if (saved && saved.version === 1 && saved.state) content = saved.state[isEn ? 'accueilEn' : 'accueilFr'] || null; } catch (_) { content = null; }
      }
      if (!content) {
        const response = await fetch(base + 'content/' + (isEn ? 'en/' : '') + 'accueil.json', { cache: 'no-cache' });
        if (!response.ok) return;
        content = await response.json();
      }
      const text = String(content && content.texte_pied || '').trim();
      if (!text) return;
      document.querySelectorAll('.footer-tagline').forEach((element) => { element.textContent = text; element.hidden = false; });
    } catch (_) { /* Le pied de page reste sans texte central. */ }
  }

  loadLegal();
  loadBrandLogo();
  loadFooterTagline();
})();
