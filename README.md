# Charade Breeze Bend — site officiel

Site du groupe **Charade Breeze Bend, Pink Floyd Tribute Band**, autour de son concert intégral filmé à La Ferme de Bel Ébat, Guyancourt.

Adresse publique : <https://CharadeBreezeBend.github.io/charade-breeze-bend/>

Interface d’administration maison publiée : <https://charadebreezebend.github.io/charade-breeze-bend/admin/> (connexion par clé GitHub limitée au dépôt). Interface de test local : <http://localhost:8765/admin/>.

> L’administration maison est publiée dans `admin/` sur `main`. En ligne, elle demande une clé GitHub fine-grained limitée à ce dépôt (`Contents: Read and write`), conservée uniquement dans le navigateur. En local (`http://localhost:8765/admin/`), elle s’ouvre sans clé en mode test : les essais restent dans le navigateur et le site local (`http://localhost:8765/`) les affiche. Le bouton « Supprimer les tests » efface ces essais locaux sans toucher au site publié.

## Les pages

- **Accueil** : grand titre au nom du groupe sur une seule ligne (« Charade Breeze Bend »), prochaine date, accès au concert, à l’agenda et au portfolio. La taille du titre s’adapte à la largeur disponible. La vidéo d’ambiance montre les cinq musiciens. Le pied de page est le même que sur les autres pages : nom du groupe à gauche et lien « Mentions légales & CGU » à droite. Un texte central facultatif, propre à chaque langue, peut être saisi dans l’administration et s’affiche alors sur toutes les pages.
- **Le concert** : un seul espace, avec le lecteur YouTube officiel et, juste en dessous, les 19 chapitres intégrés. Cliquer sur un chapitre lance la vidéo au bon moment. En haut au centre du lecteur, le bouton « Voir les 19 chapitres » fait défiler directement jusqu’au programme.
- **Agenda** : prochaines dates dans `content/agenda.json` et archives de tous les concerts passés depuis 2016 (49 dates reprises de l’ancien site, dans `content/agenda-archives.json`).
- **Portfolio** : 84 photographies de scène reprises du portfolio officiel, avec visionneuse plein écran.
- **Le groupe** : présentation, fiches des musiciens (photos, rôles, biographies) et histoire du groupe. Chaque portrait est détouré d’une petite lueur couleur très légère, différente pour chaque musicien (rouge, orange, jaune, vert, cyan, violet), qui s’accentue à peine au survol de la fiche. La couleur de chaque musicien est stockée dans le champ `couleur` : elle reste la même si un autre membre est supprimé ; ajouter un musicien choisit une couleur libre. Sous le résumé, un cadre déroulant **« Lire le texte intégral écrit par Tristan »** révèle le récit original complet, en dix paragraphes et signé par le musicien ; il est fermé par défaut pour ne pas alourdir la page. La version anglaise propose la traduction de ce texte. Les anciens boutons de bas de page (Site historique, YouTube, Facebook, Instagram, Revoir le concert) ont été retirés de cette page.
- **Contact** : bouton local « Prendre contact » qui reconstitue l’adresse email du groupe puis la copie dans le presse-papiers, sans formulaire ni service extérieur ; liens vers les réseaux sociaux et l’ancien site (ce dernier seulement comme site historique).

Les icônes YouTube, Facebook et Instagram figurent aussi dans l’en-tête, à la suite de **Contact** ; sur mobile, elles se trouvent dans le menu déroulant.

## Version anglaise

Le site existe en **français** (accueil) et en **anglais** (`en/index.html`, adresse `/en/`). Le sélecteur **EN / FR** se trouve dans l’en-tête après les réseaux sociaux. Il conserve la rubrique en cours quand on change de langue.

Les textes anglais sont dans `content/en/accueil.json`, `content/en/agenda.json`, `content/en/agenda-archives.json` et `content/en/groupe.json`. Le **portfolio** et les **chapitres** sont partagés par les deux langues : une photo ou un minutage n’est à modifier qu’une seule fois. Les libellés d’interface anglais sont dans `en/index.html` et dans `js/app.js`.

