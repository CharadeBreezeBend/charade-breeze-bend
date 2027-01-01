/* Administration maison Charade Breeze Bend — GitHub Contents + Git Data API, sans dépendance. */
(() => {
  'use strict';

  const OWNER = 'CharadeBreezeBend';
  const REPO = 'charade-breeze-bend';
  const BRANCH = 'main';
  const API_ROOT = 'https://api.github.com';
  const API = `${API_ROOT}/repos/${OWNER}/${REPO}`;
  const TOKEN_KEY = 'cbb-admin-token-v1';
  const DRAFT_KEY = 'cbb-admin-draft-v1';
  const LOCAL_DRAFT = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const SAVE_LABEL = LOCAL_DRAFT ? 'Enregistrer et voir en local' : 'Enregistrer et publier';
  const PUBLIC_URL = 'https://charadebreezebend.github.io/charade-breeze-bend/';
  const FILES = {
    agendaFr: 'content/agenda.json',
    agendaEn: 'content/en/agenda.json',
    archivesFr: 'content/agenda-archives.json',
    archivesEn: 'content/en/agenda-archives.json',
    accueilFr: 'content/accueil.json',
    accueilEn: 'content/en/accueil.json',
    groupeFr: 'content/groupe.json',
    groupeEn: 'content/en/groupe.json',
    portfolio: 'content/portfolio.json',
    reglages: 'content/reglages.json',
    legalFr: 'content/legal-fr.json',
    legalEn: 'content/legal-en.json',
    pages: 'content/pages.json',
    contactFr: 'content/contact.json',
    contactEn: 'content/en/contact.json',
    concert: 'content/concert.json',
    intros: 'content/intros.json',
    pressKit: 'content/press-kit.json'
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

  let token = '';
  let githubUser = null;
  let state = null;
  let section = 'agenda';
  let lang = 'fr';
  let dirty = false;
  let modalDirty = false;
  let saving = false;
  let pendingLogos = { accueil: null, entete: null };
  let pendingPortraits = new Map();
  let pendingConcertThumbs = new Map();
  let pendingFullConcertThumb = null;
  let memberSeq = 0;
  let pageDraft = null;
  let editingPageIndex = null;
  let portfolioDraft = null;
  let contactNetworkSeq = 0;
  const MEMBER_COLOR_NAMES = ['', 'rouge', 'orange', 'jaune', 'vert', 'cyan', 'violet'];

  const authScreen = $('#auth-screen');
  const appShell = $('#admin-shell');
  const viewRoot = $('#view-root');
  const modalRoot = $('#modal-root');
  const toastRoot = $('#toast-root');
  const pageTitle = $('#page-title');
  const pageEyebrow = $('#page-eyebrow');
  const pageSub = $('#page-sub');
  const langSwitch = $('#lang-switch');

  /* ------------------------------------------------------------------ */
  /* GitHub                                                              */
  /* ------------------------------------------------------------------ */

  async function github(path, options = {}) {
    return githubUrl(API + path, options);
  }

  async function githubUrl(url, { method = 'GET', body } = {}) {
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    };
    if (body) headers['Content-Type'] = 'application/json';
    const response = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
    let payload = null;
    const text = await response.text();
    if (text) { try { payload = JSON.parse(text); } catch { payload = null; } }
    if (!response.ok) {
      const error = new Error(payload && payload.message ? payload.message : `GitHub a répondu ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return payload;
  }

  function decodeBase64Utf8(content) {
    const binary = atob(content.replace(/\s/g, ''));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder('utf-8').decode(bytes);
  }

  function encodeBase64Utf8(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    return btoa(binary);
  }

  async function loadAll() {
    const entries = await Promise.all(Object.entries(FILES).map(async ([key, path]) => {
      const payload = await github(`/contents/${path}?ref=${BRANCH}&t=${Date.now()}`, { method: 'GET' });
      return [key, JSON.parse(decodeBase64Utf8(payload.content))];
    }));
    state = Object.fromEntries(entries);
  }

  async function loadLocalDraft() {
    const entries = await Promise.all(Object.entries(FILES).map(async ([key, path]) => {
      const response = await fetch(`../${path}?t=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) throw new Error('Fichier local introuvable : ' + path);
      return [key, await response.json()];
    }));
    state = Object.fromEntries(entries);
    const baseState = state;
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      if (saved && saved.version === 1 && saved.state) {
        state = { ...baseState, ...saved.state };
        state.accueilFr = { ...baseState.accueilFr, ...state.accueilFr };
        state.accueilEn = { ...baseState.accueilEn, ...state.accueilEn };
        state.reglages = { ...baseState.reglages, ...state.reglages };
        state.contactFr = { ...baseState.contactFr, ...state.contactFr };
        state.contactEn = { ...baseState.contactEn, ...state.contactEn };
        state.intros = { ...baseState.intros, ...state.intros, concert: { ...baseState.intros.concert, ...((state.intros && state.intros.concert) || {}) } };
        state.concert = { ...baseState.concert, ...state.concert, titres: { ...baseState.concert.titres, ...((state.concert && state.concert.titres) || {}) }, images: { ...baseState.concert.images, ...((state.concert && state.concert.images) || {}) } };
        state.pressKit = { ...baseState.pressKit, ...state.pressKit };
      }
    } catch (error) {
      console.warn('Essai local illisible, retour aux fichiers du site.');
    }
  }

  async function commitFiles(updates, message) {
    if (LOCAL_DRAFT) {
      const draft = { ...state };
      for (const update of updates) {
        const key = Object.keys(FILES).find((name) => FILES[name] === update.path);
        if (!key) throw new Error('Fichier inconnu dans le brouillon local : ' + update.path);
        draft[key] = update.data;
      }
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ version: 1, savedAt: new Date().toISOString(), state: draft }));
      } catch (error) {
        if (error && error.name === 'QuotaExceededError') throw new Error('La mémoire du navigateur est pleine. Retirez quelques photos ajoutées ou cliquez sur « Supprimer les tests » avant de réessayer.');
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 280));
      return 'local-draft';
    }
    const ref = await github(`/git/ref/heads/${BRANCH}`);
    const baseCommit = await github(`/git/commits/${ref.object.sha}`);
    const tree = [];
    for (const update of updates) {
      const content = update.rawBase64 || encodeBase64Utf8(JSON.stringify(update.data, null, 2) + '\n');
      const blob = await github('/git/blobs', { method: 'POST', body: { content, encoding: 'base64' } });
      tree.push({ path: update.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    const newTree = await github('/git/trees', { method: 'POST', body: { base_tree: baseCommit.tree.sha, tree } });
    const commit = await github('/git/commits', { method: 'POST', body: { message, tree: newTree.sha, parents: [ref.object.sha] } });
    try {
      await github(`/git/refs/heads/${BRANCH}`, { method: 'PATCH', body: { sha: commit.sha, force: false } });
    } catch (error) {
      error.message = 'Le dépôt a été modifié pendant votre saisie. Rechargez la page puis recommencez : ' + error.message;
      throw error;
    }
    return commit.sha;
  }

  function readableError(error) {
    if (error && error.status === 401) return 'La clé GitHub n’est plus valide ou a expiré. Déconnectez-vous puis reconnectez-vous avec une nouvelle clé.';
    if (error && error.status === 403) return 'GitHub refuse cette action. Vérifiez que la clé a bien la permission « Contents : Read and write » sur ce dépôt.';
    return (error && error.message) ? error.message : 'Une erreur inattendue est survenue.';
  }

  /* ------------------------------------------------------------------ */
  /* Connexion                                                           */
  /* ------------------------------------------------------------------ */

  function showLoginError(message) {
    const box = $('#login-error');
    box.textContent = message;
    box.hidden = !message;
  }

  async function connect(candidateToken, quiet = false) {
    const submit = $('#login-submit');
    token = (candidateToken || '').trim();
    if (!token) { showLoginError('Collez d’abord votre clé GitHub.'); if (!quiet) $('#token-input').focus(); return; }
    if (!quiet) busyButton(submit, true, 'Vérification…');
    if (!quiet) showLoginError('');
    try {
      const user = await githubUrl(API_ROOT + '/user');
      await github('');
      await loadAll();
      githubUser = user.login;
      localStorage.setItem(TOKEN_KEY, token);
      authScreen.hidden = true;
      appShell.hidden = false;
      $('#github-login').textContent = githubUser;
      closeModal(true);
      section = 'agenda';
      lang = 'fr';
      dirty = false;
      render();
      try {
        const moved = await autoArchivePassed();
        if (moved) {
          render();
          toast(moved === 1 ? 'Une date passée a été déplacée automatiquement dans les archives.' : `${moved} dates passées ont été déplacées automatiquement dans les archives.`);
        }
      } catch (archiveError) {
        console.warn('Archivage automatique différé :', archiveError);
      }
    } catch (error) {
      token = '';
      if (!quiet) localStorage.removeItem(TOKEN_KEY);
      authScreen.hidden = false;
      appShell.hidden = true;
      showLoginError(error.status === 404 ? 'Ce dépôt GitHub n’est pas accessible avec cette clé.' : readableError(error));
    } finally {
      if (!quiet) busyButton(submit, false);
    }
  }

  function logout() {
    if (LOCAL_DRAFT) {
      if (confirm('Supprimer tous les tests locaux et revenir au contenu d’origine ?')) {
        localStorage.removeItem(DRAFT_KEY);
        window.location.reload();
      }
      return;
    }
    localStorage.removeItem(TOKEN_KEY);
    token = '';
    githubUser = null;
    state = null;
    dirty = false;
    window.location.reload();
  }

  /* ------------------------------------------------------------------ */
  /* Utilitaires                                                         */
  /* ------------------------------------------------------------------ */

  function toast(message, type = 'success') {
    const node = document.createElement('div');
    node.className = `toast is-${type}`;
    node.innerHTML = `<span class="toast-icon" aria-hidden="true">${type === 'error' ? '!' : '✓'}</span><span>${esc(message)}</span>`;
    toastRoot.appendChild(node);
    setTimeout(() => node.remove(), type === 'error' ? 8000 : 5200);
  }

  function busyButton(button, busy, label = 'Enregistrement…') {
    if (!button) return;
    if (busy) {
      if (!button.dataset.original) button.dataset.original = button.innerHTML;
      button.disabled = true;
      button.innerHTML = `<span class="spinner" aria-hidden="true"></span> ${esc(label)}`;
    } else {
      button.disabled = false;
      if (button.dataset.original) button.innerHTML = button.dataset.original;
    }
  }

  function markDirty(value = true) {
    dirty = value;
    const banner = $('#page-status');
    banner.hidden = !dirty;
    banner.textContent = LOCAL_DRAFT ? 'Modifications non enregistrées dans l’essai local.' : 'Modifications non enregistrées. Elles ne seront publiques qu’après « Enregistrer et publier ».';
  }

  function isoDateObject(iso) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!match) return null;
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
    if (date.getUTCFullYear() !== Number(match[1]) || date.getUTCMonth() !== Number(match[2]) - 1 || date.getUTCDate() !== Number(match[3])) return null;
    return date;
  }

  function dateParts(iso) {
    const date = isoDateObject(iso);
    if (!date) return { day: '--', month: '', year: '', weekday: '', long: iso || 'Date inconnue' };
    const month = new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' }).format(date).replace('.', '');
    const weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: 'UTC' }).format(date);
    const long = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
    return { day: String(date.getUTCDate()).padStart(2, '0'), month, year: String(date.getUTCFullYear()), weekday, long };
  }

  function todayIso() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  function valuesFromForm(form) {
    return Object.fromEntries(new FormData(form).entries());
  }

  /* ------------------------------------------------------------------ */
  /* Agenda et archives                                                  */
  /* ------------------------------------------------------------------ */

  function pairArrays(scope) {
    return scope === 'agenda'
      ? { fr: state.agendaFr, en: state.agendaEn }
      : { fr: state.archivesFr, en: state.archivesEn };
  }

  function getPairs(scope) {
    const { fr, en } = pairArrays(scope);
    const present = (entry) => entry && typeof entry === 'object' && Object.keys(entry).length > 0;
    const pairs = Array.from({ length: Math.max(fr.length, en.length) }, (_, i) => ({ fr: present(fr[i]) ? { ...fr[i] } : null, en: present(en[i]) ? { ...en[i] } : null }));
    return sortPairsByDate(scope, pairs);
  }

  function sortPairsByDate(scope, pairs) {
    return pairs.slice().sort((a, b) => {
      const da = (a.fr && a.fr.date) || (a.en && a.en.date) || '';
      const db = (b.fr && b.fr.date) || (b.en && b.en.date) || '';
      if (!da && db) return 1;
      if (da && !db) return -1;
      const byDate = scope === 'agenda' ? da.localeCompare(db) : db.localeCompare(da);
      return byDate || ((a.fr && a.fr.salle) || '').localeCompare((b.fr && b.fr.salle) || '');
    });
  }

  function splitPairs(scope, pairs) {
    const sorted = sortPairsByDate(scope, pairs);
    return { fr: sorted.map((pair) => pair.fr || null), en: sorted.map((pair) => pair.en || null) };
  }

  function eventFromForm(values, base) {
    const entry = { ...base, date: values.date, salle: values.salle.trim(), ville: values.ville.trim() };
    for (const [field, key] of [['heure', 'heure'], ['lien', 'lien']]) {
      const value = String(values[field] || '').trim();
      if (value) entry[key] = value; else delete entry[key];
    }
    const description = String(values.description || '').trim();
    if (description) entry.description = description; else delete entry.description;
    entry.publie = values.publie === 'on';
    return entry;
  }

  async function saveEvent(scope, index, values) {
    const makeErrors = $('#modal-error');
    const date = String(values.date || '');
    const salle = String(values.salle || '').trim();
    const ville = String(values.ville || '').trim();
    const lien = String(values.lien || '').trim();
    const heure = String(values.heure || '').trim();
    if (!isoDateObject(date)) throw new Error('Choisissez une date valide dans le calendrier.');
    if (!salle) throw new Error('Indiquez le nom de la salle.');
    if (!ville) throw new Error('Indiquez la ville.');
    if (lien && !/^https?:\/\/.+/i.test(lien)) throw new Error('Le lien de billetterie doit commencer par https:// (ou http://).');
    if (heure && !/^\d{1,2}[:h]\d{2}$/i.test(heure)) throw new Error('L’heure doit être au format 20:30 (ou rester vide).');
    if (makeErrors) makeErrors.hidden = true;
    const pairs = getPairs(scope);
    const isNew = index === null;
    if (isNew) pairs.push({ fr: null, en: null });
    const at = isNew ? pairs.length - 1 : index;
    const pair = pairs[at];
    const common = { date, salle, ville, heure, lien, publie: values.publie === 'on' };
    pair.fr = eventFromForm({ ...common, description: values.descriptionFr }, pair.fr || {});
    pair.en = eventFromForm({ ...common, description: values.descriptionEn }, pair.en || {});
    const next = splitPairs(scope, pairs);
    const prefix = scope === 'agenda' ? 'content' : 'content';
    const suffix = scope === 'agenda' ? '' : '-archives';
    const frPath = `${prefix}/agenda${suffix}.json`;
    const enPath = `${prefix}/en/agenda${suffix}.json`;
    const verb = isNew ? 'ajouter' : 'modifier';
    const message = `Administration : ${verb} la date du ${date} à ${salle}`;
    await commitFiles([{ path: frPath, data: next.fr }, { path: enPath, data: next.en }], message);
    if (scope === 'agenda') { state.agendaFr = next.fr; state.agendaEn = next.en; }
    else { state.archivesFr = next.fr; state.archivesEn = next.en; }
  }

  async function deleteEvent(scope, index) {
    const pairs = getPairs(scope);
    const event = pairs[index];
    if (!event) return;
    const date = dateParts((event.fr && event.fr.date) || (event.en && event.en.date)).long;
    const salle = (event.fr && event.fr.salle) || (event.en && event.en.salle) || 'Lieu sans nom';
    pairs.splice(index, 1);
    const next = splitPairs(scope, pairs);
    const suffix = scope === 'agenda' ? '' : '-archives';
    await commitFiles([
      { path: `content/agenda${suffix}.json`, data: next.fr },
      { path: `content/en/agenda${suffix}.json`, data: next.en }
    ], `Administration : supprimer la date du ${(event.fr && event.fr.date) || (event.en && event.en.date)} à ${salle}`);
    if (scope === 'agenda') { state.agendaFr = next.fr; state.agendaEn = next.en; }
    else { state.archivesFr = next.fr; state.archivesEn = next.en; }
  }

  async function toggleEvent(scope, index) {
    const pairs = getPairs(scope);
    const pair = pairs[index];
    if (!pair) return;
    const wasVisible = (pair.fr && pair.fr.publie !== false) || (pair.en && pair.en.publie !== false);
    const nextValue = !wasVisible;
    if (pair.fr) pair.fr.publie = nextValue;
    if (pair.en) pair.en.publie = nextValue;
    const next = splitPairs(scope, pairs);
    const suffix = scope === 'agenda' ? '' : '-archives';
    const date = (pair.fr && pair.fr.date) || (pair.en && pair.en.date);
    await commitFiles([
      { path: `content/agenda${suffix}.json`, data: next.fr },
      { path: `content/en/agenda${suffix}.json`, data: next.en }
    ], `Administration : ${nextValue ? 'afficher' : 'masquer'} la date du ${date}`);
    if (scope === 'agenda') { state.agendaFr = next.fr; state.agendaEn = next.en; }
    else { state.archivesFr = next.fr; state.archivesEn = next.en; }
    toast(LOCAL_DRAFT ? (nextValue ? 'Date réaffichée dans l’essai local.' : 'Date masquée dans l’essai local.') : (nextValue ? 'Date de nouveau publiée sur le site.' : 'Date masquée. Elle est conservée dans le formulaire.'));
    render();
  }

  async function archiveEvent(index) {
    const agendaPairs = getPairs('agenda');
    const moved = agendaPairs[index];
    if (!moved) return;
    const event = moved.fr || moved.en || {};
    if ((event.date || '') >= todayIso()) throw new Error('Cette date n’est pas encore passée : elle ne peut pas encore être archivée.');
    const remaining = agendaPairs.filter((_, at) => at !== index);
    const archived = getPairs('archives');
    archived.push(moved);
    const nextAgenda = splitPairs('agenda', remaining);
    const nextArchives = splitPairs('archives', archived);
    await commitFiles([
      { path: 'content/agenda.json', data: nextAgenda.fr },
      { path: 'content/en/agenda.json', data: nextAgenda.en },
      { path: 'content/agenda-archives.json', data: nextArchives.fr },
      { path: 'content/en/agenda-archives.json', data: nextArchives.en }
    ], `Administration : déplacer la date du ${event.date} vers les archives`);
    state.agendaFr = nextAgenda.fr; state.agendaEn = nextAgenda.en;
    state.archivesFr = nextArchives.fr; state.archivesEn = nextArchives.en;
    toast(LOCAL_DRAFT ? 'Date déplacée dans les archives de l’essai local.' : 'Date déplacée dans les archives. Le site public est mis à jour.');
    render();
  }

  async function autoArchivePassed() {
    const today = todayIso();
    const pairs = getPairs('agenda');
    const eventDate = (pair) => (pair.fr && pair.fr.date) || (pair.en && pair.en.date) || '';
    const passed = pairs.filter((pair) => eventDate(pair) && eventDate(pair) < today);
    if (!passed.length) return 0;
    const remaining = pairs.filter((pair) => !eventDate(pair) || eventDate(pair) >= today);
    const archived = getPairs('archives').concat(passed);
    const nextAgenda = splitPairs('agenda', remaining);
    const nextArchives = splitPairs('archives', archived);
    await commitFiles([
      { path: 'content/agenda.json', data: nextAgenda.fr },
      { path: 'content/en/agenda.json', data: nextAgenda.en },
      { path: 'content/agenda-archives.json', data: nextArchives.fr },
      { path: 'content/en/agenda-archives.json', data: nextArchives.en }
    ], `Administration : archiver automatiquement ${passed.length} date${passed.length > 1 ? 's' : ''} passée${passed.length > 1 ? 's' : ''}`);
    state.agendaFr = nextAgenda.fr; state.agendaEn = nextAgenda.en;
    state.archivesFr = nextArchives.fr; state.archivesEn = nextArchives.en;
    return passed.length;
  }

  function eventBadges(pair, scope) {
    const frOn = pair.fr ? pair.fr.publie !== false : null;
    const enOn = pair.en ? pair.en.publie !== false : null;
    const out = [];
    const event = pair.fr || pair.en || {};
    const isPast = Boolean(event.date) && event.date < todayIso();
    if (scope === 'archives') {
      out.push(`<span class="badge ${(frOn === true || enOn === true) ? 'badge-on' : 'badge-off'}">${(frOn === true || enOn === true) ? 'Archivée' : 'Archivée · masquée'}</span>`);
    } else {
      if (frOn === true || enOn === true) out.push('<span class="badge badge-on">Publiée</span>');
      else out.push('<span class="badge badge-off">Masquée</span>');
      if (isPast) out.push('<span class="badge badge-warn">Date passée — à archiver</span>');
    }
    if (pair.fr && !pair.en && frOn) out.push('<span class="badge badge-warn">Version anglaise manquante</span>');
    if (pair.fr && pair.en && frOn !== enOn) out.push('<span class="badge badge-warn">FR et EN différents</span>');
    return out.join('');
  }

  function renderAgendaView(scope) {
    const pairs = getPairs(scope);
    const header = scope === 'agenda'
      ? { eyebrow: 'Événements · Agenda', title: 'Agenda', sub: 'Les concerts à venir. Une date enregistrée ici est publiée en français et en anglais.' }
      : { eyebrow: 'Événements · Historique', title: 'Archives', sub: 'Les concerts passés. Ils restent visibles sur le site et modifiables ici en cas de besoin.' };
    setPage(header, false);
    const visible = pairs.filter((pair) => (pair.fr && pair.fr.publie !== false) || (pair.en && pair.en.publie !== false)).length;
    const summary = `<strong>${pairs.length}</strong> ${pairs.length > 1 ? 'dates' : 'date'} dans le formulaire · <strong>${visible}</strong> ${visible > 1 ? 'publiées' : 'publiée'}`;
    const rows = pairs.length ? pairs.map((pair, index) => {
      const event = pair.fr || pair.en || {};
      const other = pair.fr ? pair.en : pair.fr;
      const parts = dateParts(event.date);
      const description = event.description || (other && other.description) || '';
      const city = event.ville || (other && other.ville) || '';
      const hidden = !pair.fr || pair.fr.publie === false;
      const place = [event.heure, city].filter(Boolean).join(' · ');
      return `<article class="admin-event${hidden ? ' is-hidden' : ''}">
        <div class="event-datebox"><strong>${esc(parts.day)}</strong><span>${esc(parts.month)}</span><small>${esc(parts.year)}</small></div>
        <div class="event-info">
          <div class="event-topline">${eventBadges(pair, scope)}</div>
          <h2 class="event-title">${esc(event.salle || 'Lieu à confirmer')}</h2>
          <p class="event-place">${esc(parts.long)}${place ? ' — ' + esc(place) : ''}</p>
          ${description ? `<p class="event-desc">${esc(description)}</p>` : ''}
        </div>
        <div class="event-actions">
          <button type="button" class="btn btn-secondary" data-action="edit-event" data-scope="${scope}" data-index="${index}">Modifier</button>
          ${scope === 'agenda' && event.date < todayIso() ? `<button type="button" class="btn btn-quiet" data-action="archive-event" data-index="${index}">Déplacer vers les archives</button>` : ''}
          <button type="button" class="btn btn-quiet" data-action="toggle-event" data-scope="${scope}" data-index="${index}">${hidden ? 'Afficher' : 'Masquer'}</button>
          <button type="button" class="btn btn-danger" data-action="delete-event" data-scope="${scope}" data-index="${index}">Supprimer</button>
        </div>
      </article>`;
    }).join('') : '<div class="empty-state"><strong>Aucune date pour l’instant</strong>Utilisez « Ajouter une date » pour créer la première.</div>';
    const agendaIntro = state.intros && state.intros.agenda ? state.intros.agenda : { fr: '', en: '' };
    const introEditor = scope === 'agenda' ? `<details class="form-section advanced-section agenda-intro-editor"><summary><strong>Texte d’introduction de la page Agenda</strong><span>Français et anglais — panneau replié</span></summary><form id="agenda-intro-form" class="form-grid" novalidate><div class="field"><label for="agenda-intro-fr">Texte d’introduction en français</label><textarea id="agenda-intro-fr" rows="3">${esc(agendaIntro.fr || '')}</textarea></div><div class="field"><label for="agenda-intro-en">Texte d’introduction en anglais</label><textarea id="agenda-intro-en" rows="3">${esc(agendaIntro.en || '')}</textarea></div><div class="field"><div class="agenda-intro-actions"><button type="button" class="btn btn-secondary" id="agenda-intro-reset">Annuler les changements</button><button type="submit" class="btn btn-primary">${SAVE_LABEL}</button></div></div></form></details>` : '';
    viewRoot.innerHTML = `<div class="section-bar"><p class="section-summary">${summary}</p>${scope === 'agenda' ? '<button type="button" class="btn btn-primary" id="add-event"><span class="btn-plus" aria-hidden="true">＋</span> Ajouter une date</button>' : ''}</div><div class="event-list">${rows}</div>${introEditor}`;
    if (scope === 'agenda') {
      $('#add-event').addEventListener('click', () => openEventModal('agenda', null));
      $('#agenda-intro-reset').addEventListener('click', () => { if (!dirty || confirm('Abandonner les modifications non enregistrées du texte Agenda ?')) { dirty = false; render(); } });
    }
  }

  async function saveAgendaIntro(form) {
    const fr = $('#agenda-intro-fr').value.trim(); const en = $('#agenda-intro-en').value.trim();
    if (!fr || !en) throw new Error('Les textes d’introduction français et anglais de l’agenda sont nécessaires.');
    const next = { ...state.intros, agenda: { ...state.intros.agenda, fr, en } };
    await commitFiles([{ path: FILES.intros, data: next }], 'Administration : modifier le texte d’introduction de l’agenda');
    state.intros = next; dirty = false;
    toast(LOCAL_DRAFT ? 'Texte de l’agenda enregistré. Ouvre « Voir le site local » pour voir le résultat.' : 'Texte de l’agenda enregistré. Publication en cours sur GitHub Pages.');
  }

  function selectedLangPrefix() {
    return lang === 'fr' ? 'fr' : 'en';
  }

  /* ------------------------------------------------------------------ */
  /* Accueil                                                             */
  /* ------------------------------------------------------------------ */

  function renderAccueil() {
    const doc = lang === 'fr' ? state.accueilFr : state.accueilEn;
    pendingLogos = { accueil: null, entete: null };
    const mediaUrl = (path) => /^(?:[a-z][a-z0-9+.-]*:|\/|\.\.?\/)/i.test(String(path || '')) ? path : '../' + path;
    const logoAccueil = state.reglages.logo_accueil || 'assets/img/logo-transparent.png';
    const logoEntete = state.reglages.logo_entete || 'assets/img/logo-transparent.png';
    setPage({ eyebrow: 'Contenu · Page d’accueil', title: 'Page d’accueil', sub: 'Les textes, les logos et la phrase du bandeau bas.' }, true);
    viewRoot.innerHTML = `<form id="accueil-form" class="form-layout" novalidate>
      <section class="form-section">
        <div class="form-section-head"><h2>Textes de présentation</h2><p>${lang === 'fr' ? 'Version française' : 'English version'}</p></div>
        <div class="form-grid">
          <div class="field span-6"><label for="ac-kicker">Petite ligne au-dessus du titre</label><input id="ac-kicker" name="kicker" type="text" value="${esc(doc.kicker)}" required></div>
          <div class="field span-6"><label for="ac-titre">Grand titre</label><input id="ac-titre" name="titre" type="text" value="${esc(doc.titre)}" required><small>Sur une seule ligne, sans appuyer sur Entrée.</small></div>
          <div class="field"><label for="ac-lieu">Ligne du lieu et de la durée</label><input id="ac-lieu" name="lieu" type="text" value="${esc(doc.lieu)}" required></div>
          <div class="field"><label for="ac-texte">Texte de présentation</label><textarea id="ac-texte" name="texte" rows="5" required>${esc(doc.texte)}</textarea></div>
        </div>
      </section>
      <section class="form-section">
        <div class="form-section-head"><h2>Logos et bandeau du bas</h2><p>Les deux logos sont communs aux versions française et anglaise. La phrase du bandeau se règle langue par langue.</p></div>
        <div class="form-grid">
          <div class="field span-6"><label for="ac-logo-home">Grand logo de l’accueil</label><div class="logo-preview"><img id="ac-logo-home-preview" src="${esc(mediaUrl(logoAccueil))}" alt="Aperçu du grand logo"></div><input id="ac-logo-home" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml"><small>PNG transparent conseillé, 2 Mo maximum. L’image choisie remplace le grand logo derrière les lueurs colorées.</small></div>
          <div class="field span-6"><label for="ac-logo-head">Petit logo de l’en-tête</label><div class="logo-preview is-small"><img id="ac-logo-head-preview" src="${esc(mediaUrl(logoEntete))}" alt="Aperçu du petit logo d’en-tête"></div><input id="ac-logo-head" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml"><small>Affiché en haut à gauche du site, à côté du nom du groupe. PNG transparent conseillé, 2 Mo maximum.</small></div>
          <div class="field"><label for="ac-texte-pied">Texte central du pied de page (facultatif)</label><input id="ac-texte-pied" name="texte_pied" type="text" value="${esc(doc.texte_pied || '')}"><small>Ce texte s’affiche sur toutes les pages, entre le nom du groupe et le lien Mentions légales. Laisser vide pour n’afficher que ces deux éléments. Ce texte est propre à ${lang === 'fr' ? 'la version française' : 'la version anglaise'}.</small></div>
        </div>
      </section>
      <div class="form-footer"><p class="hint">${LOCAL_DRAFT ? 'Votre essai est conservé dans ce navigateur. Le site public ne change pas.' : 'L’enregistrement crée une version dans GitHub. Le site public est actualisé en une à deux minutes.'}</p><div class="actions"><button type="button" class="btn btn-secondary" id="accueil-reset">Annuler les changements</button><button type="submit" class="btn btn-primary">${SAVE_LABEL}</button></div></div>
    </form>`;
    const bindLogo = (inputId, previewId, key) => {
      $('#' + inputId).addEventListener('change', (event) => {
        const file = event.currentTarget.files && event.currentTarget.files[0];
        if (!file) { pendingLogos[key] = null; return; }
        if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) { toast('Format d’image non reconnu. Utilisez un PNG, JPG, WebP ou SVG.', 'error'); event.currentTarget.value = ''; return; }
        if (file.size > 2 * 1024 * 1024) { toast('Cette image dépasse 2 Mo. Choisissez une image plus légère.', 'error'); event.currentTarget.value = ''; return; }
        pendingLogos[key] = file;
        $('#' + previewId).src = URL.createObjectURL(file);
        markDirty(true);
      });
    };
    bindLogo('ac-logo-home', 'ac-logo-home-preview', 'accueil');
    bindLogo('ac-logo-head', 'ac-logo-head-preview', 'entete');
    $('#accueil-reset').addEventListener('click', () => { if (!dirty || confirm('Abandonner les modifications non enregistrées ?')) { dirty = false; render(); } });
  }

  function fileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Impossible de lire l’image choisie.'));
      reader.readAsDataURL(file);
    });
  }

  async function saveAccueil(form) {
    const values = valuesFromForm(form);
    const keys = ['kicker', 'titre', 'lieu', 'texte'];
    for (const key of keys) { values[key] = String(values[key] || '').trim(); if (!values[key]) throw new Error('Tous les champs de l’accueil sont nécessaires.'); }
    values.texte_pied = String(values.texte_pied || '').trim();
    const key = lang === 'fr' ? 'accueilFr' : 'accueilEn';
    const path = lang === 'fr' ? FILES.accueilFr : FILES.accueilEn;
    const next = { ...state[key], ...values };
    const updates = [{ path, data: next }];
    const nextSettings = { ...state.reglages };
    let logosChanged = false;
    for (const [logoKey, settingName] of [['accueil', 'logo_accueil'], ['entete', 'logo_entete']]) {
      const file = pendingLogos[logoKey];
      if (!file) continue;
      const dataUrl = await fileAsDataUrl(file);
      if (LOCAL_DRAFT) {
        nextSettings[settingName] = dataUrl;
      } else {
        const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/svg+xml': 'svg' }[file.type];
        const target = `assets/img/uploads/logo-${logoKey}-${Date.now()}.${extension}`;
        updates.push({ path: target, rawBase64: dataUrl.split(',')[1] });
        nextSettings[settingName] = target;
      }
      logosChanged = true;
    }
    if (logosChanged) updates.push({ path: FILES.reglages, data: nextSettings });
    await commitFiles(updates, `Administration : modifier la page d’accueil (${lang === 'fr' ? 'français' : 'English'})`);
    state[key] = next;
    if (logosChanged) state.reglages = nextSettings;
    pendingLogos = { accueil: null, entete: null };
    dirty = false;
    toast(LOCAL_DRAFT ? 'Essai local enregistré pour la page d’accueil.' : 'Page d’accueil enregistrée. Publication en cours sur GitHub Pages.');
  }

  /* ------------------------------------------------------------------ */
  /* Le groupe                                                           */
  /* ------------------------------------------------------------------ */

  function fieldHtml(id, label, value, { wide = true, rows = 3, hint = '' } = {}) {
    const fieldClass = wide ? 'field' : 'field span-6';
    return `<div class="${fieldClass}"><label for="${id}">${esc(label)}</label><textarea id="${id}" rows="${rows}">${esc(value || '')}</textarea>${hint ? `<small>${hint}</small>` : ''}</div>`;
  }

  function memberEditorHtml(frMember, enMember, index, uid, forcedColor) {
    const fr = frMember || {};
    const en = enMember || {};
    const base = frMember ? fr : (enMember || {});
    const guessed = Number.isInteger(base.couleur) && base.couleur >= 1 && base.couleur <= 6 ? base.couleur : (index % 6) + 1;
    const color = forcedColor || (Number.isInteger(en.couleur) && !frMember ? en.couleur : guessed);
    const portrait = base.portrait || '';
    const mediaUrl = (path) => /^(?:[a-z][a-z0-9+.-]*:|\/|\.\.?\/)/i.test(String(path || '')) ? path : '../' + path;
    const preview = portrait ? mediaUrl(portrait) : '../assets/img/logo-transparent.png';
    const colorName = MEMBER_COLOR_NAMES[color] || 'colorée';
    return `<details class="member-edit" data-member-uid="${uid}" data-original-portrait="${esc(portrait)}" data-color="${color}">
      <summary><span class="member-thumb c${color}"><img src="${esc(preview)}" alt=""></span><strong class="member-summary-name">${esc(base.nom || 'Nouveau musicien')}</strong> <span class="member-summary-role">${esc(fr.role || en.role || '')}</span><small>${esc(colorName)} · Fiche ${index + 1}</small></summary>
      <div class="member-edit-body"><div class="form-grid">
        <div class="field span-6"><label for="gm-nom-${uid}">Nom</label><input id="gm-nom-${uid}" class="member-nom" type="text" value="${esc(base.nom || '')}" placeholder="Nom du musicien"></div>
        <div class="field span-6"><label for="gm-portrait-${uid}">Portrait</label><div class="member-portrait-edit"><img class="member-portrait-preview" src="${esc(preview)}" alt=""><div><input id="gm-portrait-${uid}" class="member-portrait-input" type="file" accept="image/png,image/jpeg,image/webp"><small>PNG, JPG ou WebP · 3 Mo maximum.<br>La lueur ${esc(colorName)} derrière le portrait est conservée automatiquement.</small></div></div></div>
        <div class="field span-6"><label for="gm-role-fr-${uid}"><span class="lang-tag">FR</span>Rôle</label><input id="gm-role-fr-${uid}" class="member-role-fr" type="text" value="${esc(fr.role || '')}" placeholder="Chant / Guitare rythmique"></div>
        <div class="field span-6"><label for="gm-role-en-${uid}"><span class="lang-tag">EN</span>Role</label><input id="gm-role-en-${uid}" class="member-role-en" type="text" value="${esc(en.role || '')}" placeholder="Vocals / Rhythm guitar"></div>
        <div class="field span-6"><label for="gm-bio-fr-${uid}"><span class="lang-tag">FR</span>Biographie</label><textarea id="gm-bio-fr-${uid}" class="member-bio-fr" rows="6">${esc(fr.bio || '')}</textarea></div>
        <div class="field span-6"><label for="gm-bio-en-${uid}"><span class="lang-tag">EN</span>Biography</label><textarea id="gm-bio-en-${uid}" class="member-bio-en" rows="6">${esc(en.bio || '')}</textarea></div>
        <div class="field"><div class="member-edit-bottom"><span>Pastille derrière le portrait : <strong>${esc(colorName)}</strong></span><button type="button" class="btn btn-danger member-delete">Supprimer ce musicien</button></div></div>
      </div></div>
    </details>`;
  }

  function renderGroupe() {
    const doc = lang === 'fr' ? state.groupeFr : state.groupeEn;
    setPage({ eyebrow: 'Contenu · Le groupe', title: 'Le groupe', sub: 'Les textes, les musiciens et leurs portraits. Les fiches musiciens sont communes aux deux langues.' }, true);
    pendingPortraits = new Map();
    memberSeq = 0;
    const frMembers = Array.isArray(state.groupeFr.membres) ? state.groupeFr.membres : [];
    const enMembers = Array.isArray(state.groupeEn.membres) ? state.groupeEn.membres : [];
    const count = Math.max(frMembers.length, enMembers.length);
    let members = '';
    for (let index = 0; index < count; index += 1) {
      const uid = 'member-' + (++memberSeq);
      members += memberEditorHtml(frMembers[index] || null, enMembers[index] || null, index, uid);
    }
    viewRoot.innerHTML = `<form id="groupe-form" class="form-layout" novalidate>
      <section class="form-section">
        <div class="form-section-head"><h2>Présentation</h2><p>${lang === 'fr' ? 'Version française' : 'English version'}</p></div>
        <div class="form-grid">
          <div class="field span-6"><label for="gr-titre">Titre de la page</label><input id="gr-titre" type="text" value="${esc(doc.titre)}"></div>
          <div class="field span-6"><label for="gr-kicker">Petite phrase au-dessus du titre</label><input id="gr-kicker" type="text" value="${esc(doc.kicker)}"></div>
          <div class="field"><label for="gr-accroche">Phrase d’accroche</label><textarea id="gr-accroche" rows="4">${esc(doc.accroche)}</textarea></div>
          <div class="field"><label for="gr-presentation">Présentation du groupe</label><textarea id="gr-presentation" rows="4">${esc(doc.presentation)}</textarea></div>
        </div>
      </section>
      <section class="form-section">
        <div class="form-section-head members-head"><div><h2>Les musiciens</h2><p>Ouvrez une fiche pour changer le nom, les rôles, les biographies ou le portrait. Les boutons « Ajouter » et « Supprimer » modifient les versions française et anglaise ensemble.</p></div><button type="button" class="btn btn-secondary" id="member-add"><span class="btn-plus" aria-hidden="true">＋</span> Ajouter un musicien</button></div>
        <div class="member-list" id="members-edit-list">${members || '<div class="empty-state"><strong>Aucun musicien</strong>Cliquez sur « Ajouter un musicien » pour créer la première fiche.</div>'}</div>
      </section>
      <section class="form-section">
        <div class="form-section-head"><h2>L’histoire du groupe</h2><p>Le résumé apparaît sous le titre ; le texte intégral s’ouvre dans le cadre déroulant.</p></div>
        <div class="form-grid">
          <div class="field span-6"><label for="gr-histoire-kicker">Petite phrase de l’histoire</label><input id="gr-histoire-kicker" type="text" value="${esc(doc.histoire_kicker)}"></div>
          <div class="field span-6"><label for="gr-histoire-titre">Titre de l’histoire</label><input id="gr-histoire-titre" type="text" value="${esc(doc.histoire_titre)}"></div>
          ${fieldHtml('gr-histoire', 'Résumé de l’histoire', doc.histoire, { rows: 5 })}
          <div class="field span-6"><label for="gr-histoire-signature">Signature du texte intégral</label><input id="gr-histoire-signature" type="text" value="${esc(doc.histoire_signature || 'Tristan')}"><small>Le nom affiché sous le texte. Le récit actuel est écrit par Tristan ; modifiez aussi le texte et la signature si une autre personne écrit à sa place.</small></div>
          ${fieldHtml('gr-histoire-complete', 'Texte intégral de l’histoire', doc.histoire_complete, { rows: 16, hint: 'Champ modifiable. Conserver une ligne vide entre deux paragraphes ; penser à adapter la signature si le texte change d’auteur.' })}
        </div>
      </section>
      <div class="form-footer"><p class="hint">Les textes de présentation et d’histoire concernent la langue affichée. Les musiciens et leurs portraits sont communs aux deux langues.${LOCAL_DRAFT ? ' Les essais restent dans ce navigateur.' : ''}</p><div class="actions"><button type="button" class="btn btn-secondary" id="groupe-reset">Annuler les changements</button><button type="submit" class="btn btn-primary">${SAVE_LABEL}</button></div></div>
    </form>`;
    const list = $('#members-edit-list');
    $('#member-add').addEventListener('click', () => {
      if (list.querySelector('.empty-state')) list.innerHTML = '';
      const rows = $$('.member-edit', list);
      const used = rows.map((row) => Number(row.dataset.color));
      let color = 1;
      while (color <= 6 && used.includes(color)) color += 1;
      if (color > 6) color = (rows.length % 6) + 1;
      const uid = 'member-' + (++memberSeq);
      list.insertAdjacentHTML('beforeend', memberEditorHtml(null, null, rows.length, uid, color));
      const details = list.lastElementChild;
      details.open = true;
      markDirty(true);
      details.scrollIntoView({ block: 'center', behavior: 'smooth' });
      details.querySelector('.member-nom').focus();
    });
    list.addEventListener('click', (event) => {
      const button = event.target.closest('.member-delete');
      if (!button) return;
      const details = button.closest('.member-edit');
      const name = details.querySelector('.member-nom').value.trim() || 'ce musicien';
      if (confirm(`Supprimer ${name} ? La fiche sera retirée des versions française et anglaise après enregistrement.`)) {
        pendingPortraits.delete(details.dataset.memberUid);
        details.remove();
        if (!list.querySelector('.member-edit')) list.innerHTML = '<div class="empty-state"><strong>Aucun musicien</strong>Cliquez sur « Ajouter un musicien » pour créer la première fiche.</div>';
        markDirty(true);
      }
    });
    list.addEventListener('change', (event) => {
      const input = event.target.closest('.member-portrait-input');
      if (!input) return;
      const details = input.closest('.member-edit');
      const file = input.files && input.files[0];
      if (!file) { pendingPortraits.delete(details.dataset.memberUid); return; }
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { toast('Format non reconnu. Choisissez un portrait PNG, JPG ou WebP.', 'error'); input.value = ''; return; }
      if (file.size > 3 * 1024 * 1024) { toast('Ce portrait dépasse 3 Mo. Choisissez une image plus légère.', 'error'); input.value = ''; return; }
      pendingPortraits.set(details.dataset.memberUid, file);
      const url = URL.createObjectURL(file);
      details.querySelectorAll('.member-thumb img, .member-portrait-preview').forEach((image) => { image.src = url; });
      markDirty(true);
    });
    list.addEventListener('input', (event) => {
      const details = event.target.closest('.member-edit');
      if (!details) return;
      if (event.target.classList.contains('member-nom')) details.querySelector('.member-summary-name').textContent = event.target.value.trim() || 'Nouveau musicien';
      if (event.target.classList.contains('member-role-fr') || event.target.classList.contains('member-role-en')) {
        const frRole = details.querySelector('.member-role-fr').value.trim();
        const enRole = details.querySelector('.member-role-en').value.trim();
        details.querySelector('.member-summary-role').textContent = (lang === 'fr' ? frRole : enRole) || frRole || enRole;
      }
    });
    $('#groupe-reset').addEventListener('click', () => { if (!dirty || confirm('Abandonner les modifications non enregistrées ?')) { pendingPortraits = new Map(); dirty = false; render(); } });
  }

  async function saveGroupe(form) {
    const value = (id) => $('#' + id).value.trim();
    const oldFr = state.groupeFr;
    const oldEn = state.groupeEn;
    const doc = lang === 'fr' ? oldFr : oldEn;
    for (const id of ['gr-titre', 'gr-kicker', 'gr-accroche', 'gr-presentation', 'gr-histoire-kicker', 'gr-histoire-titre', 'gr-histoire']) {
      if (!value(id)) throw new Error('Un texte obligatoire de la fiche est vide. Vérifiez la présentation et l’histoire.');
    }
    const top = { titre: value('gr-titre'), kicker: value('gr-kicker'), accroche: value('gr-accroche'), presentation: value('gr-presentation'), histoire_kicker: value('gr-histoire-kicker'), histoire_titre: value('gr-histoire-titre'), histoire: value('gr-histoire'), histoire_complete: value('gr-histoire-complete'), histoire_signature: value('gr-histoire-signature') };
    const rows = $$('#members-edit-list .member-edit');
    if (!rows.length) throw new Error('Il faut au moins un musicien dans la présentation du groupe.');
    const frMembers = [];
    const enMembers = [];
    const updates = [];
    let portraitNumber = 0;
    for (const row of rows) {
      const read = (selector) => row.querySelector(selector).value.trim();
      const nom = read('.member-nom');
      const roleFr = read('.member-role-fr');
      const roleEn = read('.member-role-en');
      const bioFr = read('.member-bio-fr');
      const bioEn = read('.member-bio-en');
      if (!nom || !roleFr || !roleEn || !bioFr || !bioEn) throw new Error('Chaque musicien doit avoir un nom, un rôle et une biographie dans les deux langues.');
      const color = Number(row.dataset.color) || ((frMembers.length % 6) + 1);
      let portrait = row.dataset.originalPortrait || '';
      const file = pendingPortraits.get(row.dataset.memberUid);
      if (file) {
        const dataUrl = await fileAsDataUrl(file);
        if (LOCAL_DRAFT) portrait = dataUrl;
        else {
          const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[file.type];
          const target = `assets/img/uploads/portrait-${Date.now()}-${++portraitNumber}.${extension}`;
          updates.push({ path: target, rawBase64: dataUrl.split(',')[1] });
          portrait = target;
        }
      }
      if (!portrait) throw new Error(`Choisissez un portrait pour ${nom}.`);
      frMembers.push({ nom, role: roleFr, portrait, bio: bioFr, couleur: color });
      enMembers.push({ nom, role: roleEn, portrait, bio: bioEn, couleur: color });
    }
    const nextFr = { ...oldFr, ...(lang === 'fr' ? top : {}), membres: frMembers };
    const nextEn = { ...oldEn, ...(lang === 'en' ? top : {}), membres: enMembers };
    updates.push({ path: FILES.groupeFr, data: nextFr }, { path: FILES.groupeEn, data: nextEn });
    await commitFiles(updates, `Administration : modifier la page Le groupe (${lang === 'fr' ? 'français' : 'English'})`);
    state.groupeFr = nextFr;
    state.groupeEn = nextEn;
    pendingPortraits = new Map();
    dirty = false;
    toast(LOCAL_DRAFT ? 'Essai local enregistré pour Le groupe.' : 'Page Le groupe enregistrée. Publication en cours sur GitHub Pages.');
    render();
  }

  /* ------------------------------------------------------------------ */
  /* Bandeau d’annonce exceptionnelle                                   */
  /* ------------------------------------------------------------------ */

  function renderAnnonce() {
    const annonce = state.reglages.annonce || { actif: false, message_fr: '', message_en: '', lien_texte: '', lien_url: '' };
    setPage({ eyebrow: 'Réglages · Site', title: 'Annonce', sub: 'Un message exceptionnel affiché en haut du site, sur toutes les pages, uniquement quand vous l’activez.' }, false);
    viewRoot.innerHTML = `<form id="annonce-form" class="form-layout" novalidate>
      <section class="form-section">
        <div class="form-section-head"><h2>Bandeau d’annonce</h2><p>Par exemple : « Concert complet », « Nouvelle date ajoutée » ou « Annulation ». Laisser masqué le reste du temps.</p></div>
        <div class="form-grid">
          <div class="field span-6"><label for="annonce-actif">Affichage</label><select id="annonce-actif"><option value="off"${annonce.actif ? '' : ' selected'}>Masquer l’annonce</option><option value="on"${annonce.actif ? ' selected' : ''}>Afficher l’annonce en haut du site</option></select></div>
          <div class="field"><label for="annonce-message-fr">Message en français</label><textarea id="annonce-message-fr" rows="3" maxlength="240">${esc(annonce.message_fr || '')}</textarea></div>
          <div class="field"><label for="annonce-message-en">Message en anglais</label><textarea id="annonce-message-en" rows="3" maxlength="240">${esc(annonce.message_en || '')}</textarea><small>Les deux messages sont nécessaires quand l’annonce est affichée.</small></div>
          <div class="field span-6"><label for="annonce-lien-texte">Texte du lien en français (facultatif)</label><input id="annonce-lien-texte" type="text" value="${esc(annonce.lien_texte || '')}" placeholder="Voir l’agenda"></div>
          <div class="field span-6"><label for="annonce-lien-texte-en">Texte du lien en anglais (facultatif)</label><input id="annonce-lien-texte-en" type="text" value="${esc(annonce.lien_texte_en || '')}" placeholder="View the tour dates"><small>Si ce champ est vide, le texte français du lien est utilisé en anglais.</small></div>
          <div class="field span-6"><label for="annonce-lien-url">Adresse du lien (facultatif)</label><input id="annonce-lien-url" type="url" value="${esc(annonce.lien_url || '')}" placeholder="https://…"></div>
          <div class="field"><div class="info-box">Le bandeau apparaît en jaune sous forme d’une fine ligne en haut de toutes les pages. Le lien est facultatif : laissez son texte et son adresse vides si vous voulez seulement afficher un message.</div></div>
        </div>
      </section>
      <div class="page-save-footer"><div><strong>Enregistrer le bandeau d’annonce</strong><p>${LOCAL_DRAFT ? 'Mode test : vous seul le verrez sur le site local. Le vrai site public reste inchangé.' : 'Le bandeau sera affiché ou masqué sur le site public après publication.'}</p></div><div class="actions"><button type="button" class="btn btn-secondary" id="annonce-reset">Annuler les changements</button><button type="submit" class="btn btn-primary">${LOCAL_DRAFT ? 'Enregistrer et voir en local' : 'Enregistrer et publier'}</button></div></div>
    </form>`;
    $('#annonce-reset').addEventListener('click', () => { if (!dirty || confirm('Abandonner les modifications de l’annonce ?')) { dirty = false; render(); } });
  }

  async function saveAnnonce(form) {
    const value = (id) => $('#' + id).value.trim();
    const actif = $('#annonce-actif').value === 'on';
    const messageFr = value('annonce-message-fr'); const messageEn = value('annonce-message-en');
    const lienTexte = value('annonce-lien-texte'); const lienTexteEn = value('annonce-lien-texte-en'); const lienUrl = value('annonce-lien-url');
    if (actif && (!messageFr || !messageEn)) throw new Error('Pour afficher l’annonce, remplissez le message en français et le message en anglais.');
    if (lienTexte && !lienUrl) throw new Error('Ajoutez l’adresse du lien, ou effacez son texte.');
    if (lienUrl && !lienTexte) throw new Error('Donnez un texte au lien, ou effacez son adresse.');
    if (lienUrl && !/^https:\/\/.+/i.test(lienUrl)) throw new Error('L’adresse du lien doit commencer par https://.');
    const annonce = { actif, message_fr: messageFr, message_en: messageEn, lien_texte: lienTexte, lien_texte_en: lienTexteEn, lien_url: lienUrl };
    const nextSettings = { ...state.reglages, annonce };
    await commitFiles([{ path: FILES.reglages, data: nextSettings }], 'Administration : modifier le bandeau d’annonce');
    state.reglages = nextSettings; dirty = false;
    toast(LOCAL_DRAFT ? (actif ? 'Annonce enregistrée et affichée sur le site local.' : 'Annonce enregistrée et masquée.') : 'Annonce enregistrée. Publication en cours sur GitHub Pages.');
  }

  /* ------------------------------------------------------------------ */
  /* Page du concert : lecture seule sauf les titres des chapitres       */
  /* ------------------------------------------------------------------ */

  let concertBase = null;

  function concertClock(seconds) {
    const value = Math.max(0, Math.round(seconds));
    const hours = Math.floor(value / 3600);
    const minutes = Math.floor((value % 3600) / 60);
    const secs = String(value % 60).padStart(2, '0');
    return hours > 0 ? hours + ':' + String(minutes).padStart(2, '0') + ':' + secs : String(minutes).padStart(2, '0') + ':' + secs;
  }

  async function loadConcertBase() {
    if (concertBase) return concertBase;
    const response = await fetch('../js/chapters.js?t=' + Date.now(), { cache: 'no-store' });
    if (!response.ok) throw new Error('Données du concert introuvables.');
    const source = await response.text();
    const start = source.indexOf('{', source.indexOf('window.CONCERT'));
    const end = source.lastIndexOf('}');
    concertBase = JSON.parse(source.slice(start, end + 1));
    return concertBase;
  }

  async function renderConcert() {
    pendingConcertThumbs = new Map();
    pendingFullConcertThumb = null;
    setPage({ eyebrow: 'Contenu · Sur scène', title: 'Sur scène', sub: 'Voir la vidéo et les 19 chapitres. Les horaires et la vidéo sont verrouillés ; les titres, le texte d’introduction et les vignettes sont modifiables.' }, false);
    try { await loadConcertBase(); } catch (error) { viewRoot.innerHTML = '<div class="empty-state"><strong>Données du concert indisponibles</strong>' + esc(error.message) + '</div>'; return; }
    const titles = state.concert && state.concert.titres ? state.concert.titres : {};
    const images = state.concert && state.concert.images ? state.concert.images : {};
    const chapters = concertBase.chapters;
    const fullDefaults = { image: 'assets/img/hero-poster.jpg', label_fr: 'Durée totale', label_en: 'Total length' };
    const full = { ...fullDefaults, ...((state.concert && state.concert.full_concert) || {}) };
    const fullImage = typeof full.image === 'string' && full.image.trim() ? full.image.trim() : fullDefaults.image;
    const fullPreview = /^(?:[a-z][a-z0-9+.-]*:|\/|\.\.?\/)/i.test(fullImage) ? fullImage : '../' + fullImage;
    const rows = chapters.map((chapter, index) => {
      const title = typeof titles[chapter.slug] === 'string' ? titles[chapter.slug] : chapter.title;
      const image = typeof images[chapter.slug] === 'string' && images[chapter.slug] ? images[chapter.slug] : chapter.image;
      const preview = /^(?:[a-z][a-z0-9+.-]*:|\/|\.\.?\/)/i.test(image) ? image : '../' + image;
      return `<article class="concert-admin-row">
        <div class="concert-thumb"><img class="concert-thumb-preview" src="${esc(preview)}" alt="" loading="lazy"><span>${String(index + 1).padStart(2, '0')}</span></div>
        <div class="concert-title-edit"><label for="concert-title-${index}">Titre affiché — modifiable</label><input id="concert-title-${index}" class="concert-title-input" data-slug="${esc(chapter.slug)}" type="text" value="${esc(title)}" maxlength="140">
          <label class="concert-thumb-upload" for="concert-thumb-${index}"><span>Changer la vignette</span><input id="concert-thumb-${index}" class="concert-thumb-input" data-slug="${esc(chapter.slug)}" type="file" accept="image/png,image/jpeg,image/webp"></label>
          <small class="concert-thumb-help">Conseillé : 640 × 360 px (16/9), WebP ou JPG, moins de 150 Ko. Maximum accepté : 500 Ko.</small>
        </div>
        <div class="concert-lock"><span class="concert-lock-icon" aria-hidden="true">🔒</span><div><strong>Horaires verrouillés</strong><span>Début ${concertClock(chapter.start)} · Fin ${concertClock(chapter.end)} · Durée ${concertClock(chapter.end - chapter.start)}</span><small>Modifier un horaire décalerait le lecteur et tous les chapitres suivants.</small></div></div>
      </article>`;
    }).join('');
    const concertIntro = state.intros && state.intros.concert ? state.intros.concert : { fr: '', en: '' };
    viewRoot.innerHTML = `<form id="concert-form" class="form-layout" novalidate>
      <details class="form-section advanced-section concert-intro-editor">
        <summary><strong>Texte d’introduction de la page</strong><span>Modifiable — actuellement « Dix-neuf chapitres… » en français</span></summary>
        <div class="form-grid">
          <div class="field span-6"><label for="concert-intro-fr">Texte affiché en français</label><textarea id="concert-intro-fr" rows="4">${esc(concertIntro.fr || '')}</textarea></div>
          <div class="field span-6"><label for="concert-intro-en">Text displayed in English</label><textarea id="concert-intro-en" rows="4">${esc(concertIntro.en || '')}</textarea></div>
          <div class="field"><div class="info-box">Ce texte est affiché sous « Au programme ». Il peut être modifié ou laissé vide. Les titres des chapitres restent affichés séparément sous chaque vignette.</div></div>
        </div>
      </details>
      <section class="form-section">
        <div class="form-section-head"><h2>Vignette « Tout le concert »</h2><p>Cette carte se trouve à la fin des chapitres. Son image et le texte affiché sous son titre sont modifiables ; le texte peut être changé ou laissé vide. La durée est lue automatiquement et n’est pas modifiable ici.</p></div>
        <div class="concert-full-editor">
          <div class="concert-full-preview"><img id="concert-full-preview" src="${esc(fullPreview)}" alt="" loading="lazy"></div>
          <div class="concert-title-edit concert-full-fields">
            <div class="form-grid">
              <div class="field span-6"><label for="concert-full-label-fr">Texte sous la carte — français</label><input id="concert-full-label-fr" type="text" value="${esc(full.label_fr || '')}" placeholder="Ex. : Durée totale" maxlength="60"></div>
              <div class="field span-6"><label for="concert-full-label-en">Text under the card — English</label><input id="concert-full-label-en" type="text" value="${esc(full.label_en || '')}" placeholder="e.g. Total length" maxlength="60"></div>
            </div>
            <label class="concert-thumb-upload" for="concert-full-thumb"><span>Changer l’image de la vignette</span><input id="concert-full-thumb" type="file" accept="image/png,image/jpeg,image/webp"></label>
            <small class="concert-thumb-help">Conseillé : 16/9, 640 × 360 px, WebP ou JPG, moins de 150 Ko. Maximum accepté : 500 Ko. Laisser le texte vide pour n’afficher que la durée.</small>
          </div>
        </div>
      </section>
      <section class="form-section concert-locks-panel">
        <div class="form-section-head"><h2>Vidéo et minutage — verrouillés</h2><p>Cette page pilote directement le lecteur YouTube. Les éléments ci-dessous sont donc affichés en lecture seule.</p></div>
        <div class="concert-fixed-grid">
          <div class="concert-fixed"><span class="concert-lock-icon" aria-hidden="true">🔒</span><div><strong>Vidéo YouTube</strong><code>${esc(concertBase.videoId)}</code><small>Changer de vidéo obligerait à revérifier les 19 chapitres et leurs horaires.</small></div></div>
          <div class="concert-fixed"><span class="concert-lock-icon" aria-hidden="true">🔒</span><div><strong>Durée totale</strong><code>${concertClock(concertBase.duration)}</code><small>La durée totale doit correspondre exactement à la vidéo officielle.</small></div></div>
          <div class="concert-fixed"><span class="concert-lock-icon" aria-hidden="true">🔒</span><div><strong>Nombre et ordre des chapitres</strong><code>${chapters.length} chapitres</code><small>Supprimer, ajouter ou déplacer un chapitre fausserait le minutage du concert.</small></div></div>
        </div>
      </section>
      <section class="form-section">
        <div class="form-section-head"><h2>Les ${chapters.length} chapitres</h2><p>Le <strong>titre affiché</strong> et la <strong>vignette</strong> peuvent être changés ici. Les horaires, la vidéo et l’ordre des chapitres restent verrouillés pour éviter de casser la synchronisation du concert.</p></div>
        <div class="concert-admin-list">${rows}</div>
      </section>
      <div class="page-save-footer"><div><strong>Enregistrer les titres et les vignettes</strong><p>${LOCAL_DRAFT ? 'Mode test : les titres et les vignettes modifiés sont visibles sur le site local après enregistrement.' : 'Les titres et les vignettes modifiés seront publiés sur le site ; les horaires et la vidéo restent inchangés.'}</p></div><div class="actions"><button type="button" class="btn btn-secondary" id="concert-reset">Annuler les changements</button><button type="submit" class="btn btn-primary">${LOCAL_DRAFT ? 'Enregistrer et voir en local' : 'Publier les modifications'}</button></div></div>
    </form>`;
    $('#concert-reset').addEventListener('click', () => { if (!dirty || confirm('Abandonner les modifications non enregistrées de la page Sur scène ?')) { dirty = false; render(); } });
    $('#concert-full-thumb').addEventListener('change', (event) => {
      const file = event.target.files && event.target.files[0]; if (!file) return;
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { toast('Format non reconnu : utilisez une image PNG, JPG ou WebP.', 'error'); event.target.value = ''; return; }
      if (file.size > 500 * 1024) { toast('Cette vignette dépasse 500 Ko. Utilisez une version plus légère (640 × 360 px, moins de 150 Ko conseillé).', 'error'); event.target.value = ''; return; }
      pendingFullConcertThumb = file; $('#concert-full-preview').src = URL.createObjectURL(file); markDirty(true);
    });
    $$('.concert-thumb-input').forEach((input) => input.addEventListener('change', (event) => {
      const file = event.target.files && event.target.files[0]; if (!file) return;
      const slug = input.dataset.slug; const row = input.closest('.concert-admin-row');
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { toast('Format non reconnu : utilisez une image PNG, JPG ou WebP.', 'error'); input.value = ''; return; }
      if (file.size > 500 * 1024) { toast('Cette vignette dépasse 500 Ko. Utilisez une version plus légère (640 × 360 px, moins de 150 Ko conseillé).', 'error'); input.value = ''; return; }
      pendingConcertThumbs.set(slug, file); row.querySelector('.concert-thumb-preview').src = URL.createObjectURL(file); markDirty(true);
    }));
  }

  async function saveConcert(form) {
    const titles = {};
    for (const input of $$('.concert-title-input')) {
      const value = input.value.trim();
      if (!value) throw new Error('Chaque chapitre doit avoir un titre non vide.');
      titles[input.dataset.slug] = value;
    }
    const nextImages = { ...((state.concert && state.concert.images) || {}) };
    const updates = []; let uploadNumber = 0;
    for (const [slug, file] of pendingConcertThumbs.entries()) {
      const dataUrl = await fileAsDataUrl(file);
      if (LOCAL_DRAFT) nextImages[slug] = dataUrl;
      else {
        const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[file.type];
        const target = `assets/img/uploads/chapitre-${slug}-${Date.now()}-${++uploadNumber}.${extension}`;
        updates.push({ path: target, rawBase64: dataUrl.split(',')[1] }); nextImages[slug] = target;
      }
    }
    const fullFr = $('#concert-full-label-fr').value.trim(); const fullEn = $('#concert-full-label-en').value.trim();
    const nextFull = { ...((state.concert && state.concert.full_concert) || {}), label_fr: fullFr, label_en: fullEn };
    if (pendingFullConcertThumb) {
      const file = pendingFullConcertThumb; const dataUrl = await fileAsDataUrl(file);
      if (LOCAL_DRAFT) nextFull.image = dataUrl;
      else {
        const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[file.type];
        const target = `assets/img/uploads/concert-tout-${Date.now()}.${extension}`;
        updates.push({ path: target, rawBase64: dataUrl.split(',')[1] }); nextFull.image = target;
      }
    }
    if (!nextFull.image) nextFull.image = 'assets/img/hero-poster.jpg';
    const introFr = $('#concert-intro-fr').value.trim(); const introEn = $('#concert-intro-en').value.trim();
    const nextIntros = { ...state.intros, concert: { ...(state.intros.concert || {}), fr: introFr, en: introEn } };
    const next = { ...state.concert, titres: titles, images: nextImages, full_concert: nextFull };
    updates.push({ path: FILES.concert, data: next }, { path: FILES.intros, data: nextIntros });
    await commitFiles(updates, 'Administration : modifier la page Sur scène (chapitres, texte et vignettes)');
    state.concert = next; state.intros = nextIntros; pendingConcertThumbs = new Map(); pendingFullConcertThumb = null; dirty = false;
    toast(LOCAL_DRAFT ? 'Page Sur scène enregistrée. Ouvre « Voir le site local » pour voir le résultat.' : 'Page Sur scène enregistrée. Publication en cours sur GitHub Pages.');
  }

  /* ------------------------------------------------------------------ */
  /* Page Contact, réseaux sociaux et email                              */
  /* ------------------------------------------------------------------ */

  function decodeContactEmail(code) {
    if (!Array.isArray(code) || !code.length) return '';
    try { return String.fromCharCode(...code.slice().reverse()); } catch (_) { return ''; }
  }

  function encodeContactEmail(email) {
    return email ? Array.from(email).reverse().map((char) => char.charCodeAt(0)) : [];
  }

  function contactNetworkHtml(network) {
    const iconType = network.icone || (['youtube', 'facebook', 'instagram'].includes(network.id) ? network.id : '');
    const labels = { youtube: 'YouTube', facebook: 'Facebook', instagram: 'Instagram', autre: '' };
    const nom = network.nom || '';
    return `<div class="contact-network" data-network-id="${esc(network.id)}">
      <div class="form-grid">
        <div class="field span-6"><label>Type de lien et icône automatique</label><select class="contact-network-type"><option value="youtube"${iconType === 'youtube' ? ' selected' : ''}>YouTube — icône cochon</option><option value="facebook"${iconType === 'facebook' ? ' selected' : ''}>Facebook — icône vache</option><option value="instagram"${iconType === 'instagram' ? ' selected' : ''}>Instagram — icône pyramide</option><option value="autre"${iconType === 'autre' || !iconType ? ' selected' : ''}>Lien simple — sans icône</option></select></div>
        <div class="field span-6"><label>Nom affiché</label><input class="contact-network-nom" type="text" value="${esc(nom)}" placeholder="Nom du réseau ou du lien"></div>
        <div class="field span-6"><label>Pseudo ou petit texte à droite</label><input class="contact-network-pseudo" type="text" value="${esc(network.pseudo || '')}" placeholder="@compte ou adresse du site"></div>
        <div class="field span-6"><label>Adresse du lien</label><input class="contact-network-url" type="url" value="${esc(network.url || '')}" placeholder="https://…"></div>
        <div class="contact-network-controls"><label class="contact-network-active"><input class="contact-network-visible" type="checkbox"${network.actif !== false ? ' checked' : ''}> <span>Afficher ${esc(nom || 'ce lien')} sur le site</span></label><button type="button" class="btn btn-danger contact-network-delete">Supprimer</button></div>
      </div>
    </div>`;
  }

  function renderContact() {
    const doc = lang === 'fr' ? state.contactFr : state.contactEn;
    const settings = state.reglages;
    setPage({ eyebrow: 'Contenu · Page Contact', title: 'Contact', sub: 'L’essentiel de la page Contact : titre, textes, email et réseaux sociaux.' }, true);
    const networks = (Array.isArray(settings.reseaux) ? settings.reseaux : []).map((network) => contactNetworkHtml(network)).join('');
    const email = decodeContactEmail(settings.email_code);
    viewRoot.innerHTML = `<form id="contact-form" class="form-layout" novalidate>
      <section class="form-section">
        <div class="form-section-head"><h2>L’essentiel</h2><p>${lang === 'fr' ? 'Version française' : 'English version'}</p></div>
        <div class="form-grid">
          <div class="field span-6"><label for="contact-titre">Titre de la page</label><input id="contact-titre" type="text" value="${esc(doc.titre || '')}"></div>
          <div class="field span-6"><label for="contact-carte-titre">Titre de la carte</label><input id="contact-carte-titre" type="text" value="${esc(doc.carte_titre || '')}"></div>
          <div class="field"><label for="contact-intro">Texte d’introduction</label><textarea id="contact-intro" rows="4">${esc(doc.intro || '')}</textarea></div>
          <div class="field"><label for="contact-lien-press-kit">Phrase d’orientation vers le Press kit</label><textarea id="contact-lien-press-kit" rows="2">${esc(doc.lien_press_kit || '')}</textarea></div>
          <div class="field"><label for="contact-carte-texte">Texte de la carte</label><textarea id="contact-carte-texte" rows="4">${esc(doc.carte_texte || '')}</textarea></div>
          <div class="field span-6"><label for="contact-bouton">Texte du bouton de contact</label><input id="contact-bouton" type="text" value="${esc(doc.bouton || '')}"></div>
        </div>
        <details class="advanced-fields">
          <summary>Options avancées — textes secondaires</summary>
          <div class="form-grid">
            <div class="field span-6"><label for="contact-kicker">Petite phrase au-dessus du titre</label><input id="contact-kicker" type="text" value="${esc(doc.kicker || '')}"></div>
            <div class="field span-6"><label for="contact-carte-eyebrow">Petite ligne de la carte</label><input id="contact-carte-eyebrow" type="text" value="${esc(doc.carte_eyebrow || '')}"></div>
            <div class="field span-6"><label for="contact-intro-fort">Fin de l’introduction en gras</label><textarea id="contact-intro-fort" rows="3">${esc(doc.intro_fort || '')}</textarea></div>
            <div class="field span-6"><label for="contact-note">Petite note sous le bouton</label><textarea id="contact-note" rows="3">${esc(doc.note || '')}</textarea></div>
            <div class="field span-6"><label for="contact-copie-succes">Texte affiché après la copie</label><input id="contact-copie-succes" type="text" value="${esc(doc.copie_succes || '')}"></div>
            <div class="field span-6"><label for="contact-copie-erreur">Texte si la copie automatique échoue</label><textarea id="contact-copie-erreur" rows="3">${esc(doc.copie_erreur || '')}</textarea></div>
            <div class="field span-6"><label for="contact-reseaux-titre">Titre de la colonne des réseaux</label><input id="contact-reseaux-titre" type="text" value="${esc(doc.reseaux_titre || '')}"></div>
          </div>
        </details>
      </section>
      <section class="form-section">
        <div class="form-section-head"><h2>Email de contact</h2><p>L’adresse copiée par le bouton « Prendre contact ». Elle n’est jamais affichée en clair dans la page.</p></div>
        <div class="form-grid">
          <div class="field span-6"><label for="contact-email">Adresse email</label><input id="contact-email" type="email" value="${esc(email)}" placeholder="adresse@gmail.com" autocomplete="off"><small>Laisser vide pour désactiver le bouton de contact.</small></div>
          <div class="field"><div class="info-box">Le bouton copie cette adresse dans le presse-papiers ; le visiteur la colle dans sa messagerie. Aucun service extérieur n’intervient. L’adresse est enregistrée sous forme codée et reconstituée uniquement au clic.</div></div>
        </div>
      </section>
      <details class="form-section advanced-section">
        <summary><strong>Réseaux sociaux et liens</strong><span>Ajouter, afficher ou supprimer des éléments — icône automatique selon le type</span></summary>
        <div class="contact-networks">${networks}</div>
        <button type="button" class="btn btn-secondary contact-network-add" id="contact-network-add">＋ Ajouter un réseau ou un lien</button>
      </details>
      <div class="form-footer"><p class="hint">${LOCAL_DRAFT ? 'Les modifications sont visibles sur le site local après enregistrement. Rien n’est envoyé sur GitHub.' : 'L’enregistrement met à jour la page publique après publication GitHub Pages.'}</p><div class="actions"><button type="button" class="btn btn-secondary" id="contact-reset">Annuler les changements</button><button type="submit" class="btn btn-primary">${SAVE_LABEL}</button></div></div>
    </form>`;
    $('#contact-reset').addEventListener('click', () => { if (!dirty || confirm('Abandonner les modifications non enregistrées de la page Contact ?')) { dirty = false; render(); } });
    const contactForm = $('#contact-form');
    $('#contact-network-add').addEventListener('click', () => {
      const list = contactForm.querySelector('.contact-networks');
      const uid = 'lien-' + Date.now() + '-' + (++contactNetworkSeq);
      list.insertAdjacentHTML('beforeend', contactNetworkHtml({ id: uid, nom: '', pseudo: '', url: '', actif: true, icone: '' }));
      markDirty(true);
      const row = list.lastElementChild; row.scrollIntoView({ block: 'center', behavior: 'smooth' }); row.querySelector('.contact-network-nom').focus();
    });
    contactForm.addEventListener('click', (event) => {
      const button = event.target.closest('.contact-network-delete'); if (!button) return;
      const row = button.closest('.contact-network'); const name = row.querySelector('.contact-network-nom').value.trim() || 'ce lien';
      if (confirm('Supprimer « ' + name + ' » de la page Contact ? La suppression sera appliquée avec le bouton Enregistrer.')) { row.remove(); markDirty(true); }
    });
    contactForm.addEventListener('change', (event) => {
      if (!event.target.classList.contains('contact-network-type')) return;
      const row = event.target.closest('.contact-network'); const nomInput = row.querySelector('.contact-network-nom');
      const names = { youtube: 'YouTube', facebook: 'Facebook', instagram: 'Instagram', autre: '' };
      const suggestions = ['', 'YouTube', 'Facebook', 'Instagram'];
      if (!nomInput.value.trim() || suggestions.includes(nomInput.value.trim())) nomInput.value = names[event.target.value];
      row.querySelector('.contact-network-active span').textContent = 'Afficher ' + (nomInput.value.trim() || 'ce lien') + ' sur le site';
    });
    contactForm.addEventListener('input', (event) => {
      if (!event.target.classList.contains('contact-network-nom')) return;
      const row = event.target.closest('.contact-network'); row.querySelector('.contact-network-active span').textContent = 'Afficher ' + (event.target.value.trim() || 'ce lien') + ' sur le site';
    });
  }

  async function saveContact(form) {
    const value = (id) => $('#' + id).value.trim();
    const keys = ['contact-kicker', 'contact-titre', 'contact-intro', 'contact-lien-press-kit', 'contact-intro-fort', 'contact-carte-eyebrow', 'contact-carte-titre', 'contact-carte-texte', 'contact-bouton', 'contact-copie-succes', 'contact-copie-erreur', 'contact-note', 'contact-reseaux-titre'];
    for (const id of keys) { if (!value(id)) throw new Error('Tous les textes de la page Contact sont nécessaires.'); }
    const old = lang === 'fr' ? state.contactFr : state.contactEn;
    const next = { ...old, kicker: value('contact-kicker'), titre: value('contact-titre'), intro: value('contact-intro'), lien_press_kit: value('contact-lien-press-kit'), intro_fort: value('contact-intro-fort'), carte_eyebrow: value('contact-carte-eyebrow'), carte_titre: value('contact-carte-titre'), carte_texte: value('contact-carte-texte'), bouton: value('contact-bouton'), copie_succes: value('contact-copie-succes'), copie_erreur: value('contact-copie-erreur'), note: value('contact-note'), reseaux_titre: value('contact-reseaux-titre') };
    for (const oldKey of ['bouton_lien', 'accordeon_ferme', 'accordeon_ouvert', 'formulaire_succes', 'formulaire_erreur', 'formulaire_indisponible', 'formulaire_envoi']) delete next[oldKey];
    const networks = $$('.contact-network').map((row) => {
      const read = (selector) => row.querySelector(selector).value.trim();
      const url = read('.contact-network-url'); const nom = read('.contact-network-nom'); const type = row.querySelector('.contact-network-type').value;
      if (!nom || !/^https?:\/\//i.test(url)) throw new Error('Chaque réseau ou lien doit avoir un nom et une adresse commençant par https://.');
      return { id: row.dataset.networkId, nom, pseudo: read('.contact-network-pseudo'), url, actif: row.querySelector('.contact-network-visible').checked, icone: type === 'autre' ? '' : type };
    });
    const email = value('contact-email');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('L’adresse email n’est pas valide. Exemple : adresse@gmail.com.');
    const nextSettings = { ...state.reglages, reseaux: networks, email_code: encodeContactEmail(email) };
    const key = lang === 'fr' ? 'contactFr' : 'contactEn';
    const path = lang === 'fr' ? FILES.contactFr : FILES.contactEn;
    await commitFiles([{ path, data: next }, { path: FILES.reglages, data: nextSettings }], `Administration : modifier la page Contact (${lang === 'fr' ? 'français' : 'English'})`);
    state[key] = next; state.reglages = nextSettings; dirty = false;
    toast(LOCAL_DRAFT ? 'Contact enregistré. Ouvre « Voir le site local » pour voir le résultat.' : 'Contact enregistré. Publication en cours sur GitHub Pages.');
  }

  /* ------------------------------------------------------------------ */
  /* Press kit                                                          */
  /* ------------------------------------------------------------------ */

  function youtubeIdFromUrl(value) {
    try {
      const url = new URL(String(value || '').trim());
      const host = url.hostname.replace(/^www\./, '').replace(/^m\./, '');
      let id = '';
      if (host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] || '';
      else if (['youtube.com', 'youtube-nocookie.com', 'music.youtube.com'].includes(host)) {
        if (url.pathname === '/watch') id = url.searchParams.get('v') || '';
        else { const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/); if (match) id = match[1]; }
      }
      return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : '';
    } catch (_) { return ''; }
  }

  function renderPressKit() {
    const data = state.pressKit || {};
    const languageSuffix = '_' + lang;
    const value = (field) => data[field.replace(/-/g, '_') + languageSuffix] || '';
    const versionLabel = lang === 'fr' ? 'Version française' : 'English version';
    const email = decodeContactEmail(data.contact_email_code);
    setPage({
      eyebrow: 'Contenu · Page professionnelle',
      title: 'Press kit',
      sub: 'La page destinée aux professionnels, aux organisateurs et à la presse : chaque tuile regroupe ses textes et son réglage commun. Les deux langues se modifient séparément.'
    }, true);
    viewRoot.innerHTML = `<form id="presskit-form" class="form-layout presskit-form" novalidate>
      <section class="form-section">
        <div class="form-section-head"><h2>En-tête de la page</h2><p>${versionLabel} — le sélecteur Français / English en haut à droite change les textes de la page.</p></div>
        <div class="form-grid">
          <div class="field span-6"><label for="press-kit-kicker">Petite phrase au-dessus du titre</label><input id="press-kit-kicker" type="text" value="${esc(value('kicker'))}" placeholder="Professionnels · Organisateurs · Presse"></div>
          <div class="field"><label for="press-kit-intro">Texte d’introduction</label><textarea id="press-kit-intro" rows="3">${esc(value('intro'))}</textarea></div>
        </div>
      </section>
      <section class="form-section">
        <div class="form-section-head"><h2>Tuile vidéo best-of</h2><p>${versionLabel} — le titre et le texte changent avec la langue. L’adresse de la vidéo est commune aux deux langues.</p></div>
        <div class="form-grid">
          <div class="field"><label for="press-kit-video-titre">Titre de la vidéo best-of</label><input id="press-kit-video-titre" type="text" value="${esc(value('video-titre'))}" placeholder="Best-of — Live at Bel Ébat"></div>
          <div class="field"><label for="press-kit-video-texte">Texte à côté de la vidéo</label><textarea id="press-kit-video-texte" rows="4">${esc(value('video-texte'))}</textarea></div>
          <div class="field"><label for="press-kit-video-url">Adresse de la vidéo best-of</label><input id="press-kit-video-url" type="url" value="${esc(data.video_url || '')}" placeholder="https://www.youtube.com/watch?v=…" autocomplete="off"><small>Adresse YouTube de la vidéo présentée dans cette tuile. La vidéo du concert intégral reste dans la rubrique Sur scène.</small></div>
        </div>
      </section>
      <section class="form-section">
        <div class="form-section-head"><h2>Tuile Charade Breeze Bend</h2><p>${versionLabel} — la présentation professionnelle du groupe : ce texte doit être rédigé pour les professionnels (organisateurs, salles et presse).</p></div>
        <div class="form-grid">
          <div class="field"><label for="press-kit-presentation-titre">Titre de la présentation</label><input id="press-kit-presentation-titre" type="text" value="${esc(value('presentation-titre'))}" placeholder="Charade Breeze Bend"></div>
          <div class="field"><label for="press-kit-presentation">Présentation professionnelle du groupe</label><textarea id="press-kit-presentation" rows="6">${esc(value('presentation'))}</textarea><small>Texte écrit pour les professionnels. Laissez une ligne vide entre deux paragraphes.</small></div>
        </div>
      </section>
      <section class="form-section">
        <div class="form-section-head"><h2>Tuile Le press kit</h2><p>${versionLabel} — le titre, le texte et le libellé du bouton changent avec la langue. Le lien Google Drive est commun aux deux langues.</p></div>
        <div class="form-grid">
          <div class="field span-6"><label for="press-kit-download-titre">Titre de la tuile Le press kit</label><input id="press-kit-download-titre" type="text" value="${esc(value('download-titre'))}" placeholder="Le press kit"></div>
          <div class="field span-6"><label for="press-kit-download-bouton">Libellé du bouton de téléchargement</label><input id="press-kit-download-bouton" type="text" value="${esc(value('download-bouton'))}" placeholder="Télécharger le press kit"></div>
          <div class="field"><label for="press-kit-download-texte">Texte de la tuile de téléchargement</label><textarea id="press-kit-download-texte" rows="3">${esc(value('download-texte'))}</textarea></div>
          <div class="field"><label for="press-kit-download-url">Lien Google Drive du Press kit</label><input id="press-kit-download-url" type="url" value="${esc(data.download_url || '')}" placeholder="https://drive.google.com/drive/folders/…" autocomplete="off"><small>Collez ici le lien de partage du dossier Google Drive. Il doit commencer par https://drive.google.com/. Tous les documents utiles (dossier technique, plan de scène, photos, images HD) restent dans ce dossier : le site n’en héberge aucun.</small></div>
          <div class="field"><div class="info-box">Tant que ce lien est vide, la tuile reste visible sur la page publique, mais son bouton est désactivé.</div></div>
        </div>
      </section>
      <section class="form-section">
        <div class="form-section-head"><h2>Tuile contact</h2><p>${versionLabel} — les textes changent avec la langue. L’adresse email professionnelle est commune aux deux langues.</p></div>
        <div class="form-grid">
          <div class="field span-6"><label for="press-kit-contact-titre">Titre du bloc contact</label><input id="press-kit-contact-titre" type="text" value="${esc(value('contact-titre'))}" placeholder="Parlons de votre événement"></div>
          <div class="field span-6"><label for="press-kit-contact-bouton">Libellé du bouton de contact</label><input id="press-kit-contact-bouton" type="text" value="${esc(value('contact-bouton'))}" placeholder="Écrire au groupe"></div>
          <div class="field span-6"><label for="press-kit-contact-texte">Texte du bloc contact</label><textarea id="press-kit-contact-texte" rows="4">${esc(value('contact-texte'))}</textarea></div>
          <div class="field span-6"><label for="press-kit-contact-note">Petite note sous le bouton de contact</label><textarea id="press-kit-contact-note" rows="4">${esc(value('contact-note'))}</textarea></div>
          <div class="field"><label for="press-kit-contact-email">Adresse email pour les professionnels (facultatif)</label><input id="press-kit-contact-email" type="email" value="${esc(email)}" placeholder="adresse@gmail.com" autocomplete="off"><small>Laisser vide pour utiliser l’adresse email du groupe, définie dans la rubrique Contact. L’adresse est enregistrée sous forme codée et jamais affichée en clair dans la page.</small></div>
          <div class="field"><div class="info-box">Le bouton de contact copie cette adresse dans le presse-papiers : le visiteur la colle ensuite dans sa messagerie. Aucun service extérieur n’intervient et aucun message n’est envoyé directement depuis le site.</div></div>
        </div>
      </section>
      <section class="form-section">
        <div class="form-section-head"><h2>Affichage dans le menu</h2><p>Ce réglage est commun aux deux langues.</p></div>
        <div class="field presskit-menu-field">
          <label class="presskit-check" for="press-kit-menu"><input id="press-kit-menu" type="checkbox"${data.menu !== false ? ' checked' : ''}> <span>Afficher l’onglet « Press kit » dans le menu principal</span></label>
          <small>En décochant cette case, la page reste accessible par son adresse directe, mais l’onglet disparaît du menu du site.</small>
        </div>
      </section>
      <div class="form-footer"><p class="hint">${LOCAL_DRAFT ? 'Les modifications sont visibles sur le site local après enregistrement. Rien n’est envoyé sur GitHub.' : 'L’enregistrement met à jour la page publique après publication GitHub Pages.'}</p><div class="actions"><button type="button" class="btn btn-secondary" id="presskit-reset">Annuler les changements</button><button type="submit" class="btn btn-primary">${SAVE_LABEL}</button></div></div>
    </form>`;

    $('#presskit-reset').addEventListener('click', () => {
      if (!dirty || confirm('Abandonner les modifications non enregistrées du Press kit ?')) { dirty = false; render(); }
    });
  }

  async function savePressKit(form) {
    const value = (id) => $('#' + id, form).value.trim();
    const fields = ['kicker', 'intro', 'video-titre', 'video-texte', 'presentation-titre', 'presentation', 'download-titre', 'download-texte', 'download-bouton', 'contact-titre', 'contact-texte', 'contact-bouton', 'contact-note'];
    const next = { ...state.pressKit };
    for (const field of fields) {
      const text = value('press-kit-' + field);
      if (!text) throw new Error('Tous les textes du Press kit dans la langue choisie sont nécessaires.');
      next[field.replace(/-/g, '_') + '_' + lang] = text;
    }
    const videoUrl = value('press-kit-video-url');
    if (!youtubeIdFromUrl(videoUrl)) throw new Error('L’adresse de la vidéo best-of doit être une adresse YouTube valide.');
    next.video_url = videoUrl;
    const downloadUrl = value('press-kit-download-url');
    if (downloadUrl && !/^https:\/\/drive\.google\.com\/\S+$/i.test(downloadUrl)) throw new Error('Le lien du Press kit doit être une adresse Google Drive commençant par https://drive.google.com/.');
    next.download_url = downloadUrl;
    next.menu = $('#press-kit-menu', form).checked;
    const email = value('press-kit-contact-email');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('L’adresse email pour les professionnels n’est pas valide. Exemple : adresse@gmail.com.');
    next.contact_email_code = encodeContactEmail(email);
    for (const oldKey of ['documents', 'documents_titre_fr', 'documents_titre_en', 'documents_intro_fr', 'documents_intro_en']) delete next[oldKey];
    await commitFiles([{ path: FILES.pressKit, data: next }], `Administration : modifier le Press kit (${lang === 'fr' ? 'français' : 'English'})`);
    state.pressKit = next;
    dirty = false;
    toast(LOCAL_DRAFT ? 'Press kit enregistré. Ouvre « Voir le site local » pour voir le résultat.' : 'Press kit enregistré. Publication en cours sur GitHub Pages.');
  }

  /* ------------------------------------------------------------------ */
  /* Mentions légales & CGU                                              */
  /* ------------------------------------------------------------------ */

  function renderLegal() {
    const doc = lang === 'fr' ? state.legalFr : state.legalEn;
    setPage({ eyebrow: 'Contenu · Pages légales', title: 'Mentions légales', sub: 'Le contenu des pages Mentions légales & CGU. Les deux langues se modifient séparément.' }, true);
    const sections = (doc.sections || []).map((section, index) => `<section class="form-section">
      <div class="form-section-head"><h2>${index + 1}. ${esc(section.titre)}</h2></div>
      <div class="form-grid">
        <div class="field"><label for="legal-title-${index}">Titre de la rubrique</label><input id="legal-title-${index}" type="text" value="${esc(section.titre)}"></div>
        <div class="field"><label for="legal-text-${index}">Texte de la rubrique</label><textarea id="legal-text-${index}" rows="${Math.min(18, Math.max(5, Math.ceil(section.texte.length / 95)))}">${esc(section.texte)}</textarea></div>
      </div>
    </section>`).join('');
    viewRoot.innerHTML = `<form id="legal-form" class="form-layout" novalidate>
      <section class="form-section">
        <div class="form-section-head"><h2>En-tête de la page</h2><p>${lang === 'fr' ? 'Version française' : 'English version'}</p></div>
        <div class="form-grid">
          <div class="field span-6"><label for="legal-kicker">Petite ligne au-dessus du titre</label><input id="legal-kicker" type="text" value="${esc(doc.kicker)}"></div>
          <div class="field span-6"><label for="legal-updated">Date de mise à jour</label><input id="legal-updated" type="text" value="${esc(doc.mise_a_jour)}"></div>
          <div class="field span-6"><label for="legal-main-title">Grand titre</label><textarea id="legal-main-title" rows="2">${esc(doc.titre)}</textarea><small>Vous pouvez passer à la ligne entre « Mentions légales » et « CGU ».</small></div>
          <div class="field span-6"><label for="legal-intro">Texte d’introduction (encadré)</label><textarea id="legal-intro" rows="4">${esc(doc.intro)}</textarea></div>
          <div class="field"><div class="info-box">Mise en forme acceptée dans les textes : <code>**texte en gras**</code> et les liens <code>[nom du lien](https://adresse.fr)</code>. Pour une liste, mettre chaque ligne commençant par <code>- </code>, avec une ligne vide avant et après la liste. Conserver une ligne vide entre deux paragraphes.</div></div>
        </div>
      </section>
      ${sections}
      <div class="form-footer"><p class="hint">${LOCAL_DRAFT ? 'Votre essai est conservé dans ce navigateur. Le site public ne change pas.' : 'L’enregistrement met à jour la page publique correspondante après publication GitHub Pages.'}</p><div class="actions"><button type="button" class="btn btn-secondary" id="legal-reset">Annuler les changements</button><button type="submit" class="btn btn-primary">${SAVE_LABEL}</button></div></div>
    </form>`;
    $('#legal-reset').addEventListener('click', () => { if (!dirty || confirm('Abandonner les modifications non enregistrées ?')) { dirty = false; render(); } });
  }

  async function saveLegal(form) {
    const doc = lang === 'fr' ? state.legalFr : state.legalEn;
    const value = (id) => $('#' + id).value.trim();
    const next = { ...doc, kicker: value('legal-kicker'), titre: value('legal-main-title'), mise_a_jour: value('legal-updated'), intro: value('legal-intro') };
    if (!next.kicker || !next.titre || !next.mise_a_jour || !next.intro) throw new Error('Tous les champs d’en-tête des mentions légales sont nécessaires.');
    next.sections = (doc.sections || []).map((section, index) => ({ ...section, titre: value('legal-title-' + index), texte: value('legal-text-' + index) }));
    if (next.sections.some((section) => !section.titre || !section.texte)) throw new Error('Chaque rubrique légale doit avoir un titre et un texte.');
    const key = lang === 'fr' ? 'legalFr' : 'legalEn';
    const path = lang === 'fr' ? FILES.legalFr : FILES.legalEn;
    await commitFiles([{ path, data: next }], `Administration : modifier les mentions légales (${lang === 'fr' ? 'français' : 'English'})`);
    state[key] = next;
    dirty = false;
    toast(LOCAL_DRAFT ? 'Essai local enregistré pour les mentions légales.' : 'Mentions légales enregistrées. Publication en cours sur GitHub Pages.');
  }

  /* ------------------------------------------------------------------ */
  /* Pages personnalisées                                                */
  /* ------------------------------------------------------------------ */

  function slugifyPage(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'nouvelle-page';
  }

  function renderPages() {
    pageDraft = null; editingPageIndex = null;
    setPage({ eyebrow: 'Contenu · Pages personnalisées', title: 'Pages', sub: 'Créer des pages supplémentaires avec des blocs de texte, des encadrés ou des diaporamas. Les pages historiques du site sont protégées.' }, false);
    const pages = state.pages;
    const rows = pages.length ? pages.map((page, index) => `<article class="admin-event page-row">
      <div class="event-datebox"><strong>${String(index + 1).padStart(2, '0')}</strong><span>Page</span></div>
      <div class="event-info"><div class="event-topline"><span class="badge ${page.publie === false ? 'badge-off' : 'badge-on'}">${page.publie === false ? 'Masquée' : 'Publiée'}</span>${page.menu ? '<span class="badge badge-warn">Dans le menu</span>' : '<span class="badge badge-off">Hors menu</span>'}</div><h2 class="event-title">${esc(page.titre)}</h2><p class="event-place">#page/${esc(page.slug)} · ${page.sections.length} bloc${page.sections.length > 1 ? 's' : ''}</p></div>
      <div class="event-actions"><button type="button" class="btn btn-secondary" data-page-action="edit" data-index="${index}">Modifier</button><button type="button" class="btn btn-danger" data-page-action="delete" data-index="${index}">Supprimer</button></div>
    </article>`).join('') : '<div class="empty-state"><strong>Aucune page personnalisée</strong>Vous pouvez en créer une quand vous en aurez besoin. Le site fonctionne très bien sans.</div>';
    viewRoot.innerHTML = `<div class="section-bar"><p class="section-summary"><strong>${pages.length}</strong> page${pages.length > 1 ? 's' : ''} personnalisée${pages.length > 1 ? 's' : ''} · les pages historiques sont protégées</p><button type="button" class="btn btn-primary" id="page-add"><span class="btn-plus" aria-hidden="true">＋</span> Nouvelle page</button></div><div class="event-list">${rows}</div>`;
    $('#page-add').addEventListener('click', () => { pageDraft = { slug: '', titre: '', menu: false, publie: true, sections: [] }; editingPageIndex = null; dirty = false; render(); });
  }

  function pageClickHandler(event) {
    const action = event.target.closest('[data-page-action]');
    if (action) {
      const index = Number(action.dataset.index);
      if (action.dataset.pageAction === 'edit') { pageDraft = JSON.parse(JSON.stringify(state.pages[index])); pageDraft.sections.forEach((s) => { if (s.type === 'box') { s.type = 'texte'; s.encadre = true; } if (s.type === 'texte' && typeof s.encadre !== 'boolean') s.encadre = false; s._files = []; }); editingPageIndex = index; dirty = false; render(); }
      if (action.dataset.pageAction === 'delete') openDeletePageModal(index);
      return;
    }
    const add = event.target.closest('[data-add-section]');
    if (add) {
      syncPageDraft();
      const type = add.dataset.addSection;
      pageDraft.sections.push({ type, titre: '', texte: '', ...(type === 'texte' ? { encadre: false, bouton_texte: '', bouton_lien: '' } : { images: [], legende: '', _files: [] }) });
      markDirty(true); render(); return;
    }
    const remove = event.target.closest('[data-remove-section]');
    if (remove) {
      syncPageDraft(); const index = Number(remove.dataset.removeSection);
      if (confirm('Retirer ce bloc de la page ?')) { pageDraft.sections.splice(index, 1); markDirty(true); render(); }
      return;
    }
    const move = event.target.closest('[data-move-section]');
    if (move) {
      syncPageDraft(); const index = Number(move.dataset.index); const dir = move.dataset.moveSection === 'up' ? -1 : 1;
      if (index + dir >= 0 && index + dir < pageDraft.sections.length) { const temp = pageDraft.sections[index]; pageDraft.sections[index] = pageDraft.sections[index + dir]; pageDraft.sections[index + dir] = temp; markDirty(true); render(); }
      return;
    }
    const removeImage = event.target.closest('[data-remove-image]');
    if (removeImage) {
      syncPageDraft(); const index = Number(removeImage.dataset.section); const [kind, raw] = removeImage.dataset.removeImage.split(':');
      if (kind === 'file') pageDraft.sections[index]._files.splice(Number(raw), 1); else pageDraft.sections[index].images.splice(Number(raw), 1);
      markDirty(true); render(); return;
    }
    const removePage = event.target.closest('[data-delete-page-confirm]');
    if (removePage) return;
    const save = event.target.closest('#page-save');
    if (save) { savePage().catch((error) => toast(readableError(error), 'error')); return; }
    const cancel = event.target.closest('#page-cancel');
    if (cancel) {
      if (!dirty || confirm('Abandonner les modifications de cette page ?')) { pageDraft = null; editingPageIndex = null; dirty = false; render(); }
    }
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

  function pageSectionHtml(section, index, total) {
    const names = { texte: 'Texte', video: 'Vidéo YouTube', diaporama: 'Diaporama' };
    let body = '';
    if (section.type === 'texte') body = `<div class="field span-6"><label>Titre du bloc</label><input data-field="titre" type="text" value="${esc(section.titre || '')}"></div><div class="field span-6"><label for="page-block-style-${index}">Présentation</label><select id="page-block-style-${index}" data-field="encadre"><option value="normal"${section.encadre ? '' : ' selected'}>Texte normal</option><option value="encadre"${section.encadre ? ' selected' : ''}>Encadré — information mise en valeur</option></select><small>L’encadré ajoute un trait couleur sur le côté gauche.</small></div><div class="field"><label>Texte</label><textarea data-field="texte" rows="7">${esc(section.texte || '')}</textarea><small>Une ligne vide sépare deux paragraphes.</small></div><div class="field span-6"><label>Texte du bouton (facultatif)</label><input data-field="bouton_texte" type="text" value="${esc(section.bouton_texte || '')}" placeholder="En savoir plus"></div><div class="field span-6"><label>Lien du bouton (facultatif)</label><input data-field="bouton_lien" type="url" value="${esc(section.bouton_lien || '')}" placeholder="https://…"><small>Le bouton n’apparaît que si un texte et un lien sont renseignés.</small></div>`;
    if (section.type === 'video') body = `<div class="field span-6"><label>Titre du bloc (facultatif)</label><input data-field="titre" type="text" value="${esc(section.titre || '')}" placeholder="Exemple : Revivez le concert"></div><div class="field span-6"><label>Lien de la vidéo YouTube</label><input data-field="video_url" type="url" value="${esc(section.video_url || '')}" placeholder="https://www.youtube.com/watch?v=…" required><small>Lien YouTube normal, court, Shorts ou intégré. La vidéo s’affiche à l’emplacement du bloc.</small></div><div class="field"><label>Texte sous la vidéo (facultatif)</label><textarea data-field="texte" rows="5">${esc(section.texte || '')}</textarea><small>Une ligne vide sépare deux paragraphes.</small></div>`;
    if (section.type === 'diaporama') {
      const mediaUrl = (path) => /^(?:[a-z][a-z0-9+.-]*:|\/|\.\.?\/)/i.test(String(path || '')) ? path : '../' + path;
      const thumbs = (section.images || []).map((src, i) => `<div class="slideshow-admin-item"><img src="${esc(mediaUrl(src))}" alt=""><button type="button" data-remove-image="saved:${i}" data-section="${index}">Retirer</button></div>`).join('') + (section._files || []).map((file, i) => `<div class="slideshow-admin-item"><img src="${esc(URL.createObjectURL(file))}" alt=""><button type="button" data-remove-image="file:${i}" data-section="${index}">Retirer</button></div>`).join('');
      body = `<div class="field"><label>Titre du diaporama (facultatif)</label><input data-field="titre" type="text" value="${esc(section.titre || '')}"></div><div class="field"><label>Légende commune (facultatif)</label><input data-field="legende" type="text" value="${esc(section.legende || '')}"></div><div class="field"><label>Photos du diaporama</label><div class="slideshow-admin-grid">${thumbs || '<span class="slideshow-admin-empty">Aucune photo pour l’instant.</span>'}</div><input type="file" class="slideshow-file-input" data-section="${index}" accept="image/png,image/jpeg,image/webp" multiple><small>PNG, JPG ou WebP · 3 Mo maximum par photo. Elles défileront automatiquement avec des boutons précédent/suivant.</small></div>`;
    }
    return `<section class="page-block-edit" data-type="${section.type}" data-index="${index}"><header class="page-block-head"><div><span class="eyebrow">Bloc ${index + 1} / ${total}</span><h3>${names[section.type]}</h3></div><div class="page-block-tools"><button type="button" data-move-section="up" data-index="${index}" ${index === 0 ? 'disabled' : ''} aria-label="Monter le bloc">↑ Monter</button><button type="button" data-move-section="down" data-index="${index}" ${index === total - 1 ? 'disabled' : ''} aria-label="Descendre le bloc">↓ Descendre</button><button type="button" class="page-block-remove" data-remove-section="${index}">Retirer</button></div></header><div class="form-grid">${body}</div></section>`;
  }

  function syncPageDraft() {
    if (!pageDraft) return;
    pageDraft.titre = $('#page-titre').value.trim();
    pageDraft.slug = $('#page-slug').value.trim();
    pageDraft.menu = $('#page-menu').value === 'on';
    pageDraft.sections = $$('.page-block-edit').map((section, index) => {
      const read = (name) => { const field = section.querySelector(`[data-field="${name}"]`); return field ? field.value.trim() : ''; };
      const old = pageDraft.sections[index];
      if (old.type === 'diaporama') return { ...old, type: section.dataset.type, titre: read('titre'), legende: read('legende'), images: old.images || [], _files: old._files || [] };
      if (old.type === 'video') return { ...old, type: section.dataset.type, titre: read('titre'), video_url: read('video_url'), texte: read('texte') };
      return { ...old, type: section.dataset.type, titre: read('titre'), texte: read('texte'), encadre: read('encadre') === 'encadre', bouton_texte: read('bouton_texte'), bouton_lien: read('bouton_lien') };
    });
  }

  function renderPageEditor() {
    const isNew = editingPageIndex === null;
    setPage({ eyebrow: 'Contenu · Pages personnalisées', title: isNew ? 'Nouvelle page' : 'Modifier la page', sub: 'Deux étapes simples : les informations de la page, puis ses blocs de contenu.' }, false);
    const blocks = pageDraft.sections.map((section, index) => pageSectionHtml(section, index, pageDraft.sections.length)).join('');
    viewRoot.innerHTML = `<div class="form-layout page-editor"><section class="form-section page-editor-info"><div class="form-section-head"><h2><span class="page-step">1</span>Informations de la page</h2><p>Le contenu d’une page personnalisée est le même dans les versions française et anglaise.</p></div><div class="form-grid"><div class="field span-6"><label for="page-titre">Titre de la page</label><input id="page-titre" type="text" value="${esc(pageDraft.titre || '')}" placeholder="Exemple : Actualités"></div><div class="field span-6"><label for="page-slug">Adresse de la page (fin de l’URL)</label><input id="page-slug" type="text" value="${esc(pageDraft.slug || '')}" placeholder="adresse-simple" autocomplete="off"><small class="address-help">Exemple : <strong>monsite.fr/adresse-simple</strong>. Lettres minuscules, chiffres et tirets uniquement. Adresse complète de cette page : <strong id="page-address-preview">${esc(PUBLIC_URL)}#page/${esc(pageDraft.slug || 'adresse-simple')}</strong></small></div><div class="field span-6"><label for="page-menu">Affichage dans le menu principal</label><select id="page-menu"><option value="off"${pageDraft.menu ? '' : ' selected'}>Hors menu — accessible par son adresse seulement</option><option value="on"${pageDraft.menu ? ' selected' : ''}>Ajouter dans le menu principal</option></select></div></div></section><div class="page-blocks-intro"><span class="page-step">2</span><div><h2>Contenu de la page</h2><p>Choisissez d’abord le type de bloc à ajouter : il apparaîtra juste en dessous. Vous pourrez ensuite le remplir, le déplacer ou le retirer.</p></div></div><div class="page-add-blocks"><strong>Choisir un bloc à ajouter :</strong><button type="button" class="btn btn-secondary" data-add-section="texte">＋ Texte</button><button type="button" class="btn btn-secondary" data-add-section="video">＋ Vidéo YouTube</button><button type="button" class="btn btn-secondary" data-add-section="diaporama">＋ Diaporama d’images</button></div><div class="page-blocks">${blocks || '<div class="empty-state"><strong>Aucun bloc pour l’instant</strong>Cliquez sur l’un des trois choix ci-dessus : le bloc apparaîtra ici.</div>'}</div><div class="page-save-footer"><div><strong>Enregistrer la page</strong><p>${LOCAL_DRAFT ? 'Mode test : la page est enregistrée sur cet ordinateur uniquement. Le vrai site ne change pas.' : 'La page et son éventuel lien dans le menu seront publiés sur le site.'}</p></div><div class="actions"><button type="button" class="btn btn-secondary" id="page-cancel">Quitter sans enregistrer</button><button type="button" class="btn btn-primary" id="page-save">${LOCAL_DRAFT ? 'Enregistrer et voir en local' : 'Publier la page'}</button></div></div></div>`;
    $('#page-titre').addEventListener('input', (event) => { markDirty(true); if (isNew && !pageDraft.slug) { $('#page-slug').value = slugifyPage(event.target.value); $('#page-address-preview').textContent = PUBLIC_URL + '#page/' + $('#page-slug').value; } });
    $('#page-slug').addEventListener('input', () => { markDirty(true); $('#page-address-preview').textContent = PUBLIC_URL + '#page/' + (slugifyPage($('#page-slug').value) || 'adresse-simple'); });
    $('#page-menu').addEventListener('change', () => markDirty(true));
    $$('.page-block-edit, .page-add-blocks, #page-cancel, #page-save').forEach((node) => node.addEventListener('input', () => markDirty(true)));
    $$('.slideshow-file-input').forEach((input) => input.addEventListener('change', (event) => {
      syncPageDraft(); const index = Number(input.dataset.section); const files = Array.from(input.files || []); const valid = [];
      for (const file of files) { if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { toast('Format non reconnu : utilisez PNG, JPG ou WebP.', 'error'); continue; } if (file.size > 3 * 1024 * 1024) { toast('« ' + file.name + ' » dépasse 3 Mo et n’a pas été ajoutée.', 'error'); continue; } valid.push(file); }
      pageDraft.sections[index]._files.push(...valid); markDirty(true); render();
    }));
  }

  async function savePage() {
    syncPageDraft();
    if (!pageDraft.titre) throw new Error('Donnez un titre à la page.');
    pageDraft.slug = slugifyPage(pageDraft.slug || pageDraft.titre);
    if (state.pages.some((page, index) => page.slug === pageDraft.slug && index !== editingPageIndex)) throw new Error('Cette adresse simple est déjà utilisée par une autre page. Choisissez-en une autre.');
    if (!pageDraft.sections.length) throw new Error('Ajoutez au moins un bloc de contenu.');
    const updates = []; const savedSections = []; let fileNumber = 0;
    for (const section of pageDraft.sections) {
      const clean = { type: section.type, titre: section.titre || '' };
      if (section.type === 'texte') { clean.texte = section.texte || ''; clean.encadre = section.encadre === true; clean.bouton_texte = section.bouton_texte || ''; clean.bouton_lien = section.bouton_lien || ''; if (!clean.texte && !clean.titre) throw new Error('Un bloc Texte est vide : ajoutez un titre ou un texte, ou retirez-le.'); if (clean.bouton_lien && !/^https?:\/\/.+/i.test(clean.bouton_lien)) throw new Error('Le lien d’un bouton doit commencer par https://.'); if (clean.bouton_lien && !clean.bouton_texte) throw new Error('Donnez aussi un texte au bouton.'); if (clean.bouton_texte && !clean.bouton_lien) throw new Error('Ajoutez le lien du bouton, ou effacez son texte.'); }
      if (section.type === 'video') { clean.texte = section.texte || ''; clean.video_url = section.video_url || ''; if (!youtubeIdFromUrl(clean.video_url)) throw new Error('Le lien de la vidéo doit être une adresse YouTube valide (youtube.com/watch?v=… ou youtu.be/…).'); }
      if (section.type === 'diaporama') { clean.legende = section.legende || ''; clean.images = [...(section.images || [])];
        for (const file of section._files || []) { const dataUrl = await fileAsDataUrl(file); if (LOCAL_DRAFT) clean.images.push(dataUrl); else { const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[file.type]; const target = `assets/img/uploads/page-${pageDraft.slug}-${Date.now()}-${++fileNumber}.${extension}`; updates.push({ path: target, rawBase64: dataUrl.split(',')[1] }); clean.images.push(target); } }
        if (!clean.images.length) throw new Error('Ajoutez au moins une image au diaporama.');
      }
      savedSections.push(clean);
    }
    const page = { slug: pageDraft.slug, titre: pageDraft.titre, menu: pageDraft.menu, publie: true, sections: savedSections };
    const nextPages = state.pages.slice(); if (editingPageIndex === null) nextPages.push(page); else nextPages[editingPageIndex] = page;
    updates.push({ path: FILES.pages, data: nextPages });
    await commitFiles(updates, `Administration : ${editingPageIndex === null ? 'créer' : 'modifier'} la page « ${page.titre} »`);
    state.pages = nextPages; pageDraft = null; editingPageIndex = null; dirty = false;
    toast(LOCAL_DRAFT ? 'Page enregistrée pour tester.' : 'Page enregistrée. Publication en cours sur GitHub Pages.'); render();
  }

  function openDeletePageModal(index) {
    const page = state.pages[index]; if (!page) return;
    modalRoot.innerHTML = `<div class="modal-backdrop"><div class="modal modal-small" role="dialog" aria-modal="true" aria-labelledby="delete-page-title"><div class="modal-head"><div><p class="eyebrow">Suppression définitive</p><h2 id="delete-page-title">Supprimer cette page ?</h2></div><button type="button" class="modal-close" aria-label="Fermer">×</button></div><div class="modal-body"><p class="delete-summary"><strong>${esc(page.titre)}</strong><br>#page/${esc(page.slug)}</p><p>La page et tous ses blocs seront retirés du site public. Pour confirmer, recopiez son titre exact ci-dessous.</p><label for="delete-page-input">Titre de la page à supprimer</label><input id="delete-page-input" type="text" autocomplete="off" placeholder="${esc(page.titre)}"><p class="form-error" id="delete-page-error" role="alert" hidden></p></div><div class="modal-foot"><button type="button" class="btn btn-secondary" data-close-modal>Annuler</button><button type="button" class="btn btn-danger" id="delete-page-confirm" disabled>Supprimer définitivement</button></div></div></div>`;
    modalDirty = false; document.body.style.overflow = 'hidden';
    const input = $('#delete-page-input'); const confirm = $('#delete-page-confirm');
    input.addEventListener('input', () => { confirm.disabled = input.value.trim() !== page.titre; });
    confirm.addEventListener('click', async () => {
      const button = confirm; const errorBox = $('#delete-page-error');
      if (saving) return;
      try { saving = true; busyButton(button, true, 'Suppression…'); const nextPages = state.pages.filter((_, at) => at !== index); await commitFiles([{ path: FILES.pages, data: nextPages }], `Administration : supprimer la page « ${page.titre} »`); state.pages = nextPages; saving = false; closeModal(true); toast('Page supprimée.'); render(); }
      catch (error) { saving = false; busyButton(button, false); button.disabled = input.value.trim() !== page.titre; errorBox.textContent = readableError(error); errorBox.hidden = false; }
    });
    requestAnimationFrame(() => input.focus());
  }

  /* ------------------------------------------------------------------ */
  /* Portfolio                                                           */
  /* ------------------------------------------------------------------ */

  function portfolioPreviewUrl(photo) {
    if (photo && photo.preview) return photo.preview;
    const value = photo && photo.src ? photo.src : '';
    return /^(?:[a-z][a-z0-9+.-]*:|\/|\.\.?\/)/i.test(value) ? value : '../' + value;
  }

  function loadLocalImage(dataUrl) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Impossible de préparer cette image. Choisissez une photo JPG, PNG ou WebP valide.'));
      image.src = dataUrl;
    });
  }

  async function localPhotoData(file, dataUrl) {
    const source = dataUrl || await fileAsDataUrl(file);
    // En mode test, les grosses photos sont allégées pour tenir dans le stockage du navigateur.
    if (file.size <= 320 * 1024) return source;
    const image = await loadLocalImage(source);
    const maxSide = 1600;
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL(file.type === 'image/png' ? 'image/webp' : 'image/jpeg', 0.82);
  }

  function renderPortfolio() {
    if (!portfolioDraft) portfolioDraft = { titre: state.portfolio.titre || '', accroche: state.portfolio.accroche || '', photos: (Array.isArray(state.portfolio.photos) ? state.portfolio.photos : []).map((src) => ({ src })) };
    setPage({ eyebrow: 'Contenu · Galerie', title: 'Portfolio', sub: 'Les textes et les photographies de la galerie. Les photos sont communes aux versions française et anglaise.' }, false);
    const photos = portfolioDraft.photos;
    const cards = photos.map((photo, index) => `<article class="portfolio-edit-card">
      <div class="portfolio-edit-image"><img src="${esc(portfolioPreviewUrl(photo))}" alt="" loading="lazy"><span class="portfolio-edit-number">${String(index + 1).padStart(2, '0')}</span></div>
      <div class="portfolio-edit-tools"><button type="button" data-portfolio-move="-1" data-index="${index}" ${index === 0 ? 'disabled' : ''} aria-label="Placer la photo ${index + 1} plus tôt" title="Plus tôt">←</button><button type="button" data-portfolio-move="1" data-index="${index}" ${index === photos.length - 1 ? 'disabled' : ''} aria-label="Placer la photo ${index + 1} plus tard" title="Plus tard">→</button><button type="button" class="portfolio-edit-delete" data-portfolio-delete="${index}" aria-label="Supprimer la photo ${index + 1}">Supprimer</button></div>
    </article>`).join('');
    viewRoot.innerHTML = `<div class="form-layout portfolio-manager">
      <section class="form-section">
        <div class="form-section-head"><h2>Textes du portfolio</h2><p>Le titre et la petite phrase au-dessus de la galerie.</p></div>
        <div class="form-grid">
          <div class="field span-6"><label for="portfolio-titre">Titre de la page</label><input id="portfolio-titre" type="text" value="${esc(portfolioDraft.titre)}" placeholder="Portfolio"></div>
          <div class="field span-6"><label for="portfolio-accroche">Petite phrase au-dessus du titre</label><input id="portfolio-accroche" type="text" value="${esc(portfolioDraft.accroche)}" placeholder="Exposed in the light"></div>
        </div>
        <details class="advanced-fields"><summary>Options avancées — texte d’introduction et crédits photo</summary><div class="form-grid">
          <div class="field"><label for="portfolio-intro-fr">Texte d’introduction en français</label><textarea id="portfolio-intro-fr" rows="3">${esc(state.intros.portfolio.fr || '')}</textarea></div>
          <div class="field"><label for="portfolio-intro-en">Texte d’introduction en anglais</label><textarea id="portfolio-intro-en" rows="3">${esc(state.intros.portfolio.en || '')}</textarea></div>
          <div class="field"><label for="portfolio-credits">Crédits photo (facultatif)</label><input id="portfolio-credits" type="text" value="${esc(state.intros.portfolio.credits || '')}" placeholder="Photos : Nom du photographe"><small>Affiché en petit sous la galerie. Laisser vide pour ne rien afficher.</small></div>
        </div></details>
      </section>
      <section class="form-section">
        <div class="form-section-head portfolio-manager-head"><div><h2>Photos de la galerie</h2><p>La photo n° 1 apparaît en premier sur le site. Utilisez les flèches pour changer l’ordre.</p></div><label for="portfolio-add" class="btn btn-primary portfolio-add-label"><span aria-hidden="true">＋</span> Ajouter des photos</label><input id="portfolio-add" type="file" multiple accept="image/png,image/jpeg,image/webp" hidden></div>
        ${photos.length ? `<div class="portfolio-edit-grid" id="portfolio-edit-grid">${cards}</div>` : '<div class="empty-state"><strong>Aucune photo</strong>Cliquez sur « Ajouter des photos » pour commencer la galerie.</div>'}
        <p class="portfolio-edit-count"><strong>${photos.length}</strong> photographie${photos.length > 1 ? 's' : ''} dans la galerie · format PNG, JPG ou WebP</p>
      </section>
      <div class="page-save-footer"><div><strong>Enregistrer le portfolio</strong><p>${LOCAL_DRAFT ? 'Mode test : les photos ajoutées restent sur cet ordinateur. Elles sont visibles sur le site local, mais pas sur le vrai site.' : 'Les textes, les photos ajoutées et leur ordre seront publiés sur le site.'}</p></div><div class="actions"><button type="button" class="btn btn-secondary" id="portfolio-cancel">Quitter sans enregistrer</button><button type="button" class="btn btn-primary" id="portfolio-save">${LOCAL_DRAFT ? 'Enregistrer le portfolio' : 'Publier le portfolio'}</button></div></div>
    </div>`;
    $('#portfolio-titre').addEventListener('input', (event) => { portfolioDraft.titre = event.target.value; markDirty(true); });
    $('#portfolio-accroche').addEventListener('input', (event) => { portfolioDraft.accroche = event.target.value; markDirty(true); });
    $('#portfolio-add').addEventListener('change', (event) => {
      const files = Array.from(event.target.files || []); let added = 0;
      for (const file of files) {
        if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { toast('« ' + file.name + ' » n’est pas une image PNG, JPG ou WebP.', 'error'); continue; }
        if (file.size > 20 * 1024 * 1024) { toast('« ' + file.name + ' » dépasse 20 Mo et n’a pas été ajoutée.', 'error'); continue; }
        portfolioDraft.photos.push({ src: '', file, preview: URL.createObjectURL(file) }); added += 1;
      }
      if (added) { markDirty(true); toast(added === 1 ? 'Photo ajoutée à la galerie. Pensez à enregistrer.' : added + ' photos ajoutées à la galerie. Pensez à enregistrer.'); render(); }
    });
    const manager = $('.portfolio-manager');
    manager.addEventListener('click', (event) => {
      const move = event.target.closest('[data-portfolio-move]');
      if (move) {
        const index = Number(move.dataset.index); const other = index + Number(move.dataset.portfolioMove);
        if (other >= 0 && other < portfolioDraft.photos.length) { const temp = portfolioDraft.photos[index]; portfolioDraft.photos[index] = portfolioDraft.photos[other]; portfolioDraft.photos[other] = temp; markDirty(true); render(); }
        return;
      }
      const remove = event.target.closest('[data-portfolio-delete]');
      if (remove) {
        const index = Number(remove.dataset.portfolioDelete);
        if (confirm(`Supprimer la photo n° ${index + 1} de la galerie ? Les autres photos restent à leur place.`)) { portfolioDraft.photos.splice(index, 1); markDirty(true); render(); }
      }
    });
    $('#portfolio-cancel').addEventListener('click', () => { if (!dirty || confirm('Abandonner les modifications non enregistrées du portfolio ?')) { portfolioDraft = null; dirty = false; render(); } });
    $('#portfolio-save').addEventListener('click', async () => {
      if (saving) return; const button = $('#portfolio-save'); const errorBox = $('#page-status');
      try {
        saving = true; busyButton(button, true, LOCAL_DRAFT ? 'Enregistrement…' : 'Publication…');
        portfolioDraft.titre = $('#portfolio-titre').value.trim(); portfolioDraft.accroche = $('#portfolio-accroche').value.trim();
        if (!portfolioDraft.titre || !portfolioDraft.accroche) throw new Error('Le titre et la petite phrase du portfolio sont nécessaires.');
        const updates = []; const savedPhotos = []; let addedNumber = 0;
        for (const photo of portfolioDraft.photos) {
          if (!photo.file) { if (photo.src) savedPhotos.push(photo.src); continue; }
          const dataUrl = await fileAsDataUrl(photo.file);
          if (LOCAL_DRAFT) savedPhotos.push(await localPhotoData(photo.file, dataUrl));
          else {
            const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[photo.file.type];
            const target = `assets/img/uploads/portfolio-${Date.now()}-${++addedNumber}.${extension}`;
            updates.push({ path: target, rawBase64: dataUrl.split(',')[1] }); savedPhotos.push(target);
          }
        }
        const next = { ...state.portfolio, titre: portfolioDraft.titre, accroche: portfolioDraft.accroche, photos: savedPhotos };
        const introFr = $('#portfolio-intro-fr').value.trim(); const introEn = $('#portfolio-intro-en').value.trim(); const credits = $('#portfolio-credits').value.trim();
        if (!introFr || !introEn) throw new Error('Les textes d’introduction français et anglais du portfolio sont nécessaires.');
        const nextIntros = { ...state.intros, portfolio: { ...state.intros.portfolio, fr: introFr, en: introEn, credits } };
        updates.push({ path: FILES.portfolio, data: next }, { path: FILES.intros, data: nextIntros });
        await commitFiles(updates, 'Administration : modifier le portfolio');
        state.portfolio = next; state.intros = nextIntros; portfolioDraft = null; dirty = false; saving = false;
        toast(LOCAL_DRAFT ? 'Portfolio enregistré. Ouvre « Voir le site local » pour voir le résultat.' : 'Portfolio enregistré. Publication en cours sur GitHub Pages.'); render(); window.scrollTo(0, 0);
      } catch (error) {
        saving = false; busyButton(button, false);
        if (errorBox) { errorBox.textContent = readableError(error); errorBox.hidden = false; }
        toast(readableError(error), 'error');
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Modales                                                             */
  /* ------------------------------------------------------------------ */

  function setModalDirty(value = true) { modalDirty = value; }

  function closeModal(force = false) {
    if (!modalRoot.firstElementChild) return;
    if (!force && modalDirty && !confirm('Abandonner la saisie non enregistrée ?')) return;
    modalRoot.innerHTML = '';
    modalDirty = false;
    document.body.style.overflow = '';
  }

  function openEventModal(scope, index) {
    const pairs = getPairs(scope);
    const pair = index === null ? null : pairs[index];
    const base = (pair && (pair.fr || pair.en)) || {};
    const frDesc = pair && pair.fr && pair.fr.description ? pair.fr.description : '';
    const enDesc = pair && pair.en && pair.en.description ? pair.en.description : '';
    const published = pair ? Boolean(pair.fr ? pair.fr.publie !== false : pair.en.publie !== false) : true;
    const title = index === null ? 'Ajouter une date' : 'Modifier la date';
    const dateValue = base.date || todayIso();
    modalRoot.innerHTML = `<div class="modal-backdrop" data-close-backdrop>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="event-modal-title">
        <div class="modal-head"><div><p class="eyebrow">${scope === 'agenda' ? 'Agenda' : 'Archives'} · Français + English</p><h2 id="event-modal-title">${title}</h2></div><button type="button" class="modal-close" aria-label="Fermer">×</button></div>
        <form id="event-form" novalidate>
          <div class="modal-body"><div class="form-grid">
            <div class="field span-5"><label for="ev-date">Date <span class="required">*</span></label><input id="ev-date" name="date" type="date" value="${esc(dateValue)}" required></div>
            <div class="field span-3"><label for="ev-heure">Heure</label><input id="ev-heure" name="heure" type="text" inputmode="numeric" placeholder="20:30" value="${esc(base.heure || '')}" maxlength="8"></div>
            <div class="field span-4"><label for="ev-publie">Statut</label><select id="ev-publie" name="publie"><option value="on"${published ? ' selected' : ''}>Publiée sur le site</option><option value="off"${published ? '' : ' selected'}>Masquée — conservée ici</option></select></div>
            <div class="field span-6"><label for="ev-salle">Salle <span class="required">*</span></label><input id="ev-salle" name="salle" type="text" value="${esc(base.salle || '')}" placeholder="PACIFIC ROCK" required></div>
            <div class="field span-6"><label for="ev-ville">Ville <span class="required">*</span></label><input id="ev-ville" name="ville" type="text" value="${esc(base.ville || '')}" placeholder="Cergy (95)" required></div>
            <div class="field"><label for="ev-lien">Lien de billetterie</label><input id="ev-lien" name="lien" type="url" value="${esc(base.lien || '')}" placeholder="https://…"><small>Facultatif. Il apparaîtra comme bouton « Billetterie » sur le site.</small></div>
            <div class="field span-6"><label for="ev-desc-fr"><span class="lang-tag">FR</span>Informations complémentaires</label><textarea id="ev-desc-fr" name="descriptionFr" rows="4" placeholder="Horaires, entrée libre, première partie…">${esc(frDesc)}</textarea></div>
            <div class="field span-6"><label for="ev-desc-en"><span class="lang-tag">EN</span>Additional information</label><textarea id="ev-desc-en" name="descriptionEn" rows="4" placeholder="Times, free entry, support act…">${esc(enDesc)}</textarea></div>
            ${base.image ? `<div class="field"><p class="info-box">Une affiche est déjà associée à cette date ; elle est conservée.</p></div>` : ''}
          </div><p class="form-error" id="modal-error" role="alert" hidden></p></div>
          <div class="modal-foot"><p class="confirm-note">Un seul enregistrement met à jour les versions française et anglaise.</p><button type="button" class="btn btn-secondary" data-close-modal>Annuler</button><button type="submit" class="btn btn-primary">${SAVE_LABEL}</button></div>
        </form>
      </div>
    </div>`;
    modalDirty = false;
    document.body.style.overflow = 'hidden';
    const form = $('#event-form');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (saving) return;
      const values = valuesFromForm(form);
      const button = $('button[type="submit"]', form);
      const errorBox = $('#modal-error');
      try {
        saving = true;
        busyButton(button, true);
        await saveEvent(scope, index, values);
        let autoMoved = 0;
        if (scope === 'agenda') {
          try { autoMoved = await autoArchivePassed(); }
          catch (archiveError) { console.warn('Archivage automatique différé :', archiveError); }
        }
        saving = false;
        closeModal(true);
        if (autoMoved) toast(LOCAL_DRAFT ? 'Date passée : elle a été classée automatiquement dans les archives de l’essai local.' : 'Date passée : elle a été classée automatiquement dans les archives.');
        else toast(LOCAL_DRAFT ? (index === null ? 'Date ajoutée à l’essai local.' : 'Date modifiée dans l’essai local.') : (index === null ? 'Nouvelle date enregistrée. GitHub Pages publie le site dans une à deux minutes.' : 'Date modifiée. Publication en cours sur GitHub Pages.'));
        render();
      } catch (error) {
        saving = false;
        busyButton(button, false);
        errorBox.textContent = readableError(error);
        errorBox.hidden = false;
      }
    });
    requestAnimationFrame(() => $('#ev-date').focus());
  }

  function openDeleteModal(scope, index) {
    const pair = getPairs(scope)[index];
    if (!pair) return;
    const event = (pair.fr || pair.en);
    const parts = dateParts(event.date);
    modalRoot.innerHTML = `<div class="modal-backdrop"><div class="modal modal-small" role="dialog" aria-modal="true" aria-labelledby="delete-modal-title">
      <div class="modal-head"><div><p class="eyebrow">Suppression définitive</p><h2 id="delete-modal-title">Supprimer cette date ?</h2></div><button type="button" class="modal-close" aria-label="Fermer">×</button></div>
      <div class="modal-body"><p class="delete-summary"><strong>${esc(parts.long)}</strong><br>${esc(event.salle || 'Lieu à confirmer')}${event.ville ? ' — ' + esc(event.ville) : ''}</p><p>${LOCAL_DRAFT ? 'La date sera retirée de l’essai local, dans les versions française et anglaise. Le vrai site n’est pas modifié.' : 'La date sera retirée du site, dans les versions française et anglaise. L’enregistrement est immédiat.'}</p><p class="info-box">Pour simplement la retirer sans la perdre, fermez cette fenêtre et choisissez « Masquer ». ${LOCAL_DRAFT ? 'Vous pouvez aussi tout remettre à zéro avec « Effacer les essais locaux ».' : 'En cas de suppression, l’historique GitHub permet de restaurer une version précédente.'}</p><p class="form-error" id="delete-error" role="alert" hidden></p></div>
      <div class="modal-foot"><button type="button" class="btn btn-secondary" data-close-modal>Annuler</button><button type="button" class="btn btn-danger" id="confirm-delete">Supprimer définitivement</button></div>
    </div></div>`;
    modalDirty = false; document.body.style.overflow = 'hidden';
    $('#confirm-delete').addEventListener('click', async (event) => {
      const button = event.currentTarget; const errorBox = $('#delete-error');
      if (saving) return;
      try { saving = true; busyButton(button, true, 'Suppression…'); await deleteEvent(scope, index); saving = false; closeModal(true); toast(LOCAL_DRAFT ? 'Date supprimée de l’essai local.' : 'Date supprimée du site.'); render(); }
      catch (error) { saving = false; busyButton(button, false); errorBox.textContent = readableError(error); errorBox.hidden = false; }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Navigation et rendu                                                 */
  /* ------------------------------------------------------------------ */

  function setPage({ eyebrow, title, sub }, showLang) {
    pageEyebrow.textContent = eyebrow;
    pageTitle.textContent = title;
    pageSub.textContent = sub;
    langSwitch.hidden = !showLang;
    $$('#lang-switch button').forEach((button) => button.classList.toggle('is-active', button.dataset.lang === lang));
    $$('.side-nav button').forEach((button) => button.classList.toggle('is-active', button.dataset.nav === section));
    $('#count-agenda').textContent = state.agendaFr.length;
    $('#count-archives').textContent = state.archivesFr.length;
  }

  function render() {
    if (!state) return;
    $('#page-status').hidden = !dirty;
    if (section === 'agenda' || section === 'archives') renderAgendaView(section);
    else if (section === 'accueil') renderAccueil();
    else if (section === 'groupe') renderGroupe();
    else if (section === 'annonce') renderAnnonce();
    else if (section === 'concert') renderConcert();
    else if (section === 'presskit') renderPressKit();
    else if (section === 'contact') renderContact();
    else if (section === 'legal') renderLegal();
    else if (section === 'pages') { if (pageDraft) renderPageEditor(); else renderPages(); }
    else renderPortfolio();
  }

  function confirmDiscard() { return !dirty || confirm('Abandonner les modifications non enregistrées ?'); }

  /* ------------------------------------------------------------------ */
  /* Événements de l’interface                                           */
  /* ------------------------------------------------------------------ */

  async function init() {
    $('#login-form').addEventListener('submit', (event) => { event.preventDefault(); connect($('#token-input').value); });
    $('#toggle-token').addEventListener('click', (event) => {
      const input = $('#token-input'); const show = input.type === 'password'; input.type = show ? 'text' : 'password'; event.currentTarget.textContent = show ? 'Masquer' : 'Afficher'; event.currentTarget.setAttribute('aria-label', show ? 'Masquer la clé' : 'Afficher la clé');
    });
    $('#logout-btn').addEventListener('click', logout);
    $$('.side-nav button').forEach((button) => button.addEventListener('click', () => {
      if (!state || button.dataset.nav === section || !confirmDiscard()) return;
      section = button.dataset.nav; dirty = false; if (section !== 'pages') { pageDraft = null; editingPageIndex = null; } if (section !== 'portfolio') portfolioDraft = null; render(); window.scrollTo({ top: 0, behavior: 'instant' });
    }));
    $$('#lang-switch button').forEach((button) => button.addEventListener('click', () => {
      if (button.dataset.lang === lang || !confirmDiscard()) return;
      lang = button.dataset.lang; dirty = false; render();
    }));
    viewRoot.addEventListener('click', async (event) => {
      if (section === 'pages') { pageClickHandler(event); return; }
      const button = event.target.closest('button[data-action]'); if (!button) return;
      const scope = button.dataset.scope; const index = Number(button.dataset.index);
      if (button.dataset.action === 'edit-event') openEventModal(scope, index);
      else if (button.dataset.action === 'delete-event') openDeleteModal(scope, index);
      else if (button.dataset.action === 'archive-event') { if (saving) return; try { saving = true; button.disabled = true; await archiveEvent(index); } catch (error) { toast(readableError(error), 'error'); } finally { saving = false; } }
      else if (button.dataset.action === 'toggle-event') { if (saving) return; try { saving = true; button.disabled = true; await toggleEvent(scope, index); } catch (error) { toast(readableError(error), 'error'); render(); } finally { saving = false; } }
    });
    viewRoot.addEventListener('input', (event) => { if (event.target.closest('#accueil-form, #groupe-form, #legal-form, #contact-form, #concert-form, #annonce-form, #agenda-intro-form, #presskit-form')) markDirty(true); });
    viewRoot.addEventListener('submit', async (event) => {
      const form = event.target; if (!['accueil-form', 'groupe-form', 'legal-form', 'contact-form', 'concert-form', 'annonce-form', 'agenda-intro-form', 'presskit-form'].includes(form.id)) return; event.preventDefault(); if (saving) return;
      const button = $('button[type="submit"]', form);
      try { saving = true; busyButton(button, true); if (form.id === 'accueil-form') await saveAccueil(form); else if (form.id === 'legal-form') await saveLegal(form); else if (form.id === 'contact-form') await saveContact(form); else if (form.id === 'concert-form') await saveConcert(form); else if (form.id === 'annonce-form') await saveAnnonce(form); else if (form.id === 'agenda-intro-form') await saveAgendaIntro(form); else if (form.id === 'presskit-form') await savePressKit(form); else await saveGroupe(form); dirty = false; render(); }
      catch (error) { toast(readableError(error), 'error'); if (form.id === 'groupe-form') { /* les champs restent en place */ } }
      finally { saving = false; busyButton(button, false); }
    });
    modalRoot.addEventListener('click', (event) => {
      if (event.target === event.currentTarget || event.target.closest('[data-close-modal], .modal-close')) { closeModal(); return; }
      if (event.target.closest('[data-close-backdrop]') && event.target.matches('.modal-backdrop')) closeModal();
    });
    modalRoot.addEventListener('input', (event) => { if (event.target.closest('form')) setModalDirty(true); });
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeModal(); });
    window.addEventListener('beforeunload', (event) => { if (dirty || modalDirty) { event.preventDefault(); event.returnValue = ''; } });
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

    if (LOCAL_DRAFT) {
      try {
        await loadLocalDraft();
        authScreen.hidden = true;
        appShell.hidden = false;
        $('#draft-banner').hidden = false;
        document.title = 'Mode test local — Administration';
        const account = $('#github-login').closest('.side-account > span');
        account.innerHTML = '<span class="status-dot"></span> <strong>Mode test local</strong>';
        $('#logout-btn').textContent = 'Supprimer les tests';
        $('#site-preview-link').innerHTML = 'Voir le site local <span aria-hidden="true">↗</span>';
        $('#reset-draft').addEventListener('click', () => {
          if (confirm('Supprimer tous les tests locaux et revenir au contenu d’origine ?')) {
            localStorage.removeItem(DRAFT_KEY);
            window.location.reload();
          }
        });
        section = 'agenda';
        lang = 'fr';
        dirty = false;
        render();
        const moved = await autoArchivePassed();
        if (moved) {
          render();
          toast(moved === 1 ? 'Une date passée a été déplacée automatiquement dans les archives.' : `${moved} dates passées ont été déplacées automatiquement dans les archives.`);
        }
      } catch (error) {
        showLoginError('Impossible de charger le mode test local : ' + error.message);
      }
      return;
    }

    const stored = localStorage.getItem(TOKEN_KEY);
    if (stored) await connect(stored, true);
    else $('#token-input').focus();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
