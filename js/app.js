/* global YT */
(function () {
  'use strict';

  const data = window.CONCERT;
  if (!data || !Array.isArray(data.chapters)) return;

  const chapters = data.chapters;
  const duration = data.duration;
  const fullConcert = { image: 'assets/img/hero-poster.jpg', label_fr: 'Durée totale', label_en: 'Total length' };
  let ambientStarted = false;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const ACCENTS = ['#ff5a52', '#ff9d42', '#ffec43', '#7cdb3b', '#28ccef', '#c27bd2'];
  const ROUTES = ['accueil', 'concert', 'agenda', 'portfolio', 'groupe', 'press-kit', 'contact'];
  const PATHS = {
    fr: { accueil: '', concert: 'sur-scene/', agenda: 'agenda/', portfolio: 'portfolio/', groupe: 'le-groupe/', 'press-kit': 'press-kit/', contact: 'contact/' },
    en: { accueil: 'en/', concert: 'en/on-stage/', agenda: 'en/tour-dates/', portfolio: 'en/portfolio/', groupe: 'en/the-band/', 'press-kit': 'en/press-kit/', contact: 'en/contact/' }
  };
  const YT_URL = 'https://www.youtube.com/watch?v=' + data.videoId;
  const IS_EN = document.documentElement.lang.toLowerCase().startsWith('en');
  const LOCALE = IS_EN ? 'en-GB' : 'fr-FR';
  const PAGE = ROUTES.includes(document.documentElement.dataset.page) ? document.documentElement.dataset.page : 'accueil';
  const ROOT = document.documentElement.dataset.root !== undefined ? document.documentElement.dataset.root : (IS_EN ? '../' : '');
  const CONTENT_BASE = ROOT + (IS_EN ? 'content/en/' : 'content/');
  const CONTENT_ROOT = ROOT + 'content/';
  const tr = (fr, en) => (IS_EN ? en : fr);
  const siteUrl = (path) => new URL(ROOT + path, location.href).href;

  const body = document.body;
  const header = $('#site-header');
  const ambient = $('#ambient');
  let views = $$('.view');
  let navLinks = $$('.primary-nav a[data-route]');
  const navToggle = $('#nav-toggle');
  const primaryNav = $('#primary-nav');
  const langSwitch = $('#lang-switch');
  const grid = $('#chapter-grid');
  const shell = $('#player-shell');
  const status = $('#player-status');
  const statusText = $('#player-status-text');
  const videoToggle = $('#video-toggle');
  const playToggle = $('#play-toggle');
  const prevBtn = $('#prev-chapter');
  const nextBtn = $('#next-chapter');
  const muteBtn = $('#mute-toggle');
  const fullBtn = $('#fullscreen-toggle');
  const seek = $('#seek');
  const fill = $('#timeline-fill');
  const ticks = $('#timeline-ticks');
  const nowIndex = $('#now-index');
  const nowTitle = $('#now-title');
  const timeDisplay = $('#time-display');
  const nextLink = $('#chapter-next-link');
  const nextTitle = $('#next-chapter-title');
  const homeKicker = $('#home-kicker-text');
  const homeTitleEl = $('#home-title');
  const homePlace = $('#home-place');
  const homeLead = $('#home-lead');
  const homeEvent = $('#home-event');
  const footerTaglineEls = $$('.footer-tagline');
  const agendaList = $('#agenda-list');
  const aboutTitle = $('#about-title');
  const aboutKicker = $('#about-kicker');
  const aboutLead = $('#about-lead');
  const aboutText = $('#about-text');
  const membersGrid = $('#members-grid');
  const historyTitle = $('#history-title');
  const historyKicker = $('#history-kicker');
  const aboutHistory = $('#about-history');
  const aboutHistoryFull = $('#about-history-full');
  const aboutHistorySignature = $('#about-history-signature');
  const portfolioGrid = $('#portfolio-grid');
  const portfolioKicker = $('#portfolio-kicker');
  const portfolioCount = $('#portfolio-count');
  const lightbox = $('#lightbox');
  const lightboxImage = $('#lightbox-image');
  const lightboxCaption = $('#lightbox-caption');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let currentRoute = '';
  let currentChapterIndex = 0;
  let ytPlayer = null;
  let ytReady = false;
  let playerRequested = false;
  let pendingStart = null;
  let pendingPlay = false;
  let scrubbing = false;
  let ignoreChapterSyncUntil = 0;
  let portfolioPhotos = [];
  let lightboxIndex = 0;
  let contactRecipient = '';
  let contactCopy = {};
  let pressKitRecipient = '';
  let pressKitButtonLabel = '';

  /* ---------------------------------------------------------------------
     OUTILS
     --------------------------------------------------------------------- */
  const esc = (value) => String(value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
  })[ch]);

  function pad(value) { return String(value).padStart(2, '0'); }

  function assetUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return value || '';
    const path = value.trim();
    if (/^(?:[a-z][a-z0-9+.-]*:|\/|\.\.?\/)/i.test(path)) return path;
    return ROOT + path;
  }

  function fmtStart(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = s % 60;
    return h > 0 ? `${h}:${pad(m)}:${pad(ss)}` : `${pad(m)}:${pad(ss)}`;
  }

  function fmtDuration(seconds) {
    const s = Math.max(0, Math.round(seconds));
    return `${Math.floor(s / 60)}:${pad(s % 60)}`;
  }

  function chapterForTime(t) {
    for (let i = chapters.length - 1; i >= 0; i -= 1) {
      if (t >= chapters[i].start) return i;
    }
    return 0;
  }

  /* ---------------------------------------------------------------------
     CONTENUS MODIFIABLES (Pages CMS → fichiers JSON)
     --------------------------------------------------------------------- */
  function localDate(iso) {
    if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    const [year, month, day] = iso.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
    date.setHours(0, 0, 0, 0);
    return date;
  }

  function capitalize(value) {
    return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
  }

  function renderHomeEvent(events) {
    if (!homeEvent) return;
    if (!events.length) {
      homeEvent.hidden = true;
      return;
    }
    const next = events[0];
    const longDate = capitalize(next.dateObj.toLocaleDateString(LOCALE, {
      weekday: 'short', day: 'numeric', month: 'long', year: 'numeric'
    }));
    homeEvent.hidden = false;
    homeEvent.setAttribute('aria-label', tr(
      'Prochaine date : ' + longDate + ', ' + next.salle + ', ' + next.ville + '. Voir l’agenda.',
      'Upcoming concert: ' + longDate + ', ' + next.salle + ', ' + next.ville + '. See tour dates.'
    ));
    homeEvent.innerHTML =
      '<span class="home-event-label">' + tr('Prochaine date', 'Upcoming concert') + '</span>' +
      '<span class="home-event-date">' + esc(longDate) + '</span>' +
      '<span class="home-event-place">' + esc(next.salle) + ' · ' + esc(next.ville) + '</span>' +
      '<span class="home-event-arrow" aria-hidden="true">→</span>';
  }

  function renderAgenda(rawEvents) {
    if (!agendaList) return;
    if (!Array.isArray(rawEvents)) throw new Error('Format agenda invalide');
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const published = rawEvents
      .map((item) => ({ ...item, dateObj: localDate(item && item.date) }))
      .filter((item) => item.dateObj && item.publie !== false);
    const events = published.filter((item) => item.dateObj >= today).sort((a, b) => a.dateObj - b.dateObj);
    const past = published.filter((item) => item.dateObj < today).sort((a, b) => b.dateObj - a.dateObj);

    renderHomeEvent(events);

    const upcomingHtml = events.length
      ? events.map((ev, index) => {
          const longDate = capitalize(ev.dateObj.toLocaleDateString(LOCALE, {
            weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
          }));
          const dayNumber = String(ev.dateObj.getDate()).padStart(2, '0');
          const weekday = ev.dateObj.toLocaleDateString(LOCALE, { weekday: 'short' }).replace('.', '');
          const monthName = ev.dateObj.toLocaleDateString(LOCALE, { month: 'short' }).replace('.', '');
          const year = ev.dateObj.getFullYear();
          const eyebrow = index === 0 ? tr('Prochaine date', 'Next concert') : 'Concert';
          const hasLink = typeof ev.lien === 'string' && /^https?:\/\//i.test(ev.lien.trim());
          const hasImage = typeof ev.image === 'string' && ev.image.trim().length > 0;
          const meta = [];
          if (typeof ev.heure === 'string' && ev.heure.trim()) meta.push('<span>' + esc(ev.heure.trim()) + '</span>');
          meta.push('<span>' + esc(ev.ville || '') + '</span>');
          const side = (hasImage || hasLink)
            ? '<div class="event-side">' +
                (hasImage ? '<img class="event-image" src="' + esc(assetUrl(ev.image)) + '" alt="' + tr('Affiche du concert à ', 'Concert poster for ') + esc(ev.salle) + '" loading="lazy">' : '') +
                (hasLink ? '<a class="btn btn-solid btn-small event-link" href="' + esc(ev.lien.trim()) + '" target="_blank" rel="noopener">' + tr('Billetterie', 'Tickets') + ' <span class="ext-arrow" aria-hidden="true">→</span></a>' : '') +
              '</div>'
            : '';
          const description = typeof ev.description === 'string' && ev.description.trim()
            ? '<p class="event-desc">' + esc(ev.description.trim()) + '</p>' : '';

          return '<article class="event-card" aria-label="' + esc(longDate + ', ' + ev.salle + ', ' + ev.ville) + '">' +
            '<div class="event-date" aria-hidden="true">' +
              '<span class="event-weekday">' + esc(weekday) + '</span>' +
              '<span class="event-day">' + dayNumber + '</span>' +
              '<span class="event-month">' + esc(monthName) + '</span>' +
              '<span class="event-year">' + year + '</span>' +
            '</div>' +
            '<div class="event-main">' +
              '<span class="event-eyebrow">' + eyebrow + '</span>' +
              '<h3 class="event-title">' + esc(ev.salle || tr('Lieu à confirmer', 'Venue to be confirmed')) + '</h3>' +
              '<p class="event-meta">' + meta.join('') + '</p>' +
              description +
            '</div>' + side +
          '</article>';
        }).join('') + '<p class="agenda-footnote">' + tr('D’autres rendez-vous seront ajoutés ici dès qu’ils seront confirmés.', 'More dates will be added here as soon as they are confirmed.') + '</p>'
      : '<div class="agenda-empty"><strong>' + tr('Aucune date annoncée pour l’instant.', 'No dates announced yet.') + '</strong>' +
        '<span>' + tr('Le groupe prépare ses prochains rendez-vous. Revenez bientôt !', 'The band is preparing its next dates. Check back soon!') + '</span></div>';

    let archiveHtml = '';
    if (past.length) {
      const byYear = new Map();
      past.forEach((ev) => {
        const year = ev.dateObj.getFullYear();
        if (!byYear.has(year)) byYear.set(year, []);
        byYear.get(year).push(ev);
      });
      archiveHtml = '<section class="agenda-archive" aria-labelledby="archive-title">' +
        '<header class="agenda-archive-head">' +
          '<h3 id="archive-title">' + tr('Concerts passés', 'Past concerts') + '</h3>' +
        '</header>' +
        Array.from(byYear.entries()).map(([year, list]) =>
          '<div class="archive-year">' +
            '<div class="archive-year-label" aria-hidden="true">' + year + '</div>' +
            '<ul class="archive-list">' +
              list.map((ev) => {
                const day = String(ev.dateObj.getDate()).padStart(2, '0');
                const weekday = ev.dateObj.toLocaleDateString(LOCALE, { weekday: 'short' }).replace('.', '');
                const month = ev.dateObj.toLocaleDateString(LOCALE, { month: 'short' }).replace('.', '');
                return '<li class="archive-item">' +
                  '<span class="archive-date">' + esc(weekday) + ' ' + day + ' ' + esc(month) + '</span>' +
                  '<span class="archive-place"><b>' + esc(ev.salle) + '</b><span>' + esc(ev.ville) + '</span></span>' +
                '</li>';
              }).join('') +
            '</ul>' +
          '</div>'
        ).join('') +
      '</section>';
    }

    agendaList.innerHTML = upcomingHtml + archiveHtml;
  }

  function applyHomeContent(content) {
    if (!content || typeof content !== 'object') return;
    if (homeKicker && typeof content.kicker === 'string') homeKicker.textContent = content.kicker;
    if (homeTitleEl && typeof content.titre === 'string') homeTitleEl.textContent = content.titre;
    if (homePlace && typeof content.lieu === 'string') homePlace.textContent = content.lieu;
    if (homeLead && typeof content.texte === 'string') homeLead.textContent = content.texte;
    if (typeof content.texte_pied === 'string') { const footerText = content.texte_pied.trim(); footerTaglineEls.forEach((element) => { element.textContent = footerText; element.hidden = !footerText; }); }
  }

  function applySiteSettings(settings) {
    if (!settings || typeof settings !== 'object') return;
    if (typeof settings.logo_accueil === 'string' && settings.logo_accueil.trim()) {
      document.querySelectorAll('.home-logo').forEach((image) => { image.src = assetUrl(settings.logo_accueil); });
    }
    if (typeof settings.logo_entete === 'string' && settings.logo_entete.trim()) {
      document.querySelectorAll('.brand-logo').forEach((image) => { image.src = assetUrl(settings.logo_entete); });
    }
    if (Array.isArray(settings.reseaux)) {
      const activeNetworks = settings.reseaux.filter((network) => network && network.id && network.actif !== false && /^https?:\/\//i.test(network.url || ''));
      const iconType = (network) => network.icone || (['youtube', 'facebook', 'instagram'].includes(network.id) ? network.id : '');
      const navSocials = $$('.nav-social');
      ['youtube', 'facebook', 'instagram'].forEach((id, index) => {
        const network = activeNetworks.find((item) => iconType(item) === id);
        if (navSocials[index]) {
          navSocials[index].hidden = !network;
          if (network) { navSocials[index].href = network.url; navSocials[index].title = network.nom || id; navSocials[index].setAttribute('aria-label', (network.nom || id) + ' — ' + tr('nouvel onglet', 'new tab')); }
        }
      });
      const links = $('#contact-links');
      const icons = { youtube: 'assets/img/symboles/cochon.png', facebook: 'assets/img/symboles/vache.png', instagram: 'assets/img/symboles/poignee-de-main-wywh.svg' };
      if (links) links.innerHTML = activeNetworks.map((network) => `<a href="${esc(network.url)}" target="_blank" rel="noopener"><span class="contact-link-label">${icons[iconType(network)] ? `<img class="contact-link-icon" src="${esc(assetUrl(icons[iconType(network)]))}" alt="" width="34" height="30" aria-hidden="true">` : ''}<span class="contact-link-name">${esc(network.nom || network.id)}</span></span><span class="contact-link-handle">${esc(network.pseudo || '')} <span class="ext-arrow" aria-hidden="true">→</span></span></a>`).join('');
      const schema = document.querySelector('script[type="application/ld+json"]');
      if (schema) {
        try { const data = JSON.parse(schema.textContent); if (data && typeof data === 'object') { data.sameAs = activeNetworks.filter((network) => icons[iconType(network)]).map((network) => network.url); schema.textContent = JSON.stringify(data); } } catch (_) { /* le référencement reste inchangé */ }
      }
    }
    contactRecipient = '';
    if (Array.isArray(settings.email_code) && settings.email_code.length) {
      try { const decoded = String.fromCharCode(...settings.email_code.slice().reverse()); if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(decoded)) contactRecipient = decoded; } catch (_) { contactRecipient = ''; }
    }
    applyAnnouncement(settings.annonce);
  }

  function applyAnnouncement(annonce) {
    let banner = document.getElementById('site-announcement');
    const message = annonce && annonce.actif === true ? String(IS_EN ? annonce.message_en || '' : annonce.message_fr || '').trim() : '';
    if (!message) {
      if (banner) banner.remove();
      document.documentElement.classList.remove('has-announcement');
      document.documentElement.style.removeProperty('--annonce-height');
      return;
    }
    if (!banner) { banner = document.createElement('div'); banner.id = 'site-announcement'; banner.className = 'site-announcement'; document.body.insertBefore(banner, document.body.firstChild); }
    banner.innerHTML = '';
    const track = document.createElement('div'); track.className = 'site-announcement-track';
    const linkLabel = IS_EN ? annonce.lien_texte_en || annonce.lien_texte : annonce.lien_texte;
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

  function youtubeIdFromUrl(value) {
    try {
      const url = new URL(String(value || '').trim()); const host = url.hostname.replace(/^www\./, '').replace(/^m\./, '');
      let id = '';
      if (host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] || '';
      else if (['youtube.com', 'youtube-nocookie.com', 'music.youtube.com'].includes(host)) {
        if (url.pathname === '/watch') id = url.searchParams.get('v') || '';
        else { const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/); if (match) id = match[1]; }
      }
      return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : '';
    } catch (_) { return ''; }
  }

  function applyContactContent(content) {
    if (!content || typeof content !== 'object') return;
    const setText = (id, value) => { const element = document.getElementById(id); if (element && typeof value === 'string') element.textContent = value; };
    setText('contact-kicker', content.kicker);
    setText('contact-intro', content.intro);
    setText('contact-intro-fort', content.intro_fort);
    const proLink = document.getElementById('contact-lien-press-kit');
    if (proLink && typeof content.lien_press_kit === 'string') {
      const text = content.lien_press_kit.trim();
      proLink.textContent = text;
      const block = proLink.closest('.contact-pro-link');
      if (block) block.hidden = !text;
    }
    setText('contact-carte-eyebrow', content.carte_eyebrow);
    setText('contact-carte-texte', content.carte_texte);
    setText('contact-copy-label', content.bouton);
    setText('contact-form-note', content.note);
    setText('contact-reseaux-titre', content.reseaux_titre);
    const title = document.getElementById('contact-title');
    if (title && typeof content.titre === 'string' && content.titre.trim()) { const text = title.firstChild; if (text && text.nodeType === Node.TEXT_NODE) text.textContent = content.titre.trim() + ' '; else title.insertBefore(document.createTextNode(content.titre.trim() + ' '), title.firstChild); }
    const cardTitle = document.getElementById('contact-carte-titre'); if (cardTitle && typeof content.carte_titre === 'string') cardTitle.textContent = content.carte_titre;
    contactCopy = { bouton: content.bouton || tr('Prendre contact', 'Get in touch'), succes: content.copie_succes || tr('Adresse email copiée !', 'Email address copied!'), erreur: content.copie_erreur || tr('La copie automatique n’a pas fonctionné. Voici l’adresse à recopier :', 'Automatic copying failed. Here is the address to copy:') };
  }

  function applyPageIntros(intros) {
    if (!intros || typeof intros !== 'object') return;
    const langKey = IS_EN ? 'en' : 'fr';
    const setIntro = (id, value) => {
      const element = document.getElementById(id);
      if (!element || typeof value !== 'string') return;
      const text = value.trim(); element.textContent = text;
      const block = element.closest('.page-intro'); if (block) block.hidden = !text;
    };
    if (intros.agenda) setIntro('agenda-intro', intros.agenda[langKey]);
    if (intros.portfolio) { setIntro('portfolio-intro', intros.portfolio[langKey]); const credits = document.getElementById('portfolio-credits'); if (credits) { const value = String(intros.portfolio.credits || '').trim(); credits.textContent = value; credits.hidden = !value; } }
    if (intros.concert) setIntro('concert-intro', intros.concert[langKey]);
  }

  function applyPressKitContent(content) {
    if (!content || typeof content !== 'object') return;
    const langKey = IS_EN ? 'en' : 'fr';
    const setText = (id, value) => {
      const element = document.getElementById(id);
      if (element && typeof value === 'string') element.textContent = value;
    };
    const navItem = document.getElementById('nav-press-kit');
    if (navItem) navItem.hidden = content.menu === false;
    setText('press-kicker', content['kicker_' + langKey]);
    setText('press-intro', content['intro_' + langKey]);
    setText('press-video-title', content['video_titre_' + langKey]);
    setText('press-video-text', content['video_texte_' + langKey]);
    setText('press-presentation-title', content['presentation_titre_' + langKey]);
    setText('press-kit-download-title', content['download_titre_' + langKey]);
    setText('press-kit-download-text', content['download_texte_' + langKey]);
    setText('press-contact-title', content['contact_titre_' + langKey]);
    setText('press-contact-text', content['contact_texte_' + langKey]);
    setText('press-contact-note', content['contact_note_' + langKey]);

    pressKitButtonLabel = typeof content['contact_bouton_' + langKey] === 'string'
      ? content['contact_bouton_' + langKey]
      : tr('Écrire au groupe', 'Email the band');
    setText('press-contact-button-label', pressKitButtonLabel);
    setText('press-kit-download-button-label', content['download_bouton_' + langKey]);

    const presentation = document.getElementById('press-presentation-text');
    if (presentation && typeof content['presentation_' + langKey] === 'string') {
      presentation.innerHTML = content['presentation_' + langKey]
        .split(/\n\s*\n/)
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => '<p>' + esc(part).replace(/\n/g, '<br>') + '</p>')
        .join('');
    }

    const videoId = youtubeIdFromUrl(content.video_url);
    const feature = document.getElementById('press-feature');
    const frame = document.getElementById('press-video-iframe');
    if (videoId) {
      if (frame) {
        frame.src = 'https://www.youtube-nocookie.com/embed/' + videoId + '?rel=0';
        frame.title = content['video_titre_' + langKey] || 'Best-of';
      }
      if (feature) feature.hidden = false;
    } else if (feature) {
      feature.hidden = true;
    }

    const downloadButton = document.getElementById('press-kit-download-button');
    const downloadUrl = typeof content.download_url === 'string' ? content.download_url.trim() : '';
    const isDriveLink = /^https:\/\/drive\.google\.com\/\S+$/i.test(downloadUrl);
    if (downloadButton) {
      if (isDriveLink) {
        downloadButton.href = downloadUrl;
        downloadButton.setAttribute('target', '_blank');
        downloadButton.setAttribute('rel', 'noopener');
        downloadButton.removeAttribute('aria-disabled');
        downloadButton.removeAttribute('tabindex');
        downloadButton.classList.remove('is-disabled');
      } else {
        downloadButton.removeAttribute('href');
        downloadButton.removeAttribute('target');
        downloadButton.removeAttribute('rel');
        downloadButton.setAttribute('aria-disabled', 'true');
        downloadButton.setAttribute('tabindex', '-1');
        downloadButton.classList.add('is-disabled');
      }
    }

    pressKitRecipient = '';
    if (Array.isArray(content.contact_email_code) && content.contact_email_code.length) {
      try {
        const decoded = String.fromCharCode(...content.contact_email_code.slice().reverse());
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(decoded)) pressKitRecipient = decoded;
      } catch (_) { pressKitRecipient = ''; }
    }
  }

  function applyCustomPages(pages) {
    if (!Array.isArray(pages)) return;
    $$('.nav-custom, .view-custom').forEach((node) => node.remove());
    const main = document.getElementById('main');
    const nav = $('.primary-nav .nav-tools');
    pages.filter((page) => page && page.publie !== false && /^[a-z0-9-]+$/.test(page.slug || '') && page.titre).forEach((page) => {
      const route = 'page/' + page.slug;
      if (page.menu && nav) nav.insertAdjacentHTML('beforebegin', `<a class="nav-custom" href="#${route}" data-route="${route}">${esc(page.titre)}</a>`);
      const blocks = (page.sections || []).map((block) => {
        const title = block.titre ? `<h2>${esc(block.titre)}</h2>` : '';
        if (block.type === 'texte' || block.type === 'box') {
          const link = block.bouton_texte && /^https?:\/\//i.test(block.bouton_lien || '') ? `<a class="btn btn-solid custom-box-btn" href="${esc(block.bouton_lien)}" target="_blank" rel="noopener">${esc(block.bouton_texte)} →</a>` : '';
          const paragraphs = (block.texte || '').split(/\n\s*\n/).map((part) => `<p>${esc(part).replace(/\n/g, '<br>')}</p>`).join('');
          if (block.encadre === true || block.type === 'box') return `<section class="custom-block custom-box"><div>${title}${paragraphs}</div>${link}</section>`;
          return `<section class="custom-block custom-text">${title}${paragraphs}${link ? `<div class="custom-text-action">${link}</div>` : ''}</section>`;
        }
        if (block.type === 'video') {
          const videoId = youtubeIdFromUrl(block.video_url);
          if (!videoId) return '';
          const videoParagraphs = (block.texte || '').split(/\n\s*\n/).filter((part) => part.trim()).map((part) => `<p>${esc(part).replace(/\n/g, '<br>')}</p>`).join('');
          return `<section class="custom-block custom-video-block">${title}<div class="custom-video-frame"><iframe src="https://www.youtube-nocookie.com/embed/${videoId}" title="${esc(block.titre || tr('Vidéo', 'Video'))}" loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>${videoParagraphs ? `<div class="custom-video-text">${videoParagraphs}</div>` : ''}</section>`;
        }
        if (block.type === 'diaporama' && Array.isArray(block.images) && block.images.length) return `<section class="custom-block custom-slideshow-block">${title}<div class="custom-slideshow" data-slideshow><div class="custom-slides">${block.images.map((src, i) => `<img src="${esc(assetUrl(src))}" alt="${esc(block.legende || block.titre || '')} — ${i + 1}" loading="lazy"${i === 0 ? '' : ' hidden'}>`).join('')}</div><button type="button" class="custom-slide-btn prev" data-slide="-1" aria-label="${tr('Image précédente', 'Previous image')}">‹</button><button type="button" class="custom-slide-btn next" data-slide="1" aria-label="${tr('Image suivante', 'Next image')}">›</button><div class="custom-slide-dots">${block.images.map((_, i) => `<button type="button" data-dot="${i}" aria-label="${tr('Image', 'Image')} ${i + 1}"${i === 0 ? ' class="is-active"' : ''}></button>`).join('')}</div></div>${block.legende ? `<p class="custom-slide-caption">${esc(block.legende)}</p>` : ''}</section>`;
        return '';
      }).join('');
      if (main) main.insertAdjacentHTML('beforeend', `<section class="view view-inner view-custom" data-view="${route}" aria-labelledby="custom-title-${page.slug}" hidden><div class="wrap"><header class="page-head"><div><p class="kicker"><span class="beam" aria-hidden="true"></span>Charade Breeze Bend</p><h1 id="custom-title-${page.slug}">${esc(page.titre)}</h1></div></header><div class="custom-blocks">${blocks}</div><div class="after-grid"><a class="after-link" href="${ROOT || './'}">${tr('Retour à l’accueil', 'Back to home')} <span aria-hidden="true">→</span></a></div></div></section>`);
    });
    views = $$('.view');
    navLinks = $$('.primary-nav a[data-route]');
    $$('[data-slideshow]').forEach((box) => {
      if (box.dataset.ready) return;
      box.dataset.ready = '1';
      const slides = $$('.custom-slides img', box); const dots = $$('[data-dot]', box); let current = 0;
      const show = (index) => { current = (index + slides.length) % slides.length; slides.forEach((slide, i) => { slide.hidden = i !== current; }); dots.forEach((dot, i) => dot.classList.toggle('is-active', i === current)); };
      box.addEventListener('click', (event) => { const button = event.target.closest('button'); if (!button) return; if (button.dataset.slide) show(current + Number(button.dataset.slide)); if (button.dataset.dot !== undefined) show(Number(button.dataset.dot)); });
      if (slides.length > 1) window.setInterval(() => { if (box.offsetParent !== null) show(current + 1); }, 5500);
    });
    if (/^#page\//.test(location.hash)) applyRoute();
  }

  function applyGroupContent(content) {
    if (!content || typeof content !== 'object') return;
    if (aboutTitle && typeof content.titre === 'string') {
      const titleText = aboutTitle.firstChild;
      if (titleText && titleText.nodeType === Node.TEXT_NODE) titleText.textContent = content.titre + ' ';
      else aboutTitle.insertBefore(document.createTextNode(content.titre + ' '), aboutTitle.firstChild);
    }
    if (aboutKicker && typeof content.kicker === 'string') aboutKicker.textContent = content.kicker;
    if (aboutLead && typeof content.accroche === 'string') aboutLead.textContent = content.accroche;
    if (aboutText && typeof content.presentation === 'string') aboutText.textContent = content.presentation;
    if (historyTitle && typeof content.histoire_titre === 'string') historyTitle.textContent = content.histoire_titre;
    if (historyKicker && typeof content.histoire_kicker === 'string') historyKicker.textContent = content.histoire_kicker;
    if (aboutHistory && typeof content.histoire === 'string') aboutHistory.textContent = content.histoire;
    if (aboutHistoryFull && typeof content.histoire_complete === 'string') aboutHistoryFull.textContent = content.histoire_complete.replace(/\r\n/g, '\n').trim();
    if (aboutHistorySignature && typeof content.histoire_signature === 'string' && content.histoire_signature.trim()) aboutHistorySignature.textContent = content.histoire_signature.trim();
    if (membersGrid && Array.isArray(content.membres)) {
      membersGrid.innerHTML = content.membres.map((member, index) => {
        const colorIndex = Number.isInteger(member.couleur) && member.couleur >= 1 && member.couleur <= 6 ? member.couleur : (index % 6) + 1;
        return '<article class="member-card c' + colorIndex + '">' +
          '<div class="member-portrait">' +
            '<img src="' + esc(assetUrl(member.portrait || '')) + '" alt="' + tr('Portrait de ', 'Portrait of ') + esc(member.nom || tr('musicien', 'musician')) + '" loading="lazy" width="560" height="560">' +
          '</div>' +
          '<div class="member-info">' +
            '<span class="member-role">' + esc(member.role || '') + '</span>' +
            '<h3>' + esc(member.nom || '') + '</h3>' +
            '<p>' + esc(member.bio || '') + '</p>' +
          '</div>' +
        '</article>';
      }).join('');
    }
  }

  /* ---------------------------------------------------------------------
     PORTFOLIO ET VISIONNEUSE
     --------------------------------------------------------------------- */
  function renderPortfolio(content) {
    if (!portfolioGrid) return;
    if (!content || !Array.isArray(content.photos)) throw new Error('Format portfolio invalide');
    portfolioPhotos = content.photos.filter((photo) => typeof photo === 'string' && photo.trim()).map((photo) => photo.trim());
    if (portfolioKicker && typeof content.accroche === 'string') portfolioKicker.textContent = content.accroche;
    const portfolioTitle = $('#portfolio-title');
    if (portfolioTitle && typeof content.titre === 'string' && content.titre.trim()) {
      const titleText = portfolioTitle.firstChild;
      if (titleText && titleText.nodeType === Node.TEXT_NODE) titleText.textContent = content.titre.trim() + ' ';
      else portfolioTitle.insertBefore(document.createTextNode(content.titre.trim() + ' '), portfolioTitle.firstChild);
    }
    if (!portfolioPhotos.length) {
      portfolioGrid.innerHTML = '<div class="agenda-empty"><strong>' + tr('Les photos arrivent bientôt.', 'Photos coming soon.') + '</strong><span>' + tr('Le portfolio sera complété prochainement.', 'The gallery will be filled shortly.') + '</span></div>';
      if (portfolioCount) portfolioCount.textContent = '';
      return;
    }
    portfolioGrid.innerHTML = portfolioPhotos.map((photo, index) =>
      '<button class="portfolio-item" type="button" data-index="' + index + '" aria-label="' + tr('Agrandir la photo ', 'Enlarge photo ') + (index + 1) + tr(' sur ', ' of ') + portfolioPhotos.length + '">' +
        '<img src="' + esc(assetUrl(photo)) + '" alt="' + tr('Charade Breeze Bend en concert — photo ', 'Charade Breeze Bend live — photo ') + (index + 1) + '" loading="' + (index < 12 ? 'eager' : 'lazy') + '" decoding="async">' +
      '</button>'
    ).join('');
    if (portfolioCount) portfolioCount.textContent = tr('Cliquez pour agrandir', 'Click to enlarge');
  }

  function showLightboxPhoto(index) {
    if (!portfolioPhotos.length) return;
    lightboxIndex = (index + portfolioPhotos.length) % portfolioPhotos.length;
    lightboxImage.src = assetUrl(portfolioPhotos[lightboxIndex]);
    lightboxImage.alt = tr('Charade Breeze Bend en concert — photo ', 'Charade Breeze Bend live — photo ') + (lightboxIndex + 1);
    lightboxCaption.textContent = pad(lightboxIndex + 1) + ' / ' + pad(portfolioPhotos.length);
  }

  function openLightbox(index) {
    if (!lightbox || !portfolioPhotos.length || typeof lightbox.showModal !== 'function') return;
    showLightboxPhoto(index);
    document.documentElement.classList.add('lightbox-open');
    lightbox.showModal();
  }

  function closeLightbox() {
    if (lightbox && lightbox.open) lightbox.close();
  }

  function closeMobileNav() {
    if (!navToggle || !primaryNav) return;
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', tr('Ouvrir le menu', 'Open menu'));
    primaryNav.classList.remove('is-open');
    header.classList.remove('nav-open');
  }

  function scrollToProgramme() {
    const programme = $('#programme-concert');
    if (programme) programme.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  }

  function updateLangSwitch() {
    if (!langSwitch) return;
    const otherLanguage = IS_EN ? 'fr' : 'en';
    if (currentRoute.startsWith('page/')) {
      langSwitch.href = siteUrl(PATHS[otherLanguage].accueil) + location.hash;
      return;
    }
    const otherRoute = PATHS[otherLanguage][currentRoute] || PATHS[otherLanguage].accueil;
    const suffix = currentRoute === 'concert' && /^#concert\//.test(location.hash) ? location.hash : '';
    langSwitch.href = siteUrl(otherRoute) + suffix;
  }

  async function loadEditableContent() {
    const getJson = async (path) => {
      const response = await fetch(path, { cache: 'no-cache' });
      if (!response.ok) throw new Error(path + ' : ' + response.status);
      return response.json();
    };
    // L’agenda éditable ne contient que les dates à venir ; les archives restent un fichier à part,
    // pour que le formulaire d’administration reste court et lisible.
    const agendaRequest = Promise.all([
      getJson(CONTENT_BASE + 'agenda.json'),
      getJson(CONTENT_BASE + 'agenda-archives.json').catch(() => [])
    ]).then(([upcoming, archives]) => [...upcoming, ...archives]);
    const results = await Promise.allSettled([
      getJson(CONTENT_BASE + 'accueil.json'),
      agendaRequest,
      getJson(CONTENT_BASE + 'groupe.json'),
      getJson(CONTENT_ROOT + 'portfolio.json'),
      getJson(CONTENT_ROOT + 'reglages.json'),
      getJson(CONTENT_ROOT + 'pages.json'),
      getJson(CONTENT_BASE + 'contact.json'),
      getJson(CONTENT_ROOT + 'concert.json'),
      getJson(CONTENT_ROOT + 'intros.json'),
      getJson(CONTENT_ROOT + 'press-kit.json')
    ]);
    // Sur le site local uniquement, afficher les essais enregistrés dans l’administration.
    // Le site public GitHub n’utilise jamais ce stockage du navigateur.
    let localTest = null;
    if (['localhost', '127.0.0.1'].includes(location.hostname)) {
      try { const saved = JSON.parse(localStorage.getItem('cbb-admin-draft-v1') || 'null'); if (saved && saved.version === 1 && saved.state) localTest = saved.state; } catch (_) { localTest = null; }
    }
    const hasLocal = (key) => !!localTest && Object.prototype.hasOwnProperty.call(localTest, key);
    const localOr = (key, fallback) => hasLocal(key) ? localTest[key] : fallback;
    if (localTest || results[0].status === 'fulfilled') applyHomeContent(localOr(IS_EN ? 'accueilEn' : 'accueilFr', results[0].value));
    if (localTest || results[4].status === 'fulfilled') applySiteSettings(localOr('reglages', results[4].value));
    if (localTest || results[5].status === 'fulfilled') applyCustomPages(localOr('pages', results[5].value));
    if (localTest || results[6].status === 'fulfilled') applyContactContent(localOr(IS_EN ? 'contactEn' : 'contactFr', results[6].value));
    if (localTest || results[7].status === 'fulfilled') {
      const concertTitles = localOr('concert', results[7].value);
      if (concertTitles) {
        let chaptersChanged = false;
        chapters.forEach((chapter) => {
          const title = concertTitles.titres && concertTitles.titres[chapter.slug];
          if (typeof title === 'string' && title.trim() && title.trim() !== chapter.title) { chapter.title = title.trim(); chaptersChanged = true; }
          const image = concertTitles.images && concertTitles.images[chapter.slug];
          if (typeof image === 'string' && image.trim() && image.trim() !== chapter.image) { chapter.image = image.trim(); chaptersChanged = true; }
        });
        let fullConcertChanged = false;
        const full = concertTitles.full_concert && typeof concertTitles.full_concert === 'object' ? concertTitles.full_concert : {};
        if (typeof full.image === 'string' && full.image.trim() && full.image.trim() !== fullConcert.image) {
          fullConcert.image = full.image.trim(); fullConcertChanged = true;
        }
        for (const key of ['label_fr', 'label_en']) {
          if (typeof full[key] === 'string' && full[key].trim() !== fullConcert[key]) {
            fullConcert[key] = full[key].trim(); fullConcertChanged = true;
          }
        }
        if (chaptersChanged || fullConcertChanged) buildChapterGrid();
      }
    }
    if (localTest || results[8].status === 'fulfilled') applyPageIntros(localOr('intros', results[8].value));
    if (localTest || results[9].status === 'fulfilled') applyPressKitContent(localOr('pressKit', results[9].value));
    try {
      const localAgenda = [...((IS_EN ? localTest && localTest.agendaEn : localTest && localTest.agendaFr) || []), ...((IS_EN ? localTest && localTest.archivesEn : localTest && localTest.archivesFr) || [])];
      if (hasLocal(IS_EN ? 'agendaEn' : 'agendaFr')) renderAgenda(localAgenda);
      else if (results[1].status === 'fulfilled') renderAgenda(results[1].value);
      else throw new Error(tr('Agenda indisponible', 'Agenda unavailable'));
    } catch (error) {
      console.error(tr('Erreur de chargement de l’agenda', 'Unable to load the tour dates'), error);
      if (agendaList) {
        agendaList.innerHTML = '<div class="agenda-empty"><strong>' + tr('Agenda momentanément indisponible.', 'Tour dates temporarily unavailable.') + '</strong><span>' + tr('Revenez dans quelques instants.', 'Please check back shortly.') + '</span></div>';
      }
    }
    if (localTest || results[2].status === 'fulfilled') applyGroupContent(localOr(IS_EN ? 'groupeEn' : 'groupeFr', results[2].value));
    try {
      if (hasLocal('portfolio')) renderPortfolio(localTest.portfolio);
      else if (results[3].status === 'fulfilled') renderPortfolio(results[3].value);
      else throw new Error(tr('Portfolio indisponible', 'Portfolio unavailable'));
    } catch (error) {
      console.error(tr('Erreur de chargement du portfolio', 'Unable to load the portfolio'), error);
      if (portfolioGrid) portfolioGrid.innerHTML = '<div class="agenda-empty"><strong>' + tr('Portfolio momentanément indisponible.', 'Portfolio temporarily unavailable.') + '</strong><span>' + tr('Revenez dans quelques instants.', 'Please check back shortly.') + '</span></div>';
    }
  }

  /* ---------------------------------------------------------------------
     CONSTRUCTION DU PROGRAMME
     --------------------------------------------------------------------- */
  function buildChapterGrid() {
    const fullConcertLabel = IS_EN ? fullConcert.label_en : fullConcert.label_fr;
    const cards = chapters.map((ch, i) => {
      const colorClass = `c${(i % 6) + 1}`;
      const shineClass = ch.slug.startsWith('shine-on-you-crazy-diamond') ? ' is-shine-on' : '';
      return `
        <a class="chapter-card ${colorClass}${shineClass}" href="#concert/${ch.slug}" data-chapter="${i}"
           aria-label="${tr('Lire le chapitre', 'Play chapter')} ${pad(i + 1)} : ${esc(ch.title)}, ${tr('à', 'at')} ${fmtStart(ch.start)}">
          <span class="card-visual">
            <img src="${esc(assetUrl(ch.image))}" alt="" width="1280" height="720" loading="${i < 6 ? 'eager' : 'lazy'}" decoding="async">
            <span class="card-num">${pad(i + 1)}</span>
            <span class="card-play" aria-hidden="true"><svg viewBox="0 0 16 18"><path d="M1 1.4 15 9 1 16.6Z" fill="currentColor"/></svg></span>
          </span>
          <span class="card-body">
            <span class="card-title">${esc(ch.title)}</span>
            <span class="card-meta"><span>${fmtStart(ch.start)}</span><span class="duration">${fmtDuration(ch.end - ch.start)}</span></span>
          </span>
        </a>`;
    }).join('');

    const startCard = `
      <a class="chapter-card c6" href="#concert/intro" aria-label="${tr('Lire tout le concert depuis le début', 'Play the full concert from the beginning')}">
        <span class="card-visual">
          <img src="${esc(assetUrl(fullConcert.image))}" alt="" width="1280" height="720" loading="lazy" decoding="async">
          <span class="card-play" aria-hidden="true"><svg viewBox="0 0 16 18"><path d="M1 1.4 15 9 1 16.6Z" fill="currentColor"/></svg></span>
        </span>
        <span class="card-body">
          <span class="card-title">${tr('Tout le concert', 'The full concert')}</span>
          <span class="card-meta">${fullConcertLabel ? `<span>${esc(fullConcertLabel)}</span>` : ''}<span class="duration">${fmtStart(duration)}</span></span>
        </span>
      </a>`;

    grid.innerHTML = cards + startCard;
  }

  function buildTicks() {
    ticks.innerHTML = chapters.map((ch, i) =>
      `<span class="tick" style="left:${(ch.start / duration * 100).toFixed(4)}%;background:${ACCENTS[i % 6]}"></span>`
    ).join('');
  }

  /* ---------------------------------------------------------------------
     ROUTAGE PAR ADRESSES NATURELLES (/sur-scene/, /agenda/, /en/on-stage/…)
     Les anciennes adresses avec # sont encore reconnues puis redirigées.
     --------------------------------------------------------------------- */
  function getLegacyHashTarget() {
    const raw = location.hash.replace(/^#\/?/, '');
    if (!raw || raw.startsWith('page/')) return null;
    if (raw === 'chapitres' || raw === 'chapitres/') return { route: 'concert', chapter: null };
    const parts = raw.split('/');
    const route = decodeURIComponent(parts[0]);
    if (!ROUTES.includes(route)) return null;
    let chapter = null;
    if (route === 'concert' && parts[1]) {
      const slug = decodeURIComponent(parts[1]).toLowerCase();
      const idx = chapters.findIndex((item) => item.slug === slug);
      if (idx !== -1) chapter = idx;
    }
    return { route, chapter };
  }

  function redirectLegacyHashIfNeeded() {
    const legacy = getLegacyHashTarget();
    if (!legacy) return false;
    const legacyHash = legacy.route === 'concert' && legacy.chapter !== null
      ? '#concert/' + chapters[legacy.chapter].slug
      : '';
    if (legacy.route === PAGE) {
      if (!legacyHash && window.history.replaceState) {
        window.history.replaceState(null, '', location.pathname + location.search);
      }
      return false;
    }
    const language = IS_EN ? 'en' : 'fr';
    window.location.replace(siteUrl(PATHS[language][legacy.route] || '') + legacyHash);
    return true;
  }

  function parseRoute() {
    let route = PAGE;
    let chapter = null;
    if (/^#page\//.test(location.hash)) {
      const parts = location.hash.replace(/^#\/?/, '').split('/');
      route = 'page/' + decodeURIComponent(parts[1] || '').toLowerCase();
    } else if (route === 'concert') {
      const raw = location.hash.replace(/^#\/?/, '');
      if (raw.startsWith('concert/')) {
        const slug = decodeURIComponent(raw.split('/')[1] || '').toLowerCase();
        const idx = chapters.findIndex((item) => item.slug === slug);
        if (idx !== -1) chapter = idx;
      }
    }
    return { route, chapter };
  }

  function syncAmbient() {
    if (!ambient) return;
    if (reducedMotion) { ambient.pause(); return; }
    if (currentRoute === 'accueil') ambientStarted = true;
    if (!ambientStarted) { ambient.pause(); return; }
    const attempt = ambient.play();
    if (attempt && typeof attempt.catch === 'function') attempt.catch(() => {});
  }

  function applyRoute() {
    const parsed = parseRoute();
    const previousRoute = currentRoute;
    currentRoute = parsed.route;
    body.dataset.view = currentRoute;

    views.forEach((view) => {
      const active = view.dataset.view === currentRoute;
      // La vidéo d’accueil reste dans un calque rendu et continue de tourner
      // pendant que le visiteur consulte une autre page du site.
      const parked = view.dataset.view === 'accueil' && !active && !!ambient && !reducedMotion && ambientStarted;
      view.hidden = !active && !parked;
      view.classList.toggle('is-away', parked);
      view.inert = parked;
      if (parked) view.setAttribute('aria-hidden', 'true');
      else view.removeAttribute('aria-hidden');
    });
    navLinks.forEach((link) => {
      const active = link.dataset.route === currentRoute;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    header.classList.toggle('is-solid', currentRoute !== 'accueil' || window.scrollY > 18);
    closeLightbox();
    closeMobileNav();

    syncAmbient();

    if (currentRoute === 'concert') {
      ensurePlayer();
      if (parsed.chapter !== null) startAt(parsed.chapter, true);
    } else {
      if (ytReady && ytPlayer && typeof ytPlayer.pauseVideo === 'function') {
        try { ytPlayer.pauseVideo(); } catch (_) { /* le lecteur n'est pas encore prêt */ }
      }
      if (document.fullscreenElement === shell && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }

    window.scrollTo(0, 0);
    updateLangSwitch();
  }

  /* ---------------------------------------------------------------------
     LECTEUR YOUTUBE
     --------------------------------------------------------------------- */
  let apiPromise = null;

  function loadYouTubeApi() {
    if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (apiPromise) return apiPromise;
    apiPromise = new Promise((resolve, reject) => {
      const previousCallback = window.onYouTubeIframeAPIReady;
      let settled = false;
      const timer = window.setTimeout(() => {
        if (!settled) { settled = true; reject(new Error(tr('YouTube ne répond pas.', 'YouTube is not responding.'))); }
      }, 20000);

      window.onYouTubeIframeAPIReady = function () {
        if (typeof previousCallback === 'function') previousCallback();
        if (!settled) { settled = true; window.clearTimeout(timer); resolve(window.YT); }
      };

      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        if (!settled) { settled = true; window.clearTimeout(timer); reject(new Error(tr('API YouTube inaccessible.', 'YouTube API unavailable.'))); }
      };
      document.head.appendChild(script);
    });
    return apiPromise;
  }

  function showStatus(message) {
    status.hidden = false;
    statusText.textContent = message;
  }

  function showPlayerError() {
    shell.classList.add('is-error');
    shell.classList.remove('is-playing');
    status.hidden = false;
    status.innerHTML =
      '<strong style="color:#fff;font-weight:700">' + tr('La lecture intégrée est indisponible pour le moment.', 'Embedded playback is currently unavailable.') + '</strong>' +
      '<span><a href="' + YT_URL + '" target="_blank" rel="noopener">' + tr('Ouvrir le concert sur YouTube →', 'Open the concert on YouTube →') + '</a></span>';
  }

  function ensurePlayer() {
    if (ytPlayer || playerRequested) return;
    playerRequested = true;
    if (!status.hidden) showStatus(tr('Chargement du concert…', 'Loading the concert…'));

    loadYouTubeApi().then(() => {
      const playerVars = {
        autoplay: (pendingStart !== null || pendingPlay) ? 1 : 0,
        controls: 0,
        disablekb: 1,
        enablejsapi: 1,
        fs: 0,
        iv_load_policy: 3,
        playsinline: 1,
        modestbranding: 1,
        rel: 0
      };
      if (/^https?:/.test(location.protocol)) playerVars.origin = location.origin;

      ytPlayer = new YT.Player('yt-player', {
        width: '1280',
        height: '720',
        videoId: data.videoId,
        playerVars,
        events: {
          onReady: handlePlayerReady,
          onStateChange: handlePlayerStateChange,
          onError: showPlayerError
        }
      });
    }).catch(showPlayerError);
  }

  function handlePlayerReady() {
    ytReady = true;
    status.hidden = true;

    if (pendingStart !== null) {
      const target = pendingStart;
      pendingStart = null;
      pendingPlay = false;
      startAt(target, true);
    } else if (pendingPlay) {
      pendingPlay = false;
      try { ytPlayer.playVideo(); } catch (_) {}
    } else {
      updateTransport(ytPlayer.getCurrentTime() || 0, false);
    }
  }

  function handlePlayerStateChange(event) {
    const state = event.data;
    const playing = state === 1 || state === 3;
    shell.classList.toggle('is-playing', playing);
    playToggle.setAttribute('aria-label', playing ? tr('Mettre en pause', 'Pause') : tr('Lire', 'Play'));
    videoToggle.setAttribute('aria-label', playing ? tr('Mettre en pause', 'Pause') : tr('Lire le concert', 'Play the concert'));
    if (state === 1) status.hidden = true;
  }

  function startAt(index, autoplay) {
    if (index < 0 || index >= chapters.length) return;
    currentChapterIndex = index;
    const ch = chapters[index];
    updateNowPlaying(index);
    syncHashToChapter(index);
    updateTransport(ch.start, true);

    if (!ytReady) {
      pendingStart = index;
      pendingPlay = Boolean(autoplay);
      ensurePlayer();
      return;
    }

    ignoreChapterSyncUntil = performance.now() + 1100;
    try {
      ytPlayer.seekTo(ch.start, true);
      if (autoplay) ytPlayer.playVideo();
    } catch (_) {}
  }

  function togglePlay() {
    if (!ytReady) {
      pendingPlay = true;
      ensurePlayer();
      return;
    }
    try {
      const state = ytPlayer.getPlayerState();
      if (state === 1 || state === 3) {
        ytPlayer.pauseVideo();
      } else {
        if (state === 0) ytPlayer.seekTo(0, true);
        ytPlayer.playVideo();
      }
    } catch (_) {}
  }

  function previousChapter() {
    if (!ytReady) return;
    let t = 0;
    try { t = ytPlayer.getCurrentTime() || 0; } catch (_) {}
    const idx = chapterForTime(t);
    if (t - chapters[idx].start > 4) startAt(idx, true);
    else if (idx > 0) startAt(idx - 1, true);
  }

  function nextChapter() {
    if (!ytReady) return;
    let t = 0;
    try { t = ytPlayer.getCurrentTime() || 0; } catch (_) {}
    const idx = chapterForTime(t);
    if (idx < chapters.length - 1) startAt(idx + 1, true);
  }

  function toggleMute() {
    if (!ytReady) return;
    try {
      const muted = ytPlayer.isMuted();
      if (muted) ytPlayer.unMute();
      else ytPlayer.mute();
      muteBtn.classList.toggle('is-muted', !muted);
      muteBtn.setAttribute('aria-pressed', String(!muted));
      muteBtn.setAttribute('aria-label', !muted ? tr('Rétablir le son', 'Unmute') : tr('Couper le son', 'Mute'));
      muteBtn.title = !muted ? tr('Rétablir le son (M)', 'Unmute (M)') : tr('Couper le son (M)', 'Mute (M)');
    } catch (_) {}
  }

  function toggleFullscreen() {
    if (!document.fullscreenEnabled) return;
    if (document.fullscreenElement === shell) document.exitFullscreen().catch(() => {});
    else shell.requestFullscreen().catch(() => {});
  }

  /* ---------------------------------------------------------------------
     INTERFACE DU LECTEUR
     --------------------------------------------------------------------- */
  function updateNowPlaying(index) {
    const ch = chapters[index];
    nowIndex.textContent = pad(index + 1);
    nowIndex.className = 'now-index c' + ((index % 6) + 1);
    nowTitle.textContent = ch.title;
    nextBtn.disabled = index === chapters.length - 1;
    if (nextLink && nextTitle) {
      const eyebrow = nextLink.querySelector('.jump-eyebrow');
      if (index < chapters.length - 1) {
        nextLink.href = '#concert/' + chapters[index + 1].slug;
        nextLink.dataset.action = '';
        nextLink.setAttribute('aria-label', tr('Chapitre suivant : ', 'Next chapter: ') + chapters[index + 1].title);
        if (eyebrow) eyebrow.textContent = tr('Chapitre suivant', 'Next chapter');
        nextTitle.textContent = chapters[index + 1].title + ' →';
      } else {
        nextLink.href = '#concert';
        nextLink.dataset.action = 'scroll-programme';
        nextLink.setAttribute('aria-label', tr('Fin du concert — retour au programme', 'End of the concert — back to the programme'));
        if (eyebrow) eyebrow.textContent = tr('Fin du concert', 'End of the concert');
        nextTitle.textContent = tr('Retour au programme →', 'Back to the programme →');
      }
    }
  }

  function updateTransport(t, forceSeekValue) {
    const safe = Math.min(duration, Math.max(0, Number(t) || 0));
    fill.style.width = (safe / duration * 100).toFixed(3) + '%';
    if (forceSeekValue || !scrubbing) seek.value = String(Math.round(safe));
    timeDisplay.innerHTML = fmtStart(safe) + ' <i>/</i> ' + fmtStart(duration);
  }

  function updateChapterFromTime(t) {
    const idx = chapterForTime(t);
    if (idx !== currentChapterIndex) {
      currentChapterIndex = idx;
      updateNowPlaying(idx);
      syncHashToChapter(idx);
    }
  }

  function syncHashToChapter(index) {
    if (currentRoute !== 'concert' || !window.history.replaceState) return;
    const target = '#concert/' + chapters[index].slug;
    if (location.hash !== target) {
      window.history.replaceState(null, '', target);
      updateLangSwitch();
    }
  }

  /* ---------------------------------------------------------------------
     ÉVÉNEMENTS
     --------------------------------------------------------------------- */
  window.addEventListener('hashchange', () => { if (!redirectLegacyHashIfNeeded()) applyRoute(); });
  window.addEventListener('scroll', () => {
    if (currentRoute === 'accueil') header.classList.toggle('is-solid', window.scrollY > 18);
  }, { passive: true });

  playToggle.addEventListener('click', togglePlay);
  videoToggle.addEventListener('click', togglePlay);
  prevBtn.addEventListener('click', previousChapter);
  nextBtn.addEventListener('click', nextChapter);
  muteBtn.addEventListener('click', toggleMute);
  fullBtn.addEventListener('click', toggleFullscreen);

  seek.addEventListener('input', () => {
    scrubbing = true;
    const value = Number(seek.value);
    fill.style.width = (value / duration * 100).toFixed(3) + '%';
    timeDisplay.innerHTML = fmtStart(value) + ' <i>/</i> ' + fmtStart(duration);
    updateChapterFromTime(value);
  });
  seek.addEventListener('change', () => {
    scrubbing = false;
    ignoreChapterSyncUntil = performance.now() + 650;
    if (ytReady) {
      try { ytPlayer.seekTo(Number(seek.value), true); } catch (_) {}
    }
  });

  document.addEventListener('fullscreenchange', () => {
    const isFullscreen = document.fullscreenElement === shell;
    fullBtn.setAttribute('aria-label', isFullscreen ? tr('Quitter le plein écran', 'Exit full screen') : tr('Plein écran', 'Full screen'));
    fullBtn.title = isFullscreen ? tr('Quitter le plein écran (F)', 'Exit full screen (F)') : tr('Plein écran (F)', 'Full screen (F)');
  });

  document.addEventListener('keydown', (event) => {
    if (currentRoute !== 'concert' || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const tag = document.activeElement ? document.activeElement.tagName : '';
    const interactive = tag === 'BUTTON' || tag === 'A' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (event.code === 'Space') {
      if (interactive) return;
      event.preventDefault();
      togglePlay();
    } else if (event.key === 'ArrowLeft') {
      if (tag === 'INPUT') return;
      event.preventDefault();
      previousChapter();
    } else if (event.key === 'ArrowRight') {
      if (tag === 'INPUT') return;
      event.preventDefault();
      nextChapter();
    } else if (event.key.toLowerCase() === 'm') {
      toggleMute();
    } else if (event.key.toLowerCase() === 'f') {
      toggleFullscreen();
    }
  });

  /* Menu mobile */
  if (navToggle && primaryNav) {
    navToggle.addEventListener('click', () => {
      const isOpen = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', String(!isOpen));
      navToggle.setAttribute('aria-label', isOpen ? tr('Ouvrir le menu', 'Open menu') : tr('Fermer le menu', 'Close menu'));
      primaryNav.classList.toggle('is-open', !isOpen);
      header.classList.toggle('nav-open', !isOpen);
    });
    document.addEventListener('click', (event) => {
      if (primaryNav.classList.contains('is-open') && !header.contains(event.target)) closeMobileNav();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && primaryNav.classList.contains('is-open')) closeMobileNav();
    });
  }

  /* Programme intégré : les deux liens défilent dans la même page. */
  const chapterPrevLink = $('#chapter-prev-link');
  const programmeLink = $('#player-programme-link');
  if (programmeLink) {
    programmeLink.addEventListener('click', (event) => {
      event.preventDefault();
      scrollToProgramme();
    });
  }
  if (chapterPrevLink) {
    chapterPrevLink.addEventListener('click', (event) => {
      event.preventDefault();
      scrollToProgramme();
    });
  }
  if (nextLink) {
    nextLink.addEventListener('click', (event) => {
      if (nextLink.dataset.action !== 'scroll-programme') return;
      event.preventDefault();
      scrollToProgramme();
    });
  }

  /* Portfolio : galerie et visionneuse plein écran. */
  if (portfolioGrid) {
    portfolioGrid.addEventListener('click', (event) => {
      const item = event.target.closest('.portfolio-item');
      if (item) openLightbox(Number(item.dataset.index));
    });
  }
  if (lightbox) {
    const closeButton = $('#lightbox-close');
    const prevPhoto = $('#lightbox-prev');
    const nextPhoto = $('#lightbox-next');
    if (closeButton) closeButton.addEventListener('click', closeLightbox);
    if (prevPhoto) prevPhoto.addEventListener('click', () => showLightboxPhoto(lightboxIndex - 1));
    if (nextPhoto) nextPhoto.addEventListener('click', () => showLightboxPhoto(lightboxIndex + 1));
    lightbox.addEventListener('click', (event) => {
      if (event.target === lightbox) closeLightbox();
    });
    lightbox.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') { event.preventDefault(); showLightboxPhoto(lightboxIndex - 1); }
      if (event.key === 'ArrowRight') { event.preventDefault(); showLightboxPhoto(lightboxIndex + 1); }
    });
    lightbox.addEventListener('close', () => document.documentElement.classList.remove('lightbox-open'));
  }

  /* Contact local : l’adresse est reconstituée puis copiée dans le presse-papiers. Aucun service extérieur. */
  const contactCopyButton = $('#contact-copy-button');
  if (contactCopyButton) {
    let copyResetTimer = null;
    contactCopyButton.addEventListener('click', async () => {
      const label = $('#contact-copy-label'); const statusEl = $('#contact-copy-status');
      const setStatus = (message, kind) => { if (!statusEl) return; statusEl.textContent = message; statusEl.classList.toggle('is-success', kind === 'success'); statusEl.classList.toggle('is-error', kind === 'error'); };
      if (!contactRecipient) { setStatus(tr('Le contact par email n’est pas encore configuré.', 'Email contact is not configured yet.'), 'error'); return; }
      let copied = false;
      try { await navigator.clipboard.writeText(contactRecipient); copied = true; } catch (error) { console.warn('Copie directe impossible, essai de secours :', error); }
      if (!copied) {
        try {
          const temporary = document.createElement('textarea'); temporary.value = contactRecipient; temporary.setAttribute('readonly', ''); temporary.style.position = 'fixed'; temporary.style.left = '-9999px'; document.body.appendChild(temporary); temporary.select(); copied = document.execCommand('copy'); temporary.remove();
        } catch (error) { console.warn('Copie de secours impossible :', error); }
      }
      if (copied) {
        label.textContent = contactCopy.succes; contactCopyButton.classList.add('is-copied');
        setStatus(tr('Adresse copiée. Collez-la dans votre messagerie pour écrire au groupe.', 'Address copied. Paste it into your email app to write to the band.'), 'success');
        if (copyResetTimer) window.clearTimeout(copyResetTimer);
        copyResetTimer = window.setTimeout(() => { label.textContent = contactCopy.bouton; contactCopyButton.classList.remove('is-copied'); setStatus('', ''); }, 3200);
      } else {
        setStatus(contactCopy.erreur + ' ' + contactRecipient, 'error');
      }
    });
  }

  /* Press kit : même principe de copie pour l’adresse dédiée aux professionnels,
     ou à défaut pour l’adresse générale du groupe. */
  const pressContactButton = $('#press-contact-button');
  if (pressContactButton) {
    let pressResetTimer = null;
    pressContactButton.addEventListener('click', async () => {
      const labelEl = $('#press-contact-button-label');
      const statusEl = $('#press-contact-status');
      const setStatus = (message, kind) => {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.classList.toggle('is-success', kind === 'success');
        statusEl.classList.toggle('is-error', kind === 'error');
      };
      const recipient = pressKitRecipient || contactRecipient;
      if (!recipient) {
        setStatus(tr('L’adresse de contact n’est pas encore renseignée.', 'The contact address is not available yet.'), 'error');
        return;
      }
      let copied = false;
      try { await navigator.clipboard.writeText(recipient); copied = true; } catch (error) { console.warn('Copie directe impossible, essai de secours :', error); }
      if (!copied) {
        try {
          const temporary = document.createElement('textarea');
          temporary.value = recipient;
          temporary.setAttribute('readonly', '');
          temporary.style.position = 'fixed';
          temporary.style.left = '-9999px';
          document.body.appendChild(temporary);
          temporary.select();
          copied = document.execCommand('copy');
          temporary.remove();
        } catch (error) { console.warn('Copie de secours impossible :', error); }
      }
      if (copied) {
        if (labelEl) labelEl.textContent = tr('Adresse copiée !', 'Address copied!');
        pressContactButton.classList.add('is-copied');
        setStatus(tr('Adresse copiée. Collez-la dans votre messagerie pour écrire au groupe.', 'Address copied. Paste it into your email app to write to the band.'), 'success');
        if (pressResetTimer) window.clearTimeout(pressResetTimer);
        pressResetTimer = window.setTimeout(() => {
          if (labelEl) labelEl.textContent = pressKitButtonLabel;
          pressContactButton.classList.remove('is-copied');
          setStatus('', '');
        }, 3200);
      } else {
        setStatus(tr('La copie automatique n’a pas fonctionné. Voici l’adresse à recopier : ', 'Automatic copying failed. Here is the address to copy: ') + recipient, 'error');
      }
    });
  }

  window.setInterval(() => {
    if (currentRoute !== 'concert' || !ytReady) return;
    let t = 0;
    try { t = ytPlayer.getCurrentTime() || 0; } catch (_) { return; }
    if (!scrubbing) updateTransport(t, false);
    if (performance.now() > ignoreChapterSyncUntil) updateChapterFromTime(t);
  }, 250);

  /* ---------------------------------------------------------------------
     DÉMARRAGE
     --------------------------------------------------------------------- */
  buildChapterGrid();
  buildTicks();
  loadEditableContent();
  if (!document.fullscreenEnabled) fullBtn.hidden = true;
  if (reducedMotion && ambient) {
    ambient.removeAttribute('autoplay');
    ambient.pause();
  }
  if (ambient && !reducedMotion) {
    ambient.addEventListener('pause', () => { if (!document.hidden) syncAmbient(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) syncAmbient(); });
    window.addEventListener('pageshow', (event) => {
      // Au retour via l’historique mobile, la page peut être restaurée depuis le cache
      // avec un décodeur vidéo figé : recharger la source puis relancer la lecture.
      if (event.persisted) ambient.load();
      syncAmbient();
    });
  }
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (!redirectLegacyHashIfNeeded()) applyRoute();
})();
