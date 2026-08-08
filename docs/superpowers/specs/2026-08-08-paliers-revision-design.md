# Système de paliers de révision espacée

**Date** : 2026-08-08
**Statut** : design validé, prêt pour le plan d'implémentation

## Objectif

Remplacer l'espacement actuel des révisions (fondé sur la difficulté et un multiplicateur
manuel) par un système de trois paliers inspiré de SM-2, calculé au niveau du Rub' et agrégé
pour l'affichage aux niveaux Hizb, Juz et Sourate.

## Contexte : l'écart entre la spec initiale et le dépôt

La spec d'origine présentait comme acquis plusieurs éléments absents du code. Ils sont
listés ici parce qu'ils déterminent le périmètre réel du travail.

| Affirmation de la spec initiale | État réel |
|---|---|
| « la logique page-based existe déjà dans `api.json` » | `api.json` n'est pas versionné. `src/data/quran/rub.ts` en est un dérivé appauvri, sans `is_overlap`, `surah_breakdown` ni `fraction`, et avec des `endAyah` corrompus (`rub-20` → `14`, `rub-30` → `0`, `rub-42` → `0`). |
| « un système d'activation partielle permet d'indiquer… » | Inexistant. `getRubsForSurah()` (`src/data/quran/quran-structure.ts:43`) fait `RUBS.filter(r => r.startSurah === surahNumber)` — exactement le calcul naïf que la spec dénonce. |
| « le fix a ramené 79 → 47 chevauchements » | Aucun code de détection de chevauchement dans le dépôt. Ce travail a eu lieu dans le script qui a produit `api.json`, hors dépôt. |
| `ALTER TABLE rub_progress …` | Table inexistante. L'équivalent réel est `tracked_sections` + `revision_logs` (`supabase/migrations/20260617_schema.sql`). |

Deux contraintes que la spec initiale ne mentionnait pas :

- **Un espacement existe déjà.** `computeNextRevisionDate()` (`src/lib/tracker/cycle-engine.ts:54`)
  dérive la prochaine date de `cycleDays`, de la difficulté et d'un multiplicateur interne.
  C'est un doublon fonctionnel direct des paliers.
- **Tout est cloisonné par mode** (`lecture` / `memorisation`), via `mode_key`.

### Défauts des données sources

`api.json` comporte deux champs non fiables, vérifiés par recoupement avec sa propre table
`surahs` :

**`surah_number_end` est décalé d'un cran** — il enregistre la sourate du début du Rub'
suivant.

