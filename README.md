# Charade Breeze Bend — site officiel

Site vitrine du groupe **Charade Breeze Bend, Pink Floyd Tribute Band** : présentation, concert, agenda, portfolio et contact.

- Site public : <https://charadebreezebend.github.io/charade-breeze-bend/>
- Administration : <https://charadebreezebend.github.io/charade-breeze-bend/admin/>
- Dépôt : <https://github.com/CharadeBreezeBend/charade-breeze-bend>

## Technique

Site statique en HTML, CSS et JavaScript, sans framework ni étape de build. Il est publié par **GitHub Pages** depuis la branche `main`, à la racine du dépôt.

L’administration est une page statique hébergée dans `admin/`. Elle lit les contenus JSON et écrit dans le dépôt par l’API GitHub, avec un jeton personnel à portée limitée. Aucun secret, mot de passe ou jeton ne doit être enregistré dans ce dépôt. Les vidéos restent hébergées sur YouTube ; les gros documents sont conservés hors du site.

## Organisation

- `index.html`, `en/index.html` — pages françaises et anglaises.
- `css/style.css` — apparence et mise en page responsive.
- `js/app.js` — navigation et affichage des contenus ; `js/chapters.js` — lecteur et minutage du concert ; `js/legal.js` — pages légales.
- `content/`, `content/en/` — contenus français et anglais au format JSON.
- `admin/` — administration autonome.
- `assets/` — images, icônes, polices et médias légers.
- `robots.txt`, `sitemap.xml` — référencement.

## Travailler en local

Depuis le dossier qui contient `site` :

```powershell
python -m http.server 8765 --directory site
```

Ouvrir ensuite <http://localhost:8765>. Ne pas ouvrir `index.html` par un double-clic : le lecteur YouTube et les contenus JSON ont besoin d’un serveur HTTP.

## Documentation

Les guides d’exploitation et la documentation technique sont conservés séparément par le groupe, hors du dépôt.

## Crédits

Photographies et biographies : documents fournis par le groupe.

Polices : Dosis et Catamaran (SIL Open Font License).
