# Quran Tracker V3 : spec de design

Date : 21 déc. 2026 · Maquette : `docs/design/v3/maquettes.html`, à ouvrir dans un navigateur ; elle est autonome et embarque la vraie police QPC v4 de la page 50.
Intention : **un carnet de récitation calme**, avec le vert profond, l'or et le papier crème actuels. On améliore l'existant sans changer de marque. En sombre, l'application devient une nuit verte, jamais un gris neutre.

Pages concernées : toutes privées (application, `noindex`), donc la section Référencement ne s'applique pas.

---

## 0. Décisions à faire valider par l'utilisateur

| # | Décision proposée | Alternative |
|---|---|---|
| D1 | La barre du bas passe à **4 onglets** (Aujourd'hui, Sourates, Coran, Programme) ; **Profil sort** et rejoint le menu sous le nom « Paramètres ». | Garder 5 onglets en remplaçant Profil par Progression. |
| D2 | Le menu hamburger reprend **la barre latérale du PC (6 entrées)**, bouton en haut à droite de l'en-tête. | Un menu limité à Progression et Paramètres. |
| D3 | Coran en sombre : la page **« Nuit » par défaut** (palette sombre fournie dans la police), et « Papier » en option. | Garder le papier par défaut. |
| D4 | Niveau **Ancien : rouge → ardoise bleue**. Le rouge et l'orangé sont réservés au retard et à l'erreur. | Garder le rouge, mais alors la pastille de retard ne se distingue plus de « Ancien ». |
| D5 | « Minimum à lire par jour » quitte l'accueil pour l'onglet Programme › Révision. | Le garder sur l'accueil, sous la liste du jour. |
| D6 | Sur la page Coran, les 3 sélecteurs, le champ page et le bouton OK sont remplacés par **un seul bouton « Sourate, juz, page »** qui ouvre une feuille. La taille du texte et le choix Nuit / Papier passent dans un réglage « Aa ». | Garder le formulaire en ligne, qui est dense à 390 px. |

---

## 1. Cadrage et parcours (mobile)

| Parcours | Avant | Après |
|---|---|---|
| Ouvrir Progression | inaccessible hors d'une carte de l'accueil | menu → Progression : **2 appuis** depuis n'importe quel écran |
| Lire la part de lecture du jour | n'existe pas | Programme → Lecture → « Lire la part du jour » : **2 appuis** (1 si l'onglet Lecture est mémorisé) |
| Créer un programme de lecture | n'existe pas | Programme → Lecture → Créer → 3 choix → Commencer : **4 appuis** (« Tout le Coran » est présélectionné) |
| Répartir les retards | n'existe pas | Accueil → Répartir → aperçu → Répartir : **2 appuis**, avec annulation possible 5 s |
| Changer de thème | n'existe pas | menu → Paramètres → Affichage : **3 appuis** |

---

## 2. Tokens

### 2.1 Mise en place

- `app/globals.css` : déclarer les variables `--qt-*` en **canaux RGB** (`--qt-ink: 20 32 43;`) dans `:root` (clair) et `.dark` (sombre). Supprimer les anciens `--qt-bg`, `--qt-text` et utilitaires `.text-qt-*` : 0 usage, vérifié par grep. Réaligner les variables shadcn (`--background`, `--border`…) sur les nouveaux tokens, ou les retirer si `src/components/ui` n'existe plus (c'est le cas).
- `tailwind.config.ts` : `colors: { canvas: 'rgb(var(--qt-bg) / <alpha-value>)', surface: …, sunken: '--qt-surface-2', line, 'line-soft', ink, 'ink-2', 'ink-3', 'ink-4', brand, 'brand-strong', 'brand-ink', 'brand-tint', 'brand-line', 'on-brand', chrome, gold, 'gold-ink', 'gold-tint', late, 'late-tint', 'late-line', danger, 'danger-tint', 'danger-line', info, 'info-tint', lvl: { 'new-bg', … }, page, 'page-ink', mk: { rouge, … } }`. `darkMode: ['class']` reste tel quel.
- **Sans flash au chargement** : un script inline dans `<head>` (layout) lit `localStorage['qt:theme']` (`light` | `dark` | `system`, `system` par défaut), pose `class="dark"` sur `<html>` avant l'affichage, et écoute `matchMedia('(prefers-color-scheme: dark)')` en mode `system`. On ajoute `color-scheme: light` ou `dark` sur `html` pour que les `select` natifs et les barres de défilement suivent le thème.
- `themeColor` du layout : `[{ media: '(prefers-color-scheme: light)', color: '#0f4a3a' }, { media: '(prefers-color-scheme: dark)', color: '#0f241d' }]`, mis à jour par le script quand le choix est forcé. La valeur actuelle `#161412` ne correspond à aucun des deux thèmes.
- `GREEN` / `GOLD` (AppShell) : les supprimer à terme. En attendant, `GREEN` devient `'rgb(var(--qt-brand))'` pour les **fonds**. Pour les **textes et icônes**, utiliser `rgb(var(--qt-brand-ink))` : en sombre, les deux valeurs diffèrent (voir § 3).
- `LEVEL_STYLE` (`schedule.ts`) : les valeurs deviennent `rgb(var(--qt-lvl-new-bg))`, etc. Le code appelant ne change pas.
- Pas de transition animée au changement de thème : bascule instantanée, sans `transition: all`.