## Clins d’œil discrets

- **À trouver après les titres** : les deux personnages qui se serrent la main après **Agenda**, un cochon après **Portfolio** et une vache après **Le groupe**. Ils sont volontairement très discrets et s’éclairent au survol du titre. Le nouveau motif de l’Agenda est une silhouette blanche issue de l’illustration fournie par le groupe (`assets/img/symboles/poignee-de-main-wywh.svg` et `.png`) ; il n’y a plus de symbole à côté du titre **Contact**.
- **Sur la page Contact** : devant les liens vers les réseaux officiels, un petit cochon précède **YouTube**, une vache précède **Facebook** et les deux personnages blancs de Wish You Were Here précèdent **Instagram** (`assets/img/symboles/poignee-de-main-wywh.svg`).
- **Autour du grand logo de l’accueil** : quatre zones lumineuses larges et très fondues partagent la même couleur au même moment. Leur apparition et leur disparition sont décalées d’une demi-seconde d’une zone à l’autre : la lueur se propage comme une petite vague autour du logo, uniquement dans la couleur en cours. Chaque couleur reste seule en scène 6 secondes ; le cycle traverse les six couleurs en 36 secondes, sans rotation. Les formes douces sont dessinées en SVG dans `.home-logo-cloud` (avec un léger effet de turbulence), dans `index.html` et `en/index.html`.
- **Portfolio** : fond sombre uni avec un léger éclairage orangé ; le filigrane de fines lignes de briques a été retiré en français et en anglais.
- **Echoes** : de fines ondes sonores se propagent autour du bouton lecture d’un chapitre au survol.
- **Shine On You Crazy Diamond** : un petit éclat lumineux scintille sur les deux chapitres du morceau.
- **The Dark Side of the Moon / Pulse** : la ligne de battement cardiaque remplace un court segment de la bordure supérieure des pieds de page.

L’arc-en-ciel, le cochon, la vache et la poignée de main sont déjà présents dans le logo officiel du groupe. La silhouette blanche séparée des deux personnages vient de l’illustration haute définition fournie par le groupe, adaptée en blanc sur fond transparent.

Le livret PDF a été retiré du menu et du site. La vidéo reste sur la chaîne YouTube officielle et n’est pas réhébergée.

## Modifier le contenu

Les textes et dates se modifient dans l’**interface d’administration maison** (`/admin/`), sans écrire de code. En local, le mode test enregistre les essais dans le navigateur et le site local les affiche immédiatement après actualisation : textes, logos, musiciens, agenda, pages et mentions légales. Le bouton « Voir le site local » ouvre ce site de test. Dans la version publiée, un clic sur « Enregistrer et publier » crée un commit GitHub puis GitHub Pages actualise le site public en une à deux minutes.