| Rub' | pages | `surah_number_end` | réalité |
|---|---|---|---|
| 30 | 74-76 | `4` (An-Nisaa) | An-Nisaa commence p. 77 |
| 42 | 104-105 | `5` (Al-Maaida) | Al-Maaida commence p. 106 |
| 220 | 550-552 | `62` (Al-Jumu'a) | Al-Jumu'a commence p. 553 |

**`surah_breakdown` attribue chaque page à une seule sourate**, perdant toutes les sourates
courtes qui partagent une page.

| Rub' | pages | `breakdown` | sourates manquantes |
|---|---|---|---|
| 236 | 589-590 | 83, 85 | 84 (Al-Inshiqaaq, p. 589) — pourtant sourate de départ du Rub' |
| 237 | 591-593 | 86, 87, 89 | 88 (Al-Ghaashiya, p. 592) |
| 239 | 596-598 | 92, 95, 97 | 93, 94, 96 |
| 240 | 599-604 | 98, 100, 103, 106, 109, 112 | 99, 101, 102, 104, 105, 107, 108, 110, 111, 113, 114 |

Conséquence : avec une pondération par fraction de page, une quinzaine de sourates courtes
auraient un poids nul partout et afficheraient 0 % en permanence. Les fractions doivent donc
être recalculées à l'ayah.

## Décisions

| # | Décision |
|---|---|
| D1 | Le palier **remplace** l'espacement existant. La difficulté devient une étiquette informative, sans effet sur aucune date. |
| D2 | Le palier est stocké **uniquement au niveau Rub'** (240 unités). Juz, Hizb et Sourate sont des vues agrégées. Le niveau de suivi par défaut passe de `hizb` à `rub`. |
| D3 | Le palier est **propre à chaque mode** : clé `(user_id, mode_key, rub_id)`. |
| D4 | Montée P1→P2 : 3 passages consécutifs sans erreur. Montée P2→P3 : 4 passages consécutifs **et** 30 jours depuis l'entrée en P2. Seuils configurables dans `tracker_settings`. |
| D5 | Trois résultats de passage : `sans_erreur`, `erreur`, `oubli`. Le troisième est présenté en lien discret, pas en bouton plein. |
| D6 | Les chevauchements sont traités par **pondération automatique** via `fraction`, sans action utilisateur. |
| D7 | Les fractions sont **recalculées à l'ayah**, pas héritées du découpage par page. |
| D8 | Le palier n'est **jamais stocké** : il est dérivé de l'historique des passages par une fonction pure. |

### Justification de D8

Rendre les seuils configurables (D4) et stocker le palier sont incompatibles : passer
`min_jours_p2` de 30 à 60 rendrait périmés tous les paliers déjà calculés, imposant un
recalcul de masse à chaque changement de réglage. Dériver le palier de l'historique élimine
le problème : la re-dérivation est automatique au prochain rendu.

Bénéfices annexes : aucune migration de données, cœur du système testable sans base (comme
les 11 suites de tests existantes), état auditable en lisant l'historique, et parité gratuite
entre `LocalTrackerProvider` (hors-ligne) et Supabase.

Coût : un recalcul à chaque chargement, de l'ordre de quelques milliers d'entrées parcourues
une fois. Si cela devenait un problème, un cache mémoire dans le store le résout sans
toucher au modèle de données.

## Architecture

### Couche 1 — Données Coran

`scripts/generate-quran-data.ts` lit `src/data/quran/api.json` et régénère
`src/data/quran/rub.ts`.

Bornes exactes :

```
Rub' i   : début = verse_key[i]
           fin   = verset précédant verse_key[i+1]
Rub' 240 : fin   = 114:6
```

Répartition entre sourates traversées, à partir de `ayahs_count` :

```
rub-1 couvre 1:1 → 2:25   (rub-2 commence à 2:26)

  sourate 1 : ayahs 1-7    ( 7 ayahs)  fraction 0.219
  sourate 2 : ayahs 1-25   (25 ayahs)  fraction 0.781
                            ──────────
                            32 ayahs    Σ = 1.000
```

À comparer au découpage par page de `api.json`, qui donnait 0.25 / 0.75 sur la base de
1 page contre 3 : proche ici, mais l'écart devient déterminant sur le juz 'amma.

Le type `Rub` (`src/types/quran.ts`) gagne trois champs :

```ts
endSurah: number;
surahBreakdown: SurahShare[];   // { surahNumber, ayahs, fraction }
isOverlap: boolean;             // dérivé : surahBreakdown.length > 1
```

`endAyah` cesse d'être corrompu.

`getRubsForSurah()` devient
`RUBS.filter(r => r.surahBreakdown.some(s => s.surahNumber === surahNumber))`, ce qui
rattrape les Rub' contenant une sourate sans y commencer.

**Invariants, vérifiés par test sur les 240 Rub' :**

1. 240 Rub', 60 Hizb, 30 Juz, 114 sourates
2. Contiguïté : fin du Rub' *i* + 1 ayah = début du Rub' *i+1*
3. Pour chaque Rub' : `Σ fraction = 1.0` (à ε près)
4. Chaque sourate de 1 à 114 a un poids non nul quelque part
5. `Σ ayahs sur les 240 Rub' = Σ ayahs_count des 114 sourates`

Le nombre de Rub' à cheval résultant sera différent des 47 annoncés dans la spec initiale :
un calcul à l'ayah compte comme chevauchement tout Rub' traversant deux sourates, et sur le
juz 'amma un même Rub' en traverse jusqu'à 17. Ce nombre est un résultat à constater, pas un
objectif ; les invariants ci-dessus sont la garantie de justesse.

### Couche 2 — Moteur de paliers

`src/lib/tracker/palier-engine.ts` :

```ts
export type Palier = 1 | 2 | 3;
export type PassageResult = 'sans_erreur' | 'erreur' | 'oubli';

export interface PalierSeuils {
  passagesRequisP1: number;   // 3
  passagesRequisP2: number;   // 4
  minJoursP2: number;         // 30
  intervalleP1: number;       // 3 jours
  intervalleP2: number;       // 6 jours
  intervalleP3: number;       // 12 jours
}

export interface PalierState {
  palier: Palier;
  passagesConsecutifsSansErreur: number;
  dateEntreePalier: string | null;
  dernierPassage: string | null;
  prochainPassagePrevu: string | null;
}

export function computePalierState(
  passages: { date: string; result: PassageResult }[],
  seuils: PalierSeuils
): PalierState;
```

Implémentée comme un réducteur `applyPassage(state, passage, seuils)`. Aucune dépendance à
la base, aucune notion de « maintenant » implicite : tout est passé en argument, donc le
comportement est déterministe et testable.

**Règles de transition :**

| Résultat | Effet |
|---|---|
| `oubli` | palier → 1, compteur → 0 |
| `erreur` | palier → `max(1, palier − 1)`, compteur → 0 |
| `sans_erreur` | compteur + 1, puis montée si les seuils sont atteints |

Montées :

- P1 → P2 : `compteur >= passagesRequisP1`
- P2 → P3 : `compteur >= passagesRequisP2` **et** `date − dateEntreePalier >= minJoursP2`

À chaque montée : `dateEntreePalier = date du passage`, `compteur = 0`.

Après chaque passage : `dernierPassage = date`,
`prochainPassagePrevu = date + intervalle[palier]`.

**Points laissés ouverts par la spec initiale, tranchés ici :**

- `dateEntreePalier` est **réinitialisée à chaque changement de palier, descente comprise**.
  Sans cela, un Rub' tombant de P3 à P2 conserverait sa vieille date d'entrée et remonterait
  en P3 dès le passage suivant sans refaire les 30 jours : la descente serait cosmétique.
- **Un Rub' sans aucun passage n'a pas de palier** — son statut est `new`, valeur déjà
  présente dans `SectionStatus`. La règle « mémorisé depuis < 3 semaines » suppose une date
  de mémorisation absente de l'application ; le premier passage enregistré fait office
  d'entrée en palier 1.

Les intervalles retenus sont les milieux des plages de la spec initiale (2-3 → 3, 5-7 → 6,
10-15 → 12) : une plage ne peut pas produire une date, et le milieu est le choix neutre.

### Couche 3 — Agrégation

`src/lib/tracker/palier-aggregation.ts` :

```ts
export interface PalierDistribution {
  p1: number;       // part du poids total en palier 1
  p2: number;
  p3: number;
  nouveau: number;  // part du poids sans aucun passage (state === null)
}                   // p1 + p2 + p3 + nouveau === 1

export function aggregatePaliers(
  parts: { state: PalierState | null; poids: number }[]
): { distribution: PalierDistribution; prochainPassagePrevu: string | null };
```

Le `poids` est la seule chose qui distingue les conteneurs :

- **Hizb, Juz** : les Rub' s'y emboîtent exactement (4 par Hizb, 8 par Juz). Poids = 1.
- **Sourate** : poids = `fraction` issue de `surahBreakdown`.

`prochainPassagePrevu` du conteneur = **minimum** de ceux de ses Rub' : un Hizb est dû dès
que son Rub' le plus fragile l'est. Le statut se déduit ensuite par `computeSectionStatus()`,
inchangée.

## Modèle de données

### Migration

```sql
ALTER TABLE revision_logs ADD COLUMN result TEXT
  CHECK (result IN ('sans_erreur','erreur','oubli'));

ALTER TABLE tracker_settings
  ADD COLUMN passages_requis_p1 SMALLINT NOT NULL DEFAULT 3,
  ADD COLUMN passages_requis_p2 SMALLINT NOT NULL DEFAULT 4,
  ADD COLUMN min_jours_p2       SMALLINT NOT NULL DEFAULT 30,
  ADD COLUMN intervalle_p1      SMALLINT NOT NULL DEFAULT 3,
  ADD COLUMN intervalle_p2      SMALLINT NOT NULL DEFAULT 6,
  ADD COLUMN intervalle_p3      SMALLINT NOT NULL DEFAULT 12;

ALTER TABLE tracker_settings
  ALTER COLUMN primary_tracking_level SET DEFAULT 'rub';
```

Le changement de `DEFAULT` ne s'applique qu'aux nouvelles lignes : le réglage des
utilisateurs existants n'est pas réécrit.

Aucune table `rub_palier_progress` n'est créée — c'est la conséquence directe de D8.

### Cascade

`markAsRevised(sectionId, result)` résout la section vers ses Rub' et écrit une ligne
`revision_logs` par Rub', toutes portant le même `result` :

```
markAsRevised('hizb-12', 'sans_erreur')
  → revision_logs × 4  (rub-45, rub-46, rub-47, rub-48)
```

Cocher un Rub' seul n'écrit qu'une ligne. `undoRevision` supprime le lot correspondant.

## Interface

| Composant | Rôle |
|---|---|
| `PassageResultPicker` | Sans erreur / Erreur en boutons pleins ; **Oublié en lien discret dessous**, pour que ce soit un choix conscient et non un réflexe |
| `PalierBadge` | Palier d'un Rub' — 1 Sabqi · 2 Intermédiaire · 3 Manzil |
| `PalierDistributionBar` | Barre empilée sur `JuzCard`, `HizbCard`, `SourateCard` |
| `DifficultySelector` | Conservé ; l'étiquette précise qu'il n'affecte plus la planification |

## Ce qui est supprimé

`computeNextRevisionDate()` (`src/lib/tracker/cycle-engine.ts:54`) et ses tests. C'est la
fonction que le palier remplace ; la conserver laisserait deux moteurs se disputer la même
date.

`computeCycleStats()` **reste intacte** : elle répond à une autre question — combien de
sections par jour pour boucler la sélection en N jours — qui relève du pilotage de volume,
pas de l'espacement par item.

## Cas limites

1. **Un seul passage compte par Rub' et par jour**, le dernier saisi faisant foi. Sans cette
   règle, trois clics dans la même journée feraient monter un Rub' de P1 à P2, ce qui viderait
   les paliers de leur sens. Cette règle absorbe aussi le doublon quand un Rub' est coché via
   son Hizb puis directement.

   Le dédoublonnage a lieu **au rejeu, pas à l'écriture** : `revision_logs` conserve toutes
   les lignes, et `computePalierState` ne retient que la dernière de chaque journée avant de
   dérouler la séquence. L'historique reste ainsi complet et auditable, et `undo` se limite à
   supprimer des lignes sans avoir à reconstruire quoi que ce soit.
2. **Les passages sont triés par date avant rejeu**, jamais pris dans l'ordre d'insertion :
   une saisie rétroactive corromprait sinon la séquence.
3. **Les `revision_logs` antérieurs à la migration ont `result = NULL`** et sont rejoués comme
   `sans_erreur` : cocher « révisé » signifiait un passage réussi. C'est le seul choix qui ne
   détruit pas d'historique.

## Tests

Tous en fonctions pures, sans base, dans le style des 11 suites existantes.

**`palier-engine`**

- Montée P1 → P2 à 3 passages consécutifs sans erreur
- Blocage P2 → P3 tant que les 30 jours ne sont pas écoulés, même avec 4 passages
- Montée P2 → P3 quand les deux conditions sont réunies
- Descente d'un cran sur `erreur`
- Retour direct en P1 sur `oubli` depuis P3
- Plancher : `erreur` en P1 laisse en P1
- `dateEntreePalier` réinitialisée en descente
- Compteur remis à 0 sur `erreur` et sur `oubli`
- Séquence longue de bout en bout

**`palier-aggregation`**

- Hizb homogène (4 Rub' en P3)
- Hizb hétérogène (3 Rub' en P3, 1 en P1) — vérifie que `prochainPassagePrevu` suit le Rub'
  le plus fragile
- Sourate avec Rub' à cheval — vérifie que la fraction corrige le pourcentage
- Sourate courte du juz 30 — cas qui affichait 0 % avec le découpage par page

**`quran-data`**

- Les 5 invariants de la couche 1

**`cascade`**

- Cocher un Hizb écrit 4 lignes `revision_logs`
- `undo` en supprime 4
- Dédoublonnage de deux passages le même jour sur le même Rub'

## Prérequis

`api.json` doit être versionné dans le dépôt (`src/data/quran/api.json`). Les champs
nécessaires y sont déjà : `verse_key` par Rub' et `ayahs_count` par sourate.