### 2.2 Valeurs et contrastes mesurés (WCAG 2.x, ratio calculé)

Seuils : texte 4,5:1 ; élément non textuel (contour, icône porteuse de sens, trait) 3:1.

| Token | Clair | Sombre | Rôle | Contraste mesuré (clair / sombre) |
|---|---|---|---|---|
| `bg` | `#f6f4ef` | `#0e1714` | fond de page | — |
| `surface` | `#ffffff` | `#16211d` | cartes, barre du bas, feuilles | — |
| `surface-2` | `#eeebe3` | `#1e2b26` | piste de segment, barre de progression, encadré résumé | — |
| `line` | `#e1ddd3` | `#2a3833` | bordures de champ et de carte | décoratif |
| `line-soft` | `#ece8df` | `#223029` | séparateurs de liste | décoratif |
| `ink` | `#14202b` | `#ece7dc` | texte principal | 16,52 / 13,42 sur surface |
| `ink-2` | `#4a5562` | `#c3c8c2` | texte secondaire fort | 7,59 / 9,74 sur surface |
| `ink-3` | `#5f6a77` | `#9aa49e` | texte atténué (méta, aide) | 5,51 et 5,01 sur bg et 4,62 sur surface-2 / 6,44 et 7,10 et 5,72 |
| `ink-4` | `#7f8994` | `#6f7a74` | **icônes décoratives uniquement**, jamais du texte | 3,23 sur bg / 3,71 sur surface |
| `brand` | `#0f4a3a` | `#2a7d62` | fond des boutons principaux, barre de progression | `on-brand` dessus : 10,19 / 4,99 ; contour sur surface : — / 3,32 |
| `brand-strong` | `#0b3a2d` | `#23694f` | appui | blanc dessus : — / 6,55 |
| `brand-ink` | `#0f4a3a` | `#7fcaa8` | liens, icônes et textes de marque | 10,19 / 8,60 sur surface ; 8,81 / 6,49 sur brand-tint |
| `brand-tint` | `#e6f1ec` | `#173a2e` | onglet actif, pastilles de juz, encadré « Part du jour » | — |
| `brand-line` | `#cfe0d8` | `#275443` | bordure des boutons secondaires | — |
| `on-brand` | `#ffffff` | `#ffffff` | texte sur `brand` | voir `brand` |
| `chrome` | `#0f4a3a` | `#0f241d` | en-tête mobile, barre latérale | or dessus : 5,16 / 8,25 |
| `gold` | `#d9b45f` | `#d9b45f` | filet sous les titres, « Tracker », focus | décoratif |
| `gold-ink` | `#8a5a00` | `#e3bd6a` | texte « Avancée » | 5,93 sur blanc / 9,26 ; sur gold-tint : 5,35 / 8,02 |
| `gold-tint` | `#fbf3dd` | `#33290f` | fond de la pastille « Avancée » | — |
| `late` | `#9a4d12` | `#f0a874` | retard (texte, icône) | 6,10 sur blanc / 8,32 ; sur late-tint : 5,49 / 7,18 |
| `late-tint` / `late-line` | `#fdf1e7` / `#f1d3bb` | `#3a2617` / `#5a3a22` | fond et bordure du retard | — |
| `danger` | `#a31d1d` | `#f29a92` | erreur, suppression, retard ≥ 7 j | 7,63 / 7,73 ; sur danger-tint : 6,50 / 7,15 |
| `danger-tint` / `danger-line` | `#fde8e8` / `#f4c9c6` | `#3a1d1b` / `#5c2a27` | | — |
| `info` / `info-tint` | `#3b6bb5` / `#e7eef9` | `#8fb2e6` / `#1c2a3d` | carte « Sourates suivies » | 5,31 / 7,62 |
| `lvl-new-bg/ink/dot` | `#dcf2e2` `#1f6b3a` `#2f9e57` | `#183826` `#8fd6a8` `#4cb978` | Nouveau | 5,54 / 7,57 |
| `lvl-mid-bg/ink/dot` | `#fdeecb` `#8a5a00` `#e5a823` | `#3a2d12` `#eec36a` `#e5a823` | Intermédiaire | 5,16 / 8,09 |
| `lvl-old-bg/ink/dot` (D4) | `#e3eaf3` `#2f4b6e` `#4f74a8` | `#1d2b3d` `#a9c3e6` `#6f98d0` | Ancien | 7,37 / 7,94 |
| `page` / `page-ink` | `#ffffff` / `#1b2430` | Nuit `#121b18` / `#ffffff` ; Papier `#efe8d6` / `#1b2430` | feuille du mushaf | — / 17,56 (Nuit), 12,81 (Papier) |
| `scrim` | `rgba(11,20,17,.45)` | `rgba(0,0,0,.6)` | fond derrière une feuille ou le menu | — |
| ombre | `0 1px 2px rgba(20,32,43,.06)` | aucune ; la bordure `line-soft` sépare | | — |