- **Agenda** : les dates à venir sont présentées en cartes lisibles, avec les boutons `＋ Ajouter une date` en haut, `Modifier`, `Masquer/Afficher` et `Supprimer`. La liste est toujours triée par date croissante, quel que soit l’ordre d’ajout. Le formulaire gère ensemble le français et l’anglais : la date, l’heure, la salle, la ville et le statut sont communs, les descriptions sont saisies dans les deux langues. Quand une date devient passée, elle est archivée automatiquement à la prochaine ouverture de l’administration (ou dès son enregistrement si sa date est déjà passée) : elle quitte l’Agenda et apparaît dans Archives avec le badge `Archivée`. Si la page reste ouverte au passage de minuit, le badge `Date passée — à archiver` et le bouton `Déplacer vers les archives` permettent de le faire immédiatement.
- **Archives** : les 49 concerts passés sont consultables et modifiables dans un espace séparé.
- **Page d’accueil** : les quatre textes de chaque langue, le texte central facultatif du pied de page commun (propre à chaque langue), le grand logo de l’accueil et le petit logo d’en-tête. Les deux logos sont communs aux langues et enregistrés dans `content/reglages.json` ; un nouvel envoi est déposé dans `assets/img/uploads/`. Les images sont limitées à 2 Mo (PNG transparent conseillé).
- **Le groupe** : présentation, musiciens (nom, rôles et biographies FR/EN, portrait), résumé de l’histoire et texte intégral de Tristan. Boutons `Ajouter un musicien` et `Supprimer ce musicien` ; un nouveau portrait PNG/JPG/WebP (3 Mo maximum) est déposé dans `assets/img/uploads/`. En local, les essais restent dans le navigateur et sont visibles sur le site local. La couleur derrière chaque portrait est attribuée et conservée automatiquement.
- **Mentions légales** : édition structurée du titre, de la date de mise à jour, de l’introduction et des neuf rubriques, en français et en anglais (`content/legal-fr.json`, `content/legal-en.json`). Les pages légales sont rendues par `js/legal.js`. La mise en forme accepte `**gras**`, les liens Markdown et les listes `- `.
- **Contact** : textes FR/EN (`content/contact.json`, `content/en/contact.json`), liste de réseaux/liens modifiable (ajout, suppression, affichage oui/non, nom affiché, pseudo, URL) et une seule adresse email dans `content/reglages.json` (`email_code`). L’adresse est enregistrée sous forme de codes numériques inversés ; au clic sur « Prendre contact », le JavaScript la reconstitue puis la copie dans le presse-papiers avec `navigator.clipboard.writeText` (et une méthode de secours). Le bouton affiche « Adresse email copiée ! » pendant quelques secondes. Aucune requête vers un service de formulaire, aucun email envoyé depuis la page : le visiteur colle l’adresse dans sa messagerie. Rien d’exploitable en clair dans le HTML ou les fichiers JSON ; un visiteur techniquement avancé peut toutefois lire le JavaScript et retrouver l’adresse. Chaque entrée a un type qui détermine automatiquement son icône (`icone`) : YouTube → cochon, Facebook → vache, Instagram → pyramide, lien simple → aucune icône. L’icône est stockée avec l’entrée et ne dépend pas de son identifiant. Les réseaux masqués ou supprimés disparaissent de la page et des icônes d’en-tête ; seules les URL actives de type YouTube, Facebook ou Instagram sont reportées dans `sameAs` du JSON-LD.
- **Portfolio** : modification du titre et de l’accroche, ajout multiple de photos PNG/JPG/WebP (20 Mo maximum par original), suppression avec confirmation, classement par flèches et enregistrement. En mode test local, les grosses photos sont allégées (1600 px maximum) pour tenir dans le stockage du navigateur ; « Supprimer les tests » les efface. Dans la version publiée, les nouveaux fichiers sont envoyés dans `assets/img/uploads/`.
- **Annonce** : bandeau discret à texte jaune défilant sous l’en-tête, activable dans `content/reglages.json` (`annonce.actif`, messages FR/EN, lien facultatif). Le texte est dupliqué pour un défilement continu, mis en pause au survol ou au focus, arrêté avec `prefers-reduced-motion`. Affiché sur toutes les pages, y compris les pages légales, quand il est actif ; le bandeau est fixe et transparent (texte avec ombre légère). L’accueil reste plein écran sans marge noire ; les pages intérieures réservent la hauteur du bandeau dans leur espace supérieur.
- **Le concert — Sur scène / On stage** : vue de contrôle dans l’administration. La vidéo YouTube (`m9VB_StZo6U`), la durée totale, les horaires et l’ordre des chapitres restent verrouillés avec explication. Les titres des 19 chapitres et leurs vignettes sont modifiables (`content/concert.json` : `titres`, `images`) et réappliqués par `app.js` sans toucher aux minutages de `js/chapters.js`. Une vignette envoyée est déposée dans `assets/img/uploads/` (PNG/JPG/WebP, 500 Ko maximum ; conseil affiché : 640×360 px, 16/9, moins de 150 Ko). Le texte d’introduction FR/EN est modifiable dans `content/intros.json` (`concert`). Le bouton redondant « Lire depuis le début » et la mention de durée sous la grille ont été retirés ; la carte « Tout le concert / The full concert » utilise le même format que les chapitres, avec une image de couverture.
- **Textes d’introduction et crédits photo** : les introductions Agenda et Portfolio (FR/EN) ainsi que les crédits photo facultatifs sont dans `content/intros.json`. Champs rangés dans des panneaux « Options avancées » repliés.
- **Pages personnalisées** : constructeur simple dans `content/pages.json`. Les pages historiques restent protégées. Une page personnalisée a un titre, une adresse `#page/slug`, un choix d’apparition dans le menu et des blocs ordonnables : `texte` (avec option d’affichage normal ou encadré, et bouton/lien facultatif), `video` (URL YouTube ou youtu.be, titre et texte facultatifs, lecteur intégré en youtube-nocookie.com) et `diaporama` (images PNG/JPG/WebP, défilement automatique et commandes). Les images envoyées vont dans `assets/img/uploads/`. La suppression exige de recopier le titre exact de la page.
- **Texte intégral de l’histoire** : le grand texte et sa signature (`histoire_signature`) sont modifiables dans la rubrique Le groupe.

