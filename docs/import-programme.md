# Importer un programme dans Tuckr

Onglet **Plans → Programmes → Importer**, puis choisir un fichier `.json`. L'app montre un résumé (séances, nouveaux exercices, jours) et demande confirmation. Après l'import, le programme s'ouvre.

Ce que fait l'import :
- crée les **séances** (routines, source « Importé ») avec leurs exos, séries, objectifs, repos, lest, circuits, phases ;
- crée les **exercices** déclarés dans `exercices` s'ils n'existent pas encore (ils sont gardés dans les sauvegardes) ;
- crée un **programme actif** qui place les séances sur les jours de la semaine, et remplit le calendrier ;
- met en **pause** les autres programmes actifs (sauf si `"pause_autres": false`). On peut les réactiver.

Le programme commence à ses propres objectifs : un exo déjà travaillé avant repart du bas de la fourchette du fichier, puis monte de 1 après 2 séances propres de suite.

Ce qu'il ne touche jamais : séances faites, séries, records, objectifs en cours, routines existantes. Si un champ est faux, rien n'est importé et l'app liste toutes les erreurs.

Réimporter le même fichier crée un nouveau programme avec de nouvelles séances (les anciennes restent, en pause). Les exercices déjà créés sont réutilisés.

## Format

```json
{
  "tuckr": "programme",
  "version": 1,
  "nom": "Semaine type",
  "description": "facultatif",
  "debut": "2026-11-30",
  "semaines": 5,
  "couleur": "orange",
  "pause_autres": true,
  "exercices": [ ... ],
  "seances": [ ... ],
  "jours": { "lun": "epaules", "mar": "pull", "dim": null }
}
```

| Champ | Obligatoire | Valeur |
|---|---|---|
| `tuckr`, `version` | oui | toujours `"programme"` et `1` |
| `nom` | oui | nom du programme |
| `debut` | non | date `AAAA-MM-JJ` (aujourd'hui par défaut) |
| `semaines` | non | durée ; absent = sans fin |
| `couleur` | non | `blue`, `indigo`, `orange`, `green`, `purple`, `red` |
| `pause_autres` | non | `true` par défaut |

### `exercices` : seulement les exercices absents de l'app

```json
{ "slug": "wall-slide", "nom": "Wall slide", "unite": "reps", "categorie": "strength",
  "muscles": ["shoulders", "upper-back"], "difficulte": 2, "description": "…" }
```

- `slug` : minuscules, chiffres, tirets. Si un exercice de l'app a déjà ce slug, il est réutilisé tel quel.
- `unite` : `reps` (défaut) ou `secondes`. `categorie` : `strength` (défaut), `flexibility`, `balance`, `cardio`, `skill`, `other`.
- `muscles` (facultatif) : `chest`, `shoulders`, `triceps`, `biceps`, `lats`, `upper-back`, `forearms`, `abs`, `obliques`, `lower-back`, `glutes`, `quads`, `hamstrings`, `calves`, `hip-flexors`.

### `seances`

```json
{ "cle": "pull", "nom": "Pull", "description": "…", "minutes": 60, "pratique": false, "exos": [ ... ] }
```

- `cle` : identifiant utilisé dans `jours`.
- `minutes` : durée affichée (sinon estimée).
- `ailleurs` (facultatif) : `cle` d'une autre séance, faite à la place quand tu n'es pas chez toi. L'accueil demande alors « Chez moi » ou « Chez ma copine » au lancement ; dans les deux cas, c'est le même jour du programme qui est coché. Ne mets pas cette autre séance dans `jours`.
- `apres_ailleurs` (facultatif) : `cle` de la séance à faire chez toi si une séance plus tôt dans la même semaine a été faite en version `ailleurs`.
- `pratique: true` : séance technique ou mobilité qui **ne fait pas bouger les objectifs**.

Chaque exo :

| Champ | Valeur |
|---|---|
| `exo` | slug de l'exercice (catalogue de l'app ou déclaré dans `exercices`) |
| `series` | nombre de séries |
| `reps` **ou** `secondes` | un nombre (`10`) ou une fourchette `[8, 12]` (la progression monte dans la fourchette) |
| `phase` | `echauffement`, `technique`, `force` (défaut), `retour` |
| `repos` | secondes après la série ; dans un circuit, repos entre deux tours (défaut 90) |
| `circuit` | lettre `A`, `B`… : les exos de même lettre s'enchaînent, tour après tour |
| `repos_circuit` | secondes entre deux exos du circuit (défaut 30) |
| `lest_kg` | charge ajoutée (exo lesté) |
| `elastique` | nom de l'élastique (`"violet"`, `"léger"`), sans `lest_kg` ; noté sur chaque série |
| `rpe` | RPE visé, 1 à 10 |
| `style` | `normal`, `explosif`, `pause` |
| `notes` | consigne affichée pendant la séance |

### `jours`

Clés `lun`, `mar`, `mer`, `jeu`, `ven`, `sam`, `dim` (ou `1` à `7`). Valeur : une `cle` de séance, une liste de clés pour deux séances le même jour, ou `null` pour repos.

## Slugs du catalogue utiles

Pull : `pull-up`, `chin-up`, `high-pull-up`, `explosive-pull-up`, `chest-to-bar`, `scapular-pull`, `ring-row`, `australian-row`, `tuck-front-lever`, `adv-tuck-front-lever`, `one-leg-front-lever`, `tuck-front-lever-row`, `front-lever-raise`, `ring-transition-assisted`, `negative-muscle-up`.
Push : `push-up`, `dip`, `ring-dip`, `straight-bar-dip`, `ring-push-up`, `pseudo-planche-push-up`, `planche-lean`, `tuck-planche`, `ring-support-hold`.
Gainage : `hollow-hold`, `hollow-rock`, `l-sit`, `tuck-l-sit`, `pike-compression`, `arch-hold`, `good-morning`.
Mobilité : `shoulder-dislocate`, `chest-stretch`, `wrist-warmup`, `pike-stretch`, `pancake-stretch`, `shoulder-stretch-wall`, `hip-flexor-stretch`.