Valeurs corrigées par rapport à l'existant (constat mesuré) :
- `#6b7683`, 81 usages, passe à `#5f6a77` : il tombait à **4,20 sur le fond de page** et **3,81 sur la piste du segment**, sous le seuil AA.
- `#8a939e`, 20 usages (texte) : 3,11 sur blanc, sous le seuil. Le texte passe à `ink-3`, et l'icône décorative à `ink-4`.
- `#aab1ba` (2,16) et `#7b8591`, onglet inactif de la barre du bas à 3,75 : remplacés par `ink-3` (texte) ou `ink-4` (icône décorative).
- Encre orange `#f08c00` passe à `#c26a00` : le trait ne faisait que 2,48 sur page blanche.

---

## 3. Table de migration (mécanique)

Règle : `bg-[#x]` devient `bg-<token>`, `text-[#x]` devient `text-<token>`, `border-[#x]` devient `border-<token>`. Pour `style={{ color: X }}` / `style={{ background: X }}`, utiliser la classe correspondante, ou `rgb(var(--qt-…))` si la valeur est calculée.

| Existant (usages) | Contexte | Token |
|---|---|---|
| `#f6f4ef` (6), `#f5f3ef` (3), `#f3f1ec` (2), `#faf8f3` (3) | fond de page, zones calmes | `bg` |
| `#ffffff` / `bg-white` | cartes, champs, barre du bas | `surface` |
| `#ece9e1`, `#f1eee6` (5), `#eee9df` (fond, 2), `#e8ecef` (2), `#eee9df` (piste) | pistes, segments, zones enfoncées | `surface-2` |
| `#e1ddd3` (23), `#e8e4da`, `#e2ddd6` | bordures | `line` |
| `#ece8df` (14), `#eee9df` (`divide`/`border`, 9) | séparateurs | `line-soft` |
| `#14202b` (8), `#1b2430` (7), `#1a1714` (2), `#2b3643` (9) | texte principal | `ink` |
| `#4a5562` (6), `#3b4654`, `#5c5852` | texte secondaire | `ink-2` |
| `#6b7683` (81), `#7b8591` (2), `#9c9890`, `#8a939e` **sur du texte** (env. 14) | texte atténué | `ink-3` |
| `#8a939e` **sur une icône** (chevrons, env. 6), `#aab1ba` (7), `#b5bcc5` | icône décorative, poignée | `ink-4` |
| `GREEN` `#0f4a3a` en **fond** (bouton, barre, barre de progression) | | `brand` |
| `GREEN` en **texte ou icône**, `text-[#0f4a3a]` (3) | | `brand-ink` |
| `GREEN` sur en-tête mobile et barre latérale | | `chrome` |
| `GREEN_DARK` `#0b3a2d` | appui | `brand-strong` |
| `#e6f1ec` (12), `#f0f7f4` | onglet actif, pastilles, fond « Révisée » | `brand-tint` |
| `#cfe0d8` (3), `#4d8a76`, `#5b8a72` | bordure de bouton secondaire, accent doux | `brand-line` (accent doux : `brand-ink`) |
| `GOLD` `#d9b45f`, `ring-[#d9b45f]`, `border-[#d9b45f]`, `#c9a24a` | filet, « Tracker », anneau de focus | `gold` |
| `#8a5a00` (9) hors badge de niveau, `#b8841a`, `#c9962b`, `#e0a526` (4) | « Avancée », accent or en texte | `gold-ink` |
| `#fbf3dd`, `#fef6e0` (3), `#fefaee`, `#fbf6e8` | fond or pâle | `gold-tint` |
| `#9a4d12` (2), `#fdf1e7` | avertissement (AuthModal, AccountCard) et retard | `late` / `late-tint` |
| `#a31d1d` (12), `#b42318` (11), `#c92b2b` (2), `#d83a34` hors niveau, `#d6544a` | erreur, suppression | `danger` |
| `#fde8e8` (6), `#fdf3f2`, `#fff0ef` | fond d'erreur | `danger-tint` |
| `#f4c9c6` (3), `#f2a7a2` (3), `#f2d0cc`, `#f8c9c4` | bordure d'erreur | `danger-line` |
| `#3b6bb5`, `#1a5cd4` / `#e7eef9` | carte Sourates suivies | `info` / `info-tint` |
| `LEVEL_STYLE.*` (`#dcf2e2` `#1f6b3a` `#2f9e57` `#eef8f0` `#cfe8d5`, `#fdeecb` `#8a5a00` `#e5a823` `#fff7e6` `#f3dfae` `#f3e3b3`, `#fde1df` `#a31d1d` `#d83a34` `#fff0ef` `#f4c9c6`) | badges et colonnes de niveau | `lvl-*-bg` / `-ink` / `-dot` ; `colBg` = `lvl-*-bg` à 45 % (`/ 0.45`), `colBorder` = `lvl-*-dot` à 30 % |
| `#1a7a3c`, `#16a34a` (hors encres) | succès | `brand-ink` |
| `MARK_COLORS.hex` | encres du stylet | `mk-<clé>` (voir § 4.3) |
| `QuranPage` `text-[#1b2430]`, `bg-[#fbf6e8]`, `text-[#0f4a3a]`, `border-[#d9b45f]` | feuille du mushaf, cartouche de sourate | `page-ink`, `gold` à 12 % sur `page`, `brand-ink`, `gold` |
| `#161412` (themeColor) | | voir § 2.1 |