La version publiée utilise une clé GitHub fine-grained limitée à ce dépôt (`Contents: Read and write`), stockée uniquement dans le navigateur. Le code de l’interface est dans `admin/`. L’ancienne configuration `.pages.yml` reste disponible à titre de secours, mais Pages CMS n’est plus l’outil d’administration principal ; l’accès de Pages CMS peut être révoqué sur GitHub.

## Technique

- Site statique HTML/CSS/JS, sans framework, polices et images locales.
- Hébergement prévu : GitHub Pages, branche `main`, dossier racine.
- Contenus français : `content/accueil.json`, `content/agenda.json` (dates à venir), `content/agenda-archives.json` (archives), `content/groupe.json`, `content/portfolio.json`.
- Contenus anglais : `content/en/accueil.json`, `content/en/agenda.json` (dates à venir), `content/en/agenda-archives.json` (archives), `content/en/groupe.json`.
- Chapitres : `js/chapters.js` (horaires vérifiés ; ne pas modifier sans nécessité).
- Vidéo d’ambiance : `assets/video/menu-loop-quintette.mp4`, extraite du master 4K. Elle montre Tristan, Stella, Romain, Nicolas et Jean-Baptiste, puis un plan large du groupe. Le master 4K reste hors dépôt.
- Photos des membres : `assets/img/membres/`.
- Sources de la vidéo : `matieres/video/` et master local, non publiés.

## Référencement et pages légales

- Titres et descriptions localisés FR/EN, balises `robots`, `canonical`, liens `hreflang` fr/en/x-default.
- Balises de partage Open Graph et Twitter Card avec image dédiée `assets/img/og-image.jpg` (1200×630).
- Données structurées JSON-LD : `WebSite` et `MusicGroup` (membres, genre, année de création, réseaux officiels).
- `robots.txt` et `sitemap.xml` à la racine du site ; les pages légales y figurent aussi.
- Pages autonomes **Mentions légales & CGU** (`mentions-legales.html`) et **Legal notice & terms** (`en/legal-notice.html`), reliées dans le pied de page des pages de contenu.
- Les informations d’identité juridique complètes de l’éditeur (structure, siège, téléphone, immatriculation) ne figuraient pas sur l’ancien site : un commentaire HTML dans chaque page légale indique au groupe ce qu’il reste à compléter s’il possède une structure juridique.
- Le pied de page commun est harmonisé sur toutes les pages : « Charade Breeze Bend — Pink Floyd Tribute Band » à gauche, le lien légal à droite, et éventuellement un texte central unique par langue. Vider ce texte masque son emplacement partout (y compris sur mobile).

### Travailler en local

```powershell
python -m http.server 8765 --directory site
```

Ouvrir <http://localhost:8765>. Ne pas double-cliquer sur `index.html` : le lecteur YouTube et les contenus JSON nécessitent HTTP.

## Sources des contenus

Biographies et histoire : page À propos de l’ancien site du groupe. Photographies : portfolio de l’ancien site. Dates passées : agenda de l’ancien site.  
Polices : Dosis et Catamaran (SIL Open Font License).
