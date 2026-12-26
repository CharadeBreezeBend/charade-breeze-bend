# Charade Breeze Bend — DVD interactif

Site officiel du groupe autour du concert **A Pink Floyd Journey — Live at Bel Ébat, Guyancourt**.

Adresse publique : <https://CharadeBreezeBend.github.io/charade-breeze-bend/>

Espace d’édition : <https://app.pagescms.org/github/CharadeBreezeBend/charade-breeze-bend/main>

## Ce que l’on peut faire sur le site

- **Lire le concert** : la vidéo YouTube officielle du groupe, sans réhébergement.
- **Chapitres** : 19 chapitres illustrés, chacun ouvre la vidéo au bon moment.
- **Agenda** : les prochaines dates du groupe. Elles sont modifiables sans code.
- **Le groupe** : présentation, cinq portraits, liens officiels.
- **Le livret** : livret-programme PDF à télécharger.

## Modifier le contenu (pour le groupe)

Les textes, les dates et les photos se modifient dans **Pages CMS**, sans ouvrir GitHub et sans écrire de code.

1. Ouvrir <https://app.pagescms.org/github/CharadeBreezeBend/charade-breeze-bend/main> et se connecter avec le compte GitHub du groupe (`CharadeBreezeBend`). Les membres invités par e-mail se connectent avec leur adresse, sans compte GitHub.
2. Choisir le projet **charade-breeze-bend**.
3. Dans le menu de gauche :
   - **Agenda** : ajouter une date, la modifier, la masquer ou la supprimer ;
   - **Page d’accueil** : modifier le texte et le grand titre ;
   - **Le groupe** : modifier la présentation et remplacer les portraits.
4. Cliquer sur **Enregistrer**. GitHub Pages republie le site automatiquement au bout d’une minute environ.

Le petit guide illustré et le mémo de remise des comptes sont conservés par le responsable du groupe.

### Ajouter une date

Dans **Agenda**, cliquer sur **Ajouter une date**, puis remplir :

| Champ | Obligatoire | Exemple |
|---|---|---|
| Date du concert | oui | 22/01/2027 |
| Heure | non | 20:30 |
| Salle | oui | PACIFIC ROCK |
| Ville | oui | Cergy (95) |
| Lien de billetterie | non | https://… |
| Informations complémentaires | non | Entrée libre, première partie… |
| Afficher cette date sur le site | oui par défaut | activé |
| Affiche ou photo | non | image paysage |

Les concerts à venir apparaissent automatiquement dans l’ordre sur la page Agenda et le prochain est aussi annoncé sur l’accueil. Les dates passées disparaissent seules de l’agenda public.

### Remplacer une photo

Dans **Le groupe**, ouvrir la fiche, cliquer sur **Replace / Remplacer** sous le portrait voulu, choisir une image (JPG, PNG ou WebP, 4 Mo maximum) puis enregistrer. Pour une nouvelle affiche, l’image se téléverse depuis le champ **Affiche ou photo** de l’Agenda.

## Technique

- Site statique : HTML, CSS et JavaScript sans framework, polices et images locales.
- Hébergement : **GitHub Pages**, branche `main`, dossier racine.
- Édition : **Pages CMS** (`app.pagescms.org`) avec le fichier `.pages.yml` à la racine.
- Données éditables : `content/accueil.json`, `content/agenda.json`, `content/groupe.json`.
- Chapitres : `js/chapters.js` (horaires vérifiés sur la vidéo ; à ne modifier qu’en connaissance de cause).
- Médiathèque : les nouvelles images sont déposées dans `assets/img/uploads/`.

### Travailler en local

Ouvrir le dossier avec un serveur HTTP, par exemple :

```powershell
python -m http.server 8765 --directory site
```

puis ouvrir <http://localhost:8765>. Ne pas double-cliquer sur `index.html` : le lecteur YouTube et les fichiers de contenu nécessitent HTTP.

### Tester sans risque

Une modification enregistrée dans Pages CMS crée un commit dans GitHub ; l’historique Git permet de revenir à une version précédente en cas d’erreur.

## Crédits

Conception et réalisation : projet de DVD interactif Charade Breeze Bend.  
Logo, portraits, textes de présentation et vidéo : Charade Breeze Bend.  
Polices : Dosis et Catamaran (SIL Open Font License).