Ordre conseillé : AppShell, puis LevelBadge et `LEVEL_STYLE`, puis `app/page.tsx`, puis `progression`, `ItemSheet`, `LevelsBoard`, puis le reste. Contrôle de fin : `grep -rnoE "#[0-9a-fA-F]{6}" app src` ne renvoie plus que `globals.css`, `layout.tsx` (themeColor) et `useMarksStore.ts` (clés des encres).

---

## 4. Page du Coran en sombre

### 4.1 Décision (D3) : « Nuit » par défaut, « Papier » en option

**Fait vérifié** : chaque police QPC v4 COLRv1 (`p<N>.woff2`) contient 6 palettes CPAL, lues avec fontTools sur `p50.woff2` : 0 clair tajwid, **1 sombre tajwid (texte `#ffffff`, couleurs éclaircies pour fond sombre)**, 2 sépia, 3 à 5 identiques sans tajwid. L'éditeur a donc prévu le fond sombre : on n'a pas à inverser les couleurs, ce qui fausserait les couleurs du tajwid, et on n'est pas obligé de garder une page claire qui éblouit la nuit. Le rendu de la palette 1 a été vérifié dans Chromium (section 9 de la maquette).

Mise en œuvre :
- Dans `loadPageFont(page)` (`src/lib/quran/qpc.ts`), après `document.fonts.add`, insérer une seule fois par page la règle suivante dans une feuille `<style id="qpc-palettes">` : `@font-palette-values --qpc-nuit-p${page} { font-family: qpc-v4-p${page}; base-palette: 1; }`.
- Dans `QuranPage`, quand le thème est sombre et la page en mode Nuit : `style={{ fontPalette: \`--qpc-nuit-p${page}\` }}`, fond `page`, cartouche et basmala en `brand-ink`.
- Si `CSS.supports('font-palette', 'normal')` est faux, on force Papier et le réglage affiche : « Mode Nuit indisponible sur ce navigateur ».
- Le réglage `qt:coran-page` vaut `nuit` ou `papier`. Il vit sur la page Coran, dans le panneau « Aa » (avec la taille du texte), et n'apparaît qu'en thème sombre. Ce n'est pas un réglage général, d'où son absence des Paramètres (règle « un réglage, un endroit »).
- En mode Papier, la page vaut `#efe8d6` : un crème atténué, pour que la page ne soit pas un rectangle blanc éblouissant au milieu d'un fond sombre. Le texte y fait 12,81:1.

### 4.2 Encres du stylet

La couleur d'un trait est **enregistrée par sa clé** (`rouge`…), ce qui est déjà le cas dans `useMarksStore`. Seule la valeur affichée dépend de la page.

| Clé | Page claire / Papier | Contraste (blanc · papier) | Page Nuit | Contraste sur `#121b18` |
|---|---|---|---|---|
| rouge | `#d42020` | 5,21 · 4,27 | `#ff7a70` | 6,92 |
| orange | `#c26a00` (au lieu de `#f08c00`) | 3,92 · 3,21 | `#ffb347` | 9,86 |
| vert | `#13843c` (au lieu de `#16a34a`) | 4,78 · 3,91 | `#5fd38a` | 9,34 |
| bleu | `#2563eb` | 5,17 · 4,23 | `#7aa7ff` | 7,36 |
| violet | `#7c3aed` | 5,70 · 4,66 | `#b79bff` | 7,65 |
| noir, renommé « Encre » | `#111111` | 18,9 | `#f1ece0` | 14,90 |

`InkLayer` lit `var(--qt-mk-<clé>)`. Le conteneur de page porte la classe `.paper` ou `.night`, qui redéfinit ces variables.

---

## 5. Navigation : menu hamburger

- **Bouton** : à droite de l'en-tête mobile, après la date. Zone tactile de 44 × 44, icône `Menu` (lucide), `aria-label="Ouvrir le menu"`, `aria-expanded`, `aria-controls`.
- **Panneau** : tiroir depuis la droite, du côté du bouton, sur 86 % de la largeur (336 px au plus), fond `surface`, voile `scrim`. Il se ferme par la croix, un appui sur le voile, Échap, le geste de balayage vers la droite ou le choix d'une entrée. Le focus est piégé dedans et revient au bouton à la fermeture ; la page dessous reçoit `inert`.
- **Contenu (D2)** : marque en haut, puis Aujourd'hui, Mes sourates, Coran, Programme (« Révision et lecture »), **Progression** (« Pages lues, maîtrise des sourates »), un filet, puis **Paramètres** (« Affichage, cycles, données »). L'entrée active a un fond `brand-tint`, sans liseré. Les lignes font 52 px de haut. La date figure en pied.
- **Barre du bas (D1)** : 4 onglets. `NAV` garde un seul tableau : `mobile: true|false` indique ce qui va dans la barre, le menu affiche tout.
- **PC (≥ 1024 px)** : pas de bouton menu. La barre latérale existante affiche déjà les 6 entrées, sans changement.
- **Tablette (768–1023)** : comme le mobile.

---

## 6. Programme : Révision et Lecture

### 6.1 Structure
- `PageTitle` « Programme », puis le **segment** `[Révision | Lecture]` (icônes `RefreshCw` / `BookOpen`, 44 px, `role="tablist"`). L'onglet choisi va dans l'URL (`/programme?onglet=lecture`) et en `localStorage`, pour que le lien depuis Coran ou l'accueil ouvre le bon onglet.
- Changer d'onglet n'anime pas le contenu (action fréquente) ; seul le fond actif glisse en 180 ms.

### 6.2 Onglet Révision (existant amélioré)
- Une phrase d'introduction : « Révision des sourates apprises · 14 prochains jours ».
- La carte compacte « Minimum à lire par jour » vient de l'accueil (D5) : total et 3 pastilles de niveau.
- Les cartes de jour restent. **Aujourd'hui** est cerné en `brand-line` et ses retards portent leur pastille. Le titre de ligne est sur une ligne, les pastilles passent dessous si la place manque, et la plage de pages reste alignée à droite (correctif de débordement constaté en maquette).
- Les jours vides consécutifs se regroupent : « jeu. 24 – ven. 25 déc. · Rien de prévu ».

### 6.3 Onglet Lecture : états

| État | Contenu |
|---|---|
| **Vide** | Icône dans une pastille `brand-tint`, « Aucun programme de lecture », une phrase d'explication, le bouton « Créer un programme de lecture », puis « Aussi possible depuis la page Coran ». |
| **En cours** | Carte : surtitre « Programme de lecture », nom (« Coran complet », « Juz 1 à 5 », « Al-Kahf à An-Nas »), méta « Juz 1 à 30 · 30 jours · fin le sam. 9 janv. », bouton crayon « Modifier le programme ». Puis la barre de progression et 3 tuiles : **Jour 11 / 30 · Pages lues 189 / 604 · Retard 13 p.** (la tuile Retard n'apparaît qu'en cas de retard, fond `late-tint`). Encadré **Part du jour** (`brand-tint`) : nombre de pages en grand, plage « p. 190 → 210 », « 0 / 21 lues », bouton principal **« Lire la part du jour »** qui ouvre `/coran?lecture=1&page=190`. Enfin la liste « À venir » (3 jours) et « Jours passés » (rond coché, ou horloge `late` si le jour est partiel, avec « 7 / 20 p. »). |
| **En retard** | Comme En cours, avec la tuile Retard et une phrase sous l'encadré : « Le retard est réparti sur les N jours restants : environ X page(s) de plus par jour. La date de fin ne change pas. » Aucune carte ni page ne passe en rouge. |
| **Part du jour terminée** | L'encadré passe en « Part du jour lue » avec une coche. Le bouton devient « Continuer à lire » en style secondaire. Les pages lues en avance réduisent les parts suivantes (règle à confirmer, § 12). |
| **Cycle terminé** | « Programme terminé », « Coran complet · 604 pages en 30 jours », bouton principal « Relancer le même programme », bouton discret « Créer un autre programme ». |
| **Chargement** | Squelette de la carte (3 barres) ; pas de toupie plein écran. |

Calculs affichés (pour la cohérence de l'interface ; la logique revient au développement) : part du jour = `ceil((total − lues) / jours restants, aujourd'hui inclus)`. Retard = `cible cumulée à la veille − lues`, si positif. La date de fin ne bouge jamais.

### 6.4 Création et modification (feuille du bas)
- Titre « Nouveau programme de lecture » ou « Modifier le programme », croix de fermeture, poignée.
- **Que voulez-vous lire ?** : segment `[Par juz | Par sourates]`.
  - Par juz : grille fixe de 6 colonnes × 5 lignes, boutons de 44 px, choix multiple avec `aria-pressed`. Lien « Tout le Coran » qui devient « Tout désélectionner » quand tout est choisi. Ce n'est pas une rangée de pastilles de filtre, donc le retour à la ligne est voulu.
  - Par sourates : deux `select` « De la sourate » / « À la sourate » (plage continue).
- **En combien de jours ?** : composant `NumberField` existant, de 1 à 30. À la borne, le bouton +/− est grisé et l'aide « 30 jours au plus » est affichée.
- **Début** : `[Aujourd'hui | Demain]`.
- **Résumé** recalculé en direct (`surface-2`) : « **604 pages en 30 jours**, soit 20 à 21 pages par jour. Fin le **mar. 19 janv.** » En modification : « Déjà lu : 42 pages. Les pages restantes seront réparties à partir d'aujourd'hui. »
- **Erreurs sur le champ fautif** : aucune sélection, « Choisissez au moins un juz » sous la grille ; plage inversée, « Choisissez une sourate après Al-Kahf » sous le second champ, bordure `danger`. Le bouton principal est désactivé, avec la raison écrite dessous.
- **Pied fixe** : « Commencer le programme » ou « Enregistrer ». En modification, sous un filet et loin de l'action principale, le bouton texte `danger` « Supprimer le programme » ouvre `ConfirmModal` : « Supprimer le programme de lecture ? » / « Votre avancée (189 pages lues) sera effacée. Cette action est définitive. » / [Supprimer] [Annuler].
- **Retours** : toast « Programme créé · 21 pages aujourd'hui », ou « Programme modifié ». Fermer la feuille avec des modifications non enregistrées demande « Abandonner les modifications ? ». Le brouillon est gardé en `sessionStorage`, pour ne rien perdre si l'application se recharge.
- **Depuis Coran** : bouton « Programme de lecture » dans le panneau « Aa ». Sans programme, il ouvre la même feuille, **pré-remplie avec la sourate ou le juz affiché**. Avec un programme, il devient « Part du jour · 5 / 21 » et mène à la part.

### 6.5 Lecture dans /coran
La barre d'action collante (en remplacement des boutons Facile / OK / Difficile retirés) affiche « Lecture · part du jour · **5 / 21** » et un seul bouton principal, « Page lue, suivante ». À la dernière page de la part : toast « Part du jour lue », puis retour sur Programme › Lecture. En révision, la même barre affiche « Révision · Al-Imraan · 1 / 27 pages ».

---

## 7. Sourates en retard (révision)

- **Pastille** `LateBadge` : « En retard de N j » avec l'icône `Clock` 12 px, fond `late-tint`, texte `late`. À partir de 7 jours, elle passe en `danger-tint` / `danger`. Elle s'ajoute à la pastille de niveau, sans la remplacer.
  - **Écart avec l'implémentation en cours** (`src/components/LateBadge.tsx`) : elle reprend exactement les couleurs du niveau Intermédiaire (`#fdeecb` / `#8a5a00`), et celles du niveau Ancien quand le retard est grave. Côte à côte, « Intermédiaire » et « En retard de 3 j » ont donc la même teinte. Il faut passer aux tokens `late` et `danger`, et appliquer D4.
- **Accueil, liste « À réviser »** : deux groupes titrés en petites capitales, **« En retard · N »** (icône horloge, texte `late`) en premier, puis **« Aujourd'hui · N »**. Dans le groupe en retard, la pastille de numéro prend la teinte `late-tint`. Pas de fond de carte coloré, pas de liseré.
- **Bouton** « Répartir les retards sur les prochains jours » (contour `late-line`, texte `late`, pleine largeur, 44 px), placé **sous le groupe en retard**. Il ouvre une feuille d'aperçu : « Répartir 2 révisions en retard », phrase « Elles sortent d'aujourd'hui et passent sur les jours les plus légers. Le reste du programme ne bouge pas. », la liste « Al-Kahf → mar. 22 déc. », puis [Annuler] [Répartir]. Après validation, un toast « 2 retards répartis sur 2 jours · Annuler » reste 5 s.
- Pas de retard : le groupe n'existe pas, la liste commence par « Aujourd'hui ».
- Sous-titre de page : « 7 révisions prévues · 2 en retard ».

---

## 8. Bouton stylet flottant (`InkFab`, déjà en cours)

Contrôle de cohabitation :
- **Barre du bas** : la limite actuelle `MOBILE_NAV = 72` doit ajouter `env(safe-area-inset-bottom)`, puisque la barre du bas le reçoit aussi.
- **Barre d'action Coran** : la première position se pose au-dessus de la barre « Page lue » (option déjà prévue). La page doit en outre réserver **72 px de marge en fin de contenu**, sinon, une fois défilée jusqu'en bas, la flèche « Page précédente » reste cachée sous le bouton : **défaut constaté sur la maquette** puis corrigé.
- **En-tête et menu** : la limite haute n'exclut pas l'en-tête mobile (≈ 72 px). On peut donc poser le bouton sur le bouton menu et le rendre inaccessible. Il faut ajouter `minTop = hauteur de l'en-tête + 12`. Quand le menu ou une feuille est ouvert, le bouton passe sous le voile (z-index 40 < 50/60) et reçoit `inert`.
- **Thème sombre** : fond `brand` (`#2a7d62`), à 3,52:1 sur la page Nuit et 3,66:1 sur le fond. On ajoute un anneau `0 0 0 1px rgba(255,255,255,.14)` et une ombre plus dense. Pastille : fond `surface`, texte `brand-ink`, bordure `brand`, soit 8,60:1 en sombre (au lieu de blanc / `GREEN` en dur).
- **Accessibilité** : `aria-label` avec le compteur (« Annoter la page, 3 traits »), puisque la pastille est `aria-hidden`. Le déplacement reste facultatif, et le bouton s'utilise au clavier (critère WCAG 2.5.7 respecté).
- Mouvement : suivi 1:1 du doigt, sans retour aimanté (le choix de l'implémentation en cours est conservé, c'est le plus sobre).

---

## 9. Mouvement

| Élément | Mouvement | Durée et courbe | Mouvement réduit |
|---|---|---|---|
| Appui sur bouton | `scale(.97)` | 120 ms `cubic-bezier(.23,1,.32,1)` | aucun |
| Menu (tiroir) | `translateX(100%) → 0` + voile en fondu | entrée 260 ms `cubic-bezier(.32,.72,0,1)`, sortie 200 ms | fondu 150 ms seulement |
| Feuille du bas | `translateY(100%) → 0` | 280 ms entrée / 200 ms sortie, interruptible (transition CSS, pas de keyframes) | fondu 150 ms |
| Panneau « Aa » | `scale(.96)` + fondu, origine en haut à droite (le déclencheur) | 160 ms | fondu |
| Segment Révision/Lecture | glissement du fond actif | 180 ms | instantané |
| Barre de progression | `scaleX` depuis la gauche | 300 ms ease-out, seulement au changement de valeur | instantané |
| Toast | montée de 8 px + fondu | 200 ms | fondu |
| Listes, cartes, changement de thème | **aucune animation** (vus des dizaines de fois par jour) | | |

---

## 10. Revue du design existant (priorisée)

**Bloquant**
1. **Contraste du texte atténué** : `#6b7683` (81 usages) donne 4,20 sur le fond et 3,81 sur les pistes ; `#8a939e` donne 3,11 en texte. Correction : `ink-3` / `ink-4`, voir § 2.2. Impact : la méta et les aides deviennent lisibles en plein jour.
2. **Progression inaccessible sur mobile**. Correction : le menu du § 5.

**Important**
3. **Liste du jour sous la ligne de flottaison sur mobile** : on y trouve d'abord la carte programme, 2 statistiques, puis « Minimum à lire par jour », et la première action n'arrive qu'après environ 700 px. Correction : remonter « Programme du jour » juste sous la carte de progression, puis mettre les statistiques et déplacer « Minimum à lire » (D5).
4. **Rouge pour le niveau Ancien** : il se lit comme une alerte et entre en collision avec le retard et l'erreur (D4).
5. **`LateBadge` identique à « Intermédiaire »** (§ 7).
6. **Formulaire de navigation du Coran trop dense** : 2 `select`, un champ, OK, puis une 2ᵉ rangée stylet et zoom, avec des contrôles de 36 à 40 px. Correction : D6, une ligne « Sourate, juz, page » plus « Aa ».
7. **Zones tactiles sous 44 px** : boutons zoom `w-9 h-9`, `select` et champ `h-10`, « Cacher les versets » `py-1.5`. Correction : `min-h-11`.
8. **Textes de 10 et 11 px** (10 occurrences, surtout dans `progression`) : 12 px minimum, axes de graphique compris.
9. **`themeColor` `#161412`** ne correspond ni au thème clair ni au sombre (§ 2.1).

**Secondaire**
10. **Émojis 🎉 dans les messages** (5) : remplacer par une icône `Check` en `brand-ink` dans le message vide (« Tout est révisé »), pour un rendu identique sur tous les appareils.
11. **Libellé « Profil »** dans la barre, qui ouvre « Paramètres » : un même lieu porte deux noms (réglé par D1).
12. **`PageTitle` desktop « Mon programme de révision » contre mobile « Aujourd'hui »** : une même page porte deux titres. Garder « Aujourd'hui » partout et passer le reste en sous-titre.
13. **Chiffres** : appliquer `font-variant-numeric: tabular-nums` aux compteurs (x / y, pages) pour éviter qu'ils sautent pendant la mise à jour.
14. **118 `style={}`** : la plupart portent des couleurs. Ils disparaissent avec la migration du § 3.

---

## 11. Arbitrages écartés

| Recommandation | Source | Écartée par |
|---|---|---|
| Photos, entrée animée du héros, effets, contrôle de site vitrine | design-taste-frontend | Charte et nature de l'écran : écran d'application en mode Operate, pas un site vitrine. Seule l'exigence « un seul système, rien de générique » est retenue. |
| Icônes Phosphor par défaut | ui-ux-pro-max | Charte du projet : lucide-react uniquement (CLAUDE.md). |
| Palette proposée par catégorie de produit | ui-ux-pro-max | Charte : vert, or et papier conservés ; la skill sert au contrôle des contrastes. |
| Barre du bas translucide (`backdrop-filter`) | apple-design | Règle maison « pas de bruit décoratif » ; lisibilité et coût sur les mobiles modestes. Barre opaque conservée. |
| Ressort de tiroir avec rebond (amortissement 0,8) | apple-design | Arbitrage maison : on prend la durée la plus courte et l'effet le plus discret (courbe sans rebond, 260 ms). |
| Retour aimanté du bouton stylet vers un bord, avec projection de l'élan | apple-design | Comportement libre déjà implémenté et plus sobre ; pas de changement sans besoin constaté. |
| Inter signalé comme police trop courante | impeccable (détecteur) | Charte : Inter est la police en place. |
| Violet exclu des couleurs | design-taste-frontend | Encre violette existante, choisie par l'utilisateur ; ce n'est pas une couleur de décor. |

---

## 12. Frictions et points ouverts (non résolus)

- **Un seul programme de lecture à la fois ?** La maquette le suppose. À confirmer (question métier).
- **Lecture en avance** : réduit-elle les parts suivantes (fin fixe, hypothèse retenue) ou avance-t-elle la fin ? À confirmer.
- **Compter une page « lue »** : uniquement par « Page lue, suivante » dans `/coran` (hypothèse). Tourner les pages ne compte pas.
- **Répartition des retards** : « sur les jours les plus légers » suppose que `simulate` sait choisir ces jours. La règle exacte revient au développement ; la feuille d'aperçu doit montrer le résultat réel.
- **Hors connexion** : la police d'une page jamais ouverte vient du réseau (`verses.quran.foundation`). L'état « Page N indisponible hors connexion · Réessayer » est maquetté, mais la mise en cache réelle des polices n'est pas couverte ici.
- **Raccourci « Lecture du jour » sur l'accueil** : il ferait passer la lecture du jour à 1 appui. Il n'est pas maquetté, faute de demande.

---

## 13. Passation (ghost-lead-dev-architect)

| Fichier | Travail |
|---|---|
| `app/globals.css` | Variables `--qt-*` en canaux RGB, `:root` et `.dark` (§ 2.2) ; `color-scheme` ; nettoyage des anciens tokens. |
| `tailwind.config.ts` | Couleurs sémantiques (§ 2.1). |
| `app/layout.tsx` | Script inline anti-flash, `themeColor` clair / sombre. |
| `src/store/useSettingsStore` ou nouveau `useThemeStore` | `theme: 'light' \| 'dark' \| 'system'` dans `qt:theme`. |
| `app/parametres/page.tsx` | Carte « Affichage » en tête : segment Clair / Sombre / Système et texte d'aide. |
| `src/components/AppShell.tsx` | Bouton menu, tiroir (`MobileMenu`), `NAV` avec `mobile`, 4 onglets, tokens à la place de `GREEN` / `GOLD`. |
| `src/lib/revision/schedule.ts` | `LEVEL_STYLE` en variables et couleur Ancien (D4). |
| `src/components/LateBadge.tsx` | Tokens `late` et `danger` (§ 7). |
| `app/page.tsx` | Ordre des blocs (§ 10.3), groupes En retard / Aujourd'hui, bouton et feuille « Répartir », toast d'annulation. |
| `app/programme/page.tsx` + nouveaux `ReadingPlanCard`, `ReadingPlanSheet` | Segment, onglet Lecture et ses états, création, modification, suppression (`ConfirmModal`, `NumberField`). |
| `app/coran/page.tsx` | Bouton « Sourate, juz, page » et feuille, panneau « Aa » (taille, Nuit / Papier, programme de lecture), barre « Page lue, suivante », marge de 72 px en bas. |
| `src/lib/quran/qpc.ts`, `src/components/QuranPage.tsx` | Règles `@font-palette-values` par page, `fontPalette`, tokens `page`. |
| `src/components/InkLayer.tsx`, `src/store/useMarksStore.ts` | Couleur par `var(--qt-mk-<clé>)`, libellé « Encre » pour la clé `noir`. |
| `src/components/InkFab.tsx` | Limite haute hors en-tête, zone de sécurité, `aria-label` avec compteur, tokens (§ 8). |
| Tous les fichiers listés au § 3 | Migration mécanique des couleurs, puis le grep de contrôle. |
