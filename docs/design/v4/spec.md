# Quran Tracker V4 : spec

Date : 31 déc. 2026 · Statut : **brouillon à valider** (aucun code écrit) · Maquettes : artefact « Quran Tracker V4 – Maquettes mobile et web ».
Intention : passer d'un carnet de **traits dessinés à l'écran** à un carnet de **mots annotés**, avec un sens (les couleurs), un calcul (le taux de fautes), une personne en face (le prof) et une deuxième lecture (Warch).

---

## 0. Décisions prises et hypothèses

### 0.1 Décisions de l'utilisateur (questions du 31 déc.)

| # | Décision |
|---|---|
| R1 | **Granularité = le mot.** L'appui long sélectionne un mot ; « harakat » est une **couleur** (jaune) posée sur le mot, pas un élément séparé (la police QPC v4 dessine un mot en un seul glyphe). Pas de loupe lettre par lettre. |
| R2 | **Warch dès la V4**, mais derrière un **portail de validation** (§ 9.1) : si la source ou la licence n'est pas validée, le module Warch reste non fusionné et le reste de la V4 sort sans lui. |
| R3 | **Supabase avec rôle par relation** : un même compte peut être prof de A et élève de B. |
| R4 | « Enregistrer sa page » = **marque-pages nommés** (en plus des favoris). Pas de suivi par page, pas de bouton « Reprendre » nouveau. |

### 0.2 Hypothèses retenues faute de réponse (à corriger si faux)

| # | Hypothèse | Pourquoi |
|---|---|---|
| H1 | Le **violet** est confirmé, nommé **« Tajwid »**. Les remarques passent par la **note sur un mot** (§ 3.6), pas par une couleur. | Une couleur ne peut pas porter deux sens (tajwid et remarque) sans brouiller le calcul. |
| H2 | **Faute** = oublié, prononciation, harakat. Le **violet ne compte pas** par défaut ; le réglage « Compter le tajwid comme faute » se trouve dans la ligne Tajwid du mode « D’usage » (Profil, Annotations, Couleurs) et l’inverse. Les notes ne comptent jamais. | Répond à « les remarques comptent-elles ? » : non. |
| H3 | **Mode actuel** (couleurs libres) : toute annotation compte, toutes couleurs ; taux = **mots distincts touchés ÷ mots de la page**. | Deux traits sur le même mot ne doublent pas le taux. |
| H4 | « Un cran de zoom en plus adapté à l'écran » = un cran **« Ajusté »** qui prend la plus grande largeur dont la page **tient en hauteur** dans la fenêtre (§ 4.3). | Sur PC, la page à 800 px ne remplit ni la largeur ni la hauteur d'un grand écran. |
| H5 | Le **planning de révision reste Hafs seulement** en V4 (juz, hizb, rub, pages de `quran-structure.ts`). Warch donne lecture, annotations, favoris, difficulté. | Le découpage de révision repose sur des tables Hafs ; une pagination Warch ne s'y mappe pas. |
| H6 | L'**audio** dure **1 min (60 s) au plus**, 1 Mo au plus, conservé 180 jours, supprimable par son auteur et son destinataire. | Limite la charge de stockage et l'exposition de données vocales. |
| H7 | Notifications : **pastille dans l'application** seulement. Pas de push ni d'e-mail en V4. | Le site est un export statique sans serveur propre. |

---

## 1. État des lieux (lu dans le code)

| Constat | Où | Conséquence |
|---|---|---|
| **Zoom mobile nul.** `WIDTHS = [460, 560, 680, 800]` sert de `maxWidth` ; un téléphone fait 360–430 px, donc les 4 crans donnent le même rendu. | `app/coran/page.tsx:43,290` | Cause racine du bug. Il faut un zoom **relatif à l'écran**. |
| **Aucun geste.** Ni balayage de page, ni pincement, ni `touch-action` sur le conteneur. | `app/coran/page.tsx` | À créer ; l'`InkLayer` pose déjà `touch-action: none` en mode stylet, il faut les faire cohabiter. |
| **Traits ancrés à l'écran** (‰ de la largeur). Seule la sourate est déduite (`surahAt`). | `InkLayer.tsx`, `useMarksStore.ts` | Impossible de compter des mots, de partager, de survivre à Warch sans ancrage. |
| **`QpcWord` n'a pas de position** (`glyph`, `verseKey`, `isEnd`). L'API renvoie `position`. | `qpc.ts:9,66` | Ajouter `position` ; invalider le cache `qt:qpc-v4:N`. |
| **Hafs écrit en dur** dans l'URL des polices. | `qpc.ts:6` | Paramétrer par riwaya. |
| **Lignes toutes justifiées** (`space-between`), sauf pages 1–2 centrées. | `QuranPage.tsx:8,42` | Dans le mushaf imprimé, certaines lignes (fin de sourate) ne sont pas étirées. Piste n° 1 du bug d'« alignement » ; **à confirmer avec une capture** (§ 10, Q3). |
| **6 encres sans sens**, pas de jaune. | `useMarksStore.ts:8` | Ajouter `jaune`, un champ `usage`. |
| **Cloud = un JSON par utilisateur** (`user_state`). | `sync.ts`, migrations | Le partage exige de nouvelles tables, des politiques RLS, un bucket audio. |
| **Difficulté de page = nombre de traits** (1 → surveiller, 3 → difficile). | `stats.ts:7-16` | Passer à un taux ; garder le calcul actuel pour les traits sans mot. |

**À vérifier avant de promettre « mushaf de Médine 1405 H »** : quelle édition la police QPC v4 reproduit-elle exactement ? Je n'ai pas pu l'établir ici. À confirmer auprès de la source (King Fahd Complex, Quranic Universal Library). Si l'écart de coupure de lignes existe, il se règle par la source de police, pas par le CSS.

---

## 2. Parcours

| Parcours | Avant | Après (V4) |
|---|---|---|
| Marquer un mot oublié | Choisir une couleur, tracer à main levée | **Appui long sur le mot** → « Oublié » : 1 geste |
| Marquer plusieurs mots | Tracer un trait qui déborde | Tracer **un trait**, il se redresse et se **résout en mots** |
| Changer de page | Boutons ‹ › | **Balayer** (ou boutons) |
| Agrandir | Zoom sans effet sur mobile | **Pincer**, ou crans relatifs à l'écran |
| Savoir si une page est difficile | Compter les traits | **Maîtrise en %** affichée sur la page |
| Retrouver une page | Retaper le numéro | **Favoris** et **marque-pages nommés** |
| Être corrigé | Hors application | Le prof **annote** et **envoie un audio** sur la page |

---

## 2 bis. Carte de navigation : écrans et boutons manquants (module M16)

Les modules M1 à M15 ajoutent des fonctions, mais plusieurs n'ont **aucun point d'entrée** ou **aucun retour**. Inventaire (planche 6 des maquettes) :

| Fonction | Problème | Ajout |
|---|---|---|
| Relation prof/élève (§ 7) | Aucun écran ne permet à l'élève de **saisir un code**, de **consentir**, d'activer « Partager mes tracés » ni de **révoquer** | Écran **Profil › Mes profs** (élève) |
| Rôle prof | La navigation ne distingue pas le prof | Entrée **Profil › Mes élèves** visible seulement si ≥ 1 relation côté prof ; sinon bouton « Devenir prof (créer un code) » |
| Contact (§ 6) | Page prévue, aucun lien | **Profil › Nous écrire** (objet : question, bogue, suggestion, Warch ; version et riwaya jointes) |
| Mes pages (§ 5) | Pas d'onglet dans la barre du bas (4 onglets pleins) | Accès par le **bouton ruban** de l'en-tête du Coran et par **Profil › Mes pages** ; la barre du bas ne change pas |
| Annotations | Réglages de couleurs (§ 3.1) sans accès | **Profil › Annotations** (couleurs libres / d'usage, trait fin auto) |
| Riwaya, thème de page, légende | Réglages dispersés | **Profil › Affichage du Coran** : Hafs / Warch (si validé), Nuit / Papier, légende du tajwid |
| Note sur un mot | Le bouton « Note » de la bulle ouvre quoi ? | Ouvre la **feuille de note** (audio ≤ 1 min + transcription), et **revient à la page** à la fermeture |
| Audio reçu (élève) | Aucune alerte | Pastille sur l'onglet Coran, ligne « Message du prof » dans Mes profs, **ouvrir** = page concernée avec le lecteur déjà ouvert |
| Page difficile (§ 3.8) | Maîtrise visible mais sans lien | Chaque ligne de **Progression › Pages à revoir** ouvre la page |
| Retour | Aucun fil d'Ariane | Toute feuille ouverte depuis le Coran **rend à la même page, au même zoom** |

**Profil** (hamburger du mobile, bas de la barre latérale du web) regroupe : Mon compte · Mes pages · Mes profs · Mes élèves (prof) · Annotations · Affichage du Coran · Nous écrire · À propos (attributions § 9.2). Les entrées existantes (Paramètres des cycles, thème, compte) restent où elles sont : Profil est un **sommaire**, pas une nouvelle copie.

**Critères** : (1) depuis l'accueil, chaque fonction V4 est atteignable en ≤ 2 appuis ; (2) un élève sans compte voit « Mes profs » avec l'invitation à créer un compte (le partage exige Supabase) ; (3) aucune feuille ne perd la position de lecture.

---

## 3. Règles : Coran et annotations

### 3.1 Couleurs d'usage (module M4)

| Clé | Usage (mode « usage ») | Encre page claire | Encre Nuit | Compte comme faute (H2) |
|---|---|---|---|---|
| `rouge` | **Mot oublié** | `#d42020` | `#ff7a70` | oui |
| `orange` | **Prononciation** | `#c26a00` | `#ffb347` | oui |
| `jaune` (nouvelle) | **Harakat** | `#b58100` | `#ffd54a` | oui |
| `violet` | **Tajwid** (H1) | `#7c3aed` | `#b79bff` | non (réglable) |
| `vert`, `bleu`, `noir` | sans usage | inchangé | inchangé | « sans catégorie » : ne compte pas |

- Le jaune clair `#b58100` est choisi pour tenir **3:1 sur la page blanche** (3,44 calculé, **à re-mesurer** à l'implémentation) : un jaune vif ferait 1,8 et le trait disparaîtrait. Même règle que V3 § 4.2.
- **Réglage (Profil › Annotations)** : segment **« Couleurs libres »** / **« Couleurs d'usage »**. **Libres** : l'utilisateur choisit lui-même **5 couleurs** dans une **table de 32 couleurs** (8 teintes × vif/foncé/clair, plus 8 neutres et terreux), sans sens imposé. **D'usage** : il choisit **la couleur associée à chaque fonction** (O, P, H, T) ; un avertissement s'affiche si deux fonctions ont la même couleur. Stocké dans `qt:ink-mode` (`libre` | `usage`), synchronisé.
- **Changer de mode ne détruit rien.** Un trait garde sa clé de couleur. En mode usage, `vert`, `bleu`, `noir` s'affichent normalement mais en « sans catégorie ». En mode libre, le jaune apparaît comme 7ᵉ encre.
#### 3.1 bis Couleurs du mushaf, relevées sur les pages de référence (pages 1 et 2, édition de Médine)

La légende imprimée en bas de page donne **8 couleurs de tajwid**, déjà portées par les lettres :

| Règle (légende) | Teinte relevée sur l'image |
|---|---|
| تفخيم (tafkhim) | bleu foncé |
| قلقلة (qalqala) | bleu clair |
| إخفاء ومواقع الغنة (ikhfa, ghunna) | vert |
| إدغام وما لا يلفظ (idgham, lettre muette) | gris |
| مد 6 حركات لزوماً (madd lazim) | pourpre |
| مد 2 أو 4 أو 6 جوازاً (madd jaiz) | rouge-orangé |
| مد واجب 4 ou 5 حركات (madd wajib) | rose vif |
| مد حركتان (madd de 2) | orange |

**Conséquence : les 4 encres d'usage se confondent avec le texte.** Le rouge ressemble au madd jaiz, l'orange et le jaune au madd de 2, le violet au madd lazim. Décisions :

1. **Une annotation ne recolore jamais une lettre.** Elle est dessinée **sous** le texte (bande ou soulignement), comme le surligneur V3.1 : les couleurs du tajwid restent lisibles par-dessus.
2. **L'usage ne repose pas sur la couleur seule** : chaque couleur est toujours accompagnée de son **libellé écrit** (Oublié, Prononc., Harakat, Tajwid) dans le menu, la légende et la liste, **sans lettre dans la pastille** (décision utilisateur), et chaque usage a son style de trait (§ 3.5).
3. **Réglage « Couleurs du tajwid sur la page »** (Aa) : **oui** (palette 0) / **non** (palettes 3 à 5 de la police, sans tajwid, vérifiées en V3 § 4.1). En révision, « non » supprime la confusion.
4. **Règles de tajwid : sur la page du Coran, pas dans les réglages.** Plus de choix de règle dans Profil › Annotations ni de `tajwidRule` sur l'annotation : la légende des 8 règles s'affiche sur la page (point 5).
5. Une **légende** reprend ces 8 règles, comme sur la page imprimée : bouton « ? » dans Aa sur mobile ; sur le web, **bandeau permanent sous la page** (planche web 1), masqué quand « Couleurs du tajwid » est sur non.
6. **Web (planche 4)** : mêmes outils que le mobile.
   - **Riwaya** : un vrai **select Hafs / Warch** dans l'en-tête (Warch affiche l'avertissement de la porte de validation, § 9.1).
   - **Favori** : icône ruban (turban), pas d'étoile ; pleine quand la sourate est favorite.
   - **Micro** : bouton **flottant et déplaçable**, mêmes propriétés que le bouton Style (position mémorisée, pastille = audios non écoutés) ; un clic ouvre la **barre d'outils « Audio de la page »** (même principe que la barre du stylet, sans popup) : puces Lecture / Correctif global, bouton d'enregistrement (1 min max), « Envoyer », ✕. Ouvrir l'une ferme l'autre.
   - **Bouton « Style »** flottant (comme le `InkFab` V3 : rond 56 px, **déplaçable**, position mémorisée, pastille = nombre de traits de la page) : **activé**, il ouvre la barre du stylet de la planche 1 B (tracé reconnu, encre en 2 étapes, Souligné/Surligné, « Effacer » à une annotation ou toute la page, ✕). **Désactivé**, on annote **par clic ou appui long** sur un mot, avec sélection multi-mots par glissé et le menu « Annoter » de la planche 1 A.
   - **« Aa »** : ouvre en popup le panneau du mobile, **sans** la récitation (déjà dans le select de l'en-tête) ni la légende (déjà en bandeau sous la page) : taille du texte, couleurs du tajwid oui/non, tracés affichés Les miens/Prof/Tout.
   - **Panneau de droite dépliant** : tout le panneau se replie en bandeau étroit (« Déplier »), et chaque section (Cette page, Annotations, Audios) s'ouvre ou se ferme.
   - Légende du tajwid permanente sous la page.

- Légende toujours visible dans la barre du stylet en mode usage : pastille + libellé court (« Oublié », « Prononc. », « Harakat », « Tajwid »).

### 3.2 Ancrage aux mots (module M3)

- Identifiant de mot : `"<sourate>:<verset>:<position>"` (ex. `2:255:7`), **propre à chaque riwaya**.
- `QpcWord` gagne `position: number`. `QuranPage` pose `data-w="2:255:7"` sur chaque `<span>`. Le cache de page passe en `qt:qpc-v4:<riwaya>:<N>` avec un numéro de version, ce qui invalide les anciennes entrées.
- La géométrie d'une annotation est **calculée à l'affichage** à partir des rectangles des mots (soulignement sous le mot, surlignage derrière, cercle autour). Elle suit donc le zoom, la taille de police et le recalage des lignes sans calcul d'échelle.
- **Migration des anciens traits** (`points`, sans mot) : à la première ouverture d'une page, chaque trait est testé contre les mots (distance du tracé aux rectangles, seuil 40 % de la hauteur de ligne). Résultat stocké dans `words`. Un trait qui ne touche aucun mot reste un **trait libre** (`points` conservés), compté dans l'ancien calcul. Migration idempotente et réversible (les `points` ne sont jamais supprimés).

### 3.3 Sélection par appui long, une ou plusieurs unités (module M5)

- **Toucher** un mot : sélection d'un mot, le menu s'ouvre.
- **Appui long** (450 ms, tolérance de mouvement 8 px) puis **glisser** : la sélection s'étend, dans l'ordre de lecture, du mot touché au mot sous le doigt (plusieurs mots, plusieurs lignes, plusieurs versets). La sélection est surlignée en bleu pendant le geste. À la levée du doigt, le menu s'ouvre ; retour haptique `navigator.vibrate(10)` à l'appui long.
- **Le menu est une feuille ancrée en bas** (au-dessus de la barre de navigation). Il se ferme par **un appui hors du menu** (la page ne reçoit pas cet appui), par la croix ou par Échap. Il ne laisse aucune sélection derrière lui.
- **Portée détectée, sans affichage** : l'utilisateur sait ce qu'il a choisi, l'interface n'affiche ni « mot », ni « verset », ni « lettre » dans le menu. La portée sert au calcul (§ 3.8) et à la géométrie. 1 mot → *mot* ; une sélection qui commence au premier mot d'un verset et finit au dernier mot d'un verset (le même ou un autre) → *verset(s)* ; sinon → *N mots*. La **lettre** n'est pas proposée dans ce menu : elle se fait par le repère (§ 3.3 bis) ou par un trait sous une partie de mot (§ 3.4).
- **La forme s'applique directement au style de la page** : rond, carré, souligné ou surligné sont dessinés sur les mots eux-mêmes. Seule la **géométrie s'ajuste** à la portée :
  - *lettre* : petit soulignement à la position touchée ;
  - *mot* : la forme épouse le mot ;
  - *plusieurs mots ou verset* : **une seule forme continue par ligne** (un rond ou un carré qui englobe les mots voisins, un seul soulignement, une seule bande), et non une forme par mot. Un verset sur plusieurs lignes donne une forme par ligne.
- « Retirer » supprime toute annotation recouvrant la sélection.
- Hors mode stylet comme en mode stylet. Sur un mot caché (« Masquer les versets »), l'appui long révèle le verset au lieu d'annoter.
- Les annotations d'une sélection comptent **chaque mot distinct** dans le taux de fautes (§ 3.8) : un verset de 12 mots marqués = 12 fautes. **Q14** : un verset entier doit-il compter comme 12 fautes, ou comme 1 ? Hypothèse : 12 mots, mais l'usage « Tajwid » (qui ne compte pas) convient mieux aux marques de verset.

#### 3.3 ter Bulle « Annoter » (refonte, décision utilisateur)
La **sélection reste visible** : après l'appui long, on voit le mot, les mots (glissé) ou le verset surlignés, et la bulle **ne les recouvre jamais**. Elle se place **au-dessus de la sélection entière** (boîte englobante), sinon **en dessous**, sinon collée en bas au-dessus de la navigation ; une **flèche** pointe vers le centre de la sélection. Aucun affichage de la portée (mot / mots / verset) dans la bulle (§ 3.3). Elle ne noircit pas la page ; un toucher à l'extérieur la ferme, sans titre ni croix. 366 px de large sur mobile (400 px sur le web), **deux rangées** (≈ 175 px de haut), pastilles de 36 px et boutons de 42 à 46 px :
1. **Usage** : 4 pastilles de couleur **sans lettre**, chacune avec son libellé dessous (Oublié, Prononc., Harakat, Tajwid). Toucher une pastille **annote tout de suite** avec la forme choisie et ferme la bulle.
2. **Outils** : un **sélecteur de forme** segmenté (rond, carré, souligné, surligné ; **souligné par défaut**), un séparateur, puis trois boutons-icônes : **Note** (ouvre l'écran de note, planche 1 C), **Gomme**, **Corbeille**. Libellés accessibles par `aria-label` et infobulle.

### 3.3 bis Repère de lettre dans un mot (module M5)

Complète R1 sans loupe de texte : le mot reste l'unité d'annotation et de comptage ; on y ajoute un **repère de position**.
- Pendant l'appui long, une **loupe** agrandit le mot sous le doigt ; en glissant, le repère se déplace dans le mot.
- Valeur stockée : `at` ∈ [0, 1], **mesurée depuis la droite du rectangle du mot** (sens de lecture), et `span` (largeur en em, défaut 0,5).
- Rendu : **soulignement épais** d'environ une lettre sous la position, pour toutes les couleurs, y compris **Harakat** (décision : pas de bande verticale).
- Précision annoncée : **à peu près la lettre**, pas le signe. Le repère est relatif au mot, donc stable au zoom et au changement de ligne.
- Sans `at`, l'annotation couvre tout le mot. Le taux de fautes (§ 3.8) compte toujours des **mots**.
- À vérifier à l'implémentation : si le glyphe d'un mot est formé de plusieurs caractères dans la police, un repérage par caractère devient possible ; sinon on reste sur la position proportionnelle.

### 3.4 Tracé à main levée reconnu (module M5)

En mode stylet (doigt ou stylet), l'utilisateur **dessine sur la page** ; à la levée, le tracé est **reconnu puis remplacé** par une annotation de la forme voulue, dessinée avec le style de la page (§ 3.5). Le tracé brut n'est jamais conservé, sauf s'il n'est pas reconnu (reste un trait libre).

| Tracé | Reconnaissance (valeurs à calibrer) | Annotation produite |
|---|---|---|
| **Boucle fermée** (cercle, ovale, rectangle) | extrémités à moins de 30 % de la diagonale ; largeur > 30 px, hauteur > 20 px | **rond** ou **carré** sur les **lettres dont le centre est dans la boucle** (un mot dont toutes les lettres sont dedans est marqué en entier) : **carré** si le tracé rééchantillonné (72 points) passe dans les coins du rectangle englobant (≥ 28 % des points dans les 4 coins de 22 %) ou reste à moins de 3 % de la taille du bord ; sinon **rond**. Un carré aux coins arrondis est accepté |
| **Trait droit** sous le texte (forme = bouton **Souligné / Surligné**) | écart max à la corde < 15 % de la longueur, pente < 0,35 ; ligne la plus proche du trait (≤ 40 px sous sa base) | annotation **précise à la lettre** (voir « Précision à la lettre » ci-dessous) |
| **Gribouillis** sur le texte | tracé ouvert, longueur > 2 × la corde | annotation **précise à la lettre**, par ligne traversée |
| **Appui bref** | tracé de moins de 8 px | **rond** sur le mot touché (re-toucher retire) |
| Autre | aucun des cas | « Tracé non reconnu », rien n'est ajouté |

- **Précision à la lettre (décision utilisateur).** Le tracé s'applique à des **lettres**, pas seulement à des mots : une ou deux lettres d'un mot, **deux lettres d'un mot et une lettre du suivant**, etc. Règle : l'étendue horizontale du tracé (par ligne) est comparée aux **groupes lettre + signes** du mot (une lettre avec ses harakat) ; un groupe est touché s'il est recouvert d'au moins la moitié de sa largeur (ou 6 px). Un mot dont **tous** les groupes sont touchés devient un marquage de mot entier (les mots entiers consécutifs sont fusionnés) ; sinon on enregistre l'intervalle de lettres `lt: [i1, i2]` sur ce mot. Un même tracé peut donc produire plusieurs marquages (fin d'un mot, début du suivant). S'applique au souligné, au surligné, au rond et au carré. Le toast dit « Souligné · 3 lettres » ou « Surligné · 2 lettres + 1 mot ». **Limite connue** : avec les polices QPC v4 (un glyphe par mot) les lettres ne sont pas mesurables dans le DOM ; en implémentation il faut une table lettre → position par mot (à générer avec la police) ou un repli proportionnel.
- **Aperçu en direct** : pendant qu'on trace un trait quasi droit, les lettres qui seront marquées s'affichent déjà sous le doigt, pour ajuster avant de lever. La règle de sélection est celle du **centre de la lettre** : une lettre est marquée si son centre est entre les deux extrémités du trait (à ±1 px).
- **Bouton Souligné / Surligné** dans la carte du stylet : il fixe la forme des traits droits, gribouillis et appuis brefs. Les boucles fermées donnent toujours un rond ou un carré (détecté). Un trait sur une partie de mot (lettre) reste un soulignement.
- **Portée détectée** comme en § 3.3 : mot, N mots, ou **verset(s)** si la sélection commence et finit sur des limites de verset. Un cercle autour de plusieurs lignes donne **une forme continue par ligne**.
- Un toast « Rond · versets 1 à 3 · **Annuler** » confirme ce qui a été compris et permet de revenir en arrière.
- Réglage « Redresser mes tracés » (Profil) : désactivé, le tracé brut est conservé comme trait libre.
- **Hypothèse à tester sur appareil réel** : seuils de reconnaissance, confusion cercle/rectangle, tracé du doigt sur texte serré.

### 3.5 Forme et trait (module M5)

| Propriété | Valeurs | Défaut |
|---|---|---|
| **Forme** `shape` | `rond` · `carre` · `souligne` · `surligne` · `trait` (libre) | **rond** |
| Épaisseur | **fine, automatique** : plus de choix `fin`/`gras` (décision) | fine |

- **Rond** et **carré** entourent le mot (rond = ovale, carré = angles légèrement arrondis) ; **souligne** trace sous la ligne de base, sur toute la largeur du mot ; **surligne** conserve le surligneur V3.1 (opacité 0,30, **sous le texte**, `isolate`).
- **Une annotation ne modifie jamais la mise en page** : les mots gardent leur position et leur espacement (lignes justifiées comme dans le mushaf). Les formes sont dessinées dans une **couche superposée** calculée à partir des rectangles des mots (une forme continue par ligne), recalculée au chargement des polices, au zoom et au changement de page. Pas d'enveloppe autour des mots, qui décalerait la ligne.
- L'épaisseur est une constante (≈ 3 px à 390 px, proportionnelle à la largeur de page). Le champ `weight` est supprimé du modèle.
- Le tracé redressé (§ 3.4) produit un `rond` (cercle) ou un `carre` (rectangle) quand il entoure des mots, un `souligne` pour un trait droit.

### 3.6 Note sur un mot : audio puis transcription (module M6)

- Une note est attachée à **un mot**. Elle comprend, **de haut en bas** : un **audio** (enregistrer, écouter) puis sa **transcription vocale** (texte modifiable, ≤ 280 caractères).
- **Audio de note** : 60 s au plus, même format et mêmes règles de micro que § 7.5 (permission demandée au moment d'enregistrer).
- **Transcription** : générée **à l'arrêt de l'enregistrement**, toujours **modifiable** ; mention « relisez-la, elle peut contenir des erreurs ». On peut aussi écrire sans audio.
- **Transcription (Q13, décision : le modèle gratuit le plus fiable)** : **Whisper** (modèle ouvert d'OpenAI) exécuté **dans l'appareil** par la bibliothèque transformers.js (WebGPU si disponible). Gratuit, la voix **n'est envoyée à aucun tiers** (important pour les mineurs, Q8). Contreparties : premier téléchargement du modèle (≈ 80 à 250 Mo selon la taille, mis en cache), plus lent sur un vieux téléphone, arabe coranique encore imparfait (français d'abord, langue au choix dans Profil). Repli : reconnaissance du navigateur (`SpeechRecognition`, qui envoie l'audio à l'éditeur du navigateur) avec message clair. Sans transcription disponible, la note garde l'audio et un champ texte vide. **À confirmer par un essai** avant M6 (taille du modèle, vitesse, qualité).
- Un mot noté porte un **point** ; un appui ouvre la note (lecteur audio en haut, transcription en bas), « Enregistrer » et « Supprimer » (`ConfirmModal`).
- Les notes **ne comptent pas** dans le taux (H2), sont **séparées par riwaya** et par auteur (§ 7.4), **privées** par défaut (Q5).

### 3.7 Ergonomie de la barre du stylet (module M5)

Remplace V3.1 § 14.3 (le ✓ devient ✕).

- **Étape 1** : appui sur le bouton rond → la carte montre **les couleurs** (4 en mode usage, 6 + jaune en mode libre) avec leur légende.
- **Étape 2** : après le choix d'une couleur, la carte **se compacte** sur une ligne (couleur choisie · forme · annuler) et affiche une **croix ✕** à droite pour **quitter**. Réappuyer sur la pastille de couleur rouvre l'étape 1.
- La croix remplace le ✓ de V3.1 : les annotations sont enregistrées au fil de l'eau, la croix ferme seulement. `aria-label="Fermer le stylet"`, cible 44 px.
- **Effacement : comportement de la V3, sur les pages du Coran uniquement.** Deux boutons icône distincts dans la barre du stylet (44 × 44, rayon 8) :
  - **Gomme** (`Eraser`, `aria-pressed`) : outil ; touché ou glissé sur un tracé, il l'efface ; actif = fond `brand-tint`, bordure `brand`. Rappuyer la quitte.
  - **Corbeille** (`Trash2`, icône `danger`, `aria-label` « Effacer des traits », désactivée sans trait) : ouvre **un seul** `ConfirmModal` « Effacer des traits ? » / « Choisissez ce qu'il faut effacer. Cette action est définitive. » avec une action `danger` par portée : **« La page N (X traits) »** (si la page porte des traits), **« Toute la sourate … (X traits, Y pages) »**, puis **Annuler**.
  - Dans la bulle « Annoter » d'un mot, **Gomme et Corbeille sont présentes ensemble**, avec le même comportement qu'à la barre du stylet : Gomme = mode gomme (toucher une annotation l'efface, bandeau « Gomme active · Terminer ») ; Corbeille = la fenêtre « Effacer des traits ? » (page / sourate).
  - **Ailleurs** (marque-pages, favoris, note), le bouton reste le bouton texte « Effacer » (contour et texte `danger`), avec `ConfirmModal`.
- Échap ferme comme ✕. Focus rendu au bouton rond.

### 3.8 Maîtrise d'une page en pourcentage (module M7, décision Q9 du 31 déc.)

Seul le **pourcentage** compte : plus de seuil en nombre de mots, plus de plancher « fautes ≥ 2 ».

```
mots(page)    = nombre de mots de la page, hors marques de fin de verset (isEnd)
fautes(page)  = mots distincts portant ≥ 1 annotation qui compte (H2 ; toutes en mode libre, H3)
taux(page)    = fautes / mots × 100
maîtrise(page)= 100 − taux      (0 annotation = 100 %)
```

| Maîtrise | Niveau (proposition, à valider) | Couleur |
|---|---|---|
| ≥ 90 % | **très bien** | vert |
| 80 à 89 % | **bien** | vert clair |
| 70 à 79 % | **à renforcer** | orange |
| < 70 % | **difficile** | rouge |

- Une page sans aucune annotation est **non évaluée** (pas « 100 % ») tant qu'elle n'a pas été relue ; la maîtrise s'affiche dès qu'une relecture ou une annotation existe.
- Les bornes sont des **réglages en code** (une constante), à recaler après quelques semaines d'usage : l'objectif est de « descendre petit à petit » (90 % très bien, puis plus d'exigence si besoin).
- Ordre de grandeur : une page moyenne a ≈ 128 mots, donc 90 % = 13 mots marqués au plus.
- Les traits **libres** (sans mot) gardent l'ancien calcul (`WATCH_FROM_STROKES`, `HARD_FROM_STROKES`) : la fonction `pageDifficulty` reçoit `{ words, wordsOnPage, freeStrokes }`.
- Le score de priorité devient : difficile ×3 + à renforcer ×1 + retard ×2 + jamais relue ×3.
- La note « 90 % · 13 mots sur 128 » s'affiche sur la page, dans `MarkedPages` et dans Progression (le nombre de mots n'est qu'un détail, jamais un critère).
- Le nombre de mots d'une page vient des données déjà chargées (`QpcPage`) ; pour la liste de `MarkedPages` sans page ouverte, on stocke `wordCount` avec la page dans le cache.

---

## 4. Règles : zoom, gestes, alignement (module M2 et M1)

### 4.1 Cause et correction du zoom mobile
Les `WIDTHS` absolus (460 px et plus) dépassent l'écran : `maxWidth` ne grandit rien. Nouveau modèle : le **facteur de zoom** `z` (1,0 → 2,5) multiplie la **largeur de la colonne disponible**. `z = 1` = page ajustée à l'écran (comportement actuel du plus petit cran). Au-delà de 1, la page déborde et se **fait défiler à l'intérieur de son cadre** dans les deux sens.

### 4.2 Pincement sans désaligner le texte
- Pendant le geste : `transform: scale()` sur le cadre (fluide, 60 fps), **sans recalcul** du texte.
- À la levée : on **fixe** la largeur réelle (`width = base × z`), on retire le `transform`. Le texte, dimensionné en `cqw` (`5.6cqw`), se redimensionne **avec le cadre**, donc **sans dérive** ; `Line` recalcule son `scale` d'ajustement par `ResizeObserver`.
- Les annotations sont dérivées des mots (§ 3.2) : elles **restent alignées**. (Les anciens traits libres suivent déjà : ils sont en ‰ de largeur.)
- Bornes : `z` de 1,0 à 2,5, pas de saut. Double appui = bascule 1,0 ↔ 1,6. Le panneau « Aa » garde les crans (1,0 · 1,25 · 1,5 · 2,0 · 2,5) pour qui ne peut pas pincer, **avec le dessin V3** : bouton − (ZoomOut), jauge de barres (une barre par cran, remplie jusqu'au cran courant, **pourcentage écrit sous chaque barre** et valeur courante en haut à droite), bouton + (ZoomIn), cibles 44 px. **Dernier cran « Ajusté »** (la page tient à l'écran) ; sur le web : 100 · 125 · 150 · Ajusté.

### 4.3 Web : cran « Ajusté »
`WIDTHS` reste pour la colonne, mais s'ajoute un cran **« Ajusté »** = `min(largeur de la colonne, (hauteur de la fenêtre − en-tête − barre d'action) / 1,62)`. Le ratio 1,62 vient de la page (15 lignes × 1,9 em × 5,6 % de la largeur ≈ 1,6, plus la marge). Recalculé au redimensionnement. À 1440 × 900 : environ 480 px de large, la page tient sans défiler.

### 4.4 Balayage de page
- **Sens du mushaf (droite → gauche)** : balayer **vers la droite** = page **suivante** ; vers la gauche = page précédente (comme Apple Livres en arabe, comme les boutons actuels : la flèche de la page suivante est à gauche).
- Déclenché si `|dx| > 64 px`, `|dx| > 1,5 × |dy|`, vitesse > 0,3 px/ms, **et** `z = 1` (zoomé, le balayage fait défiler ; la page tourne en butée, après un second balayage).
- **Jamais en mode stylet** (le doigt dessine), ni dans les 24 px du bord (retour système).
- Retour visuel : la page suit le doigt sur 30 % de sa largeur puis glisse ; `prefers-reduced-motion` : fondu.
- Clavier PC : ← page suivante, → page précédente (cohérent avec le sens du mushaf).

### 4.4 bis Fidélité au mushaf de référence (pages 1 et 2 fournies)
Écarts relevés entre les pages de référence et l'application, **à traiter dans M1** :
- **Cartouche de sourate** : la référence affiche le **numéro d'ordre** et le **nombre de versets** de part et d'autre du nom ; l'application n'affiche que le nom.
- **Basmala** : étirée (kashida) sur la largeur de la ligne ; l'application la centre en texte simple.
- **Fin de verset** : médaillon octogonal à numéro, fond bleu clair ; à vérifier qu'il est rendu de la même façon.
- **Page 1** : dernière ligne centrée, les autres justifiées ; **page 2** : cartouche, basmala, puis 5 lignes.
- **Légende du tajwid** en pied de page : proposée en panneau (§ 3.1 bis), pas recopiée dans la page.
- Le cadre ornemental et le glossaire de bas de page sont **hors périmètre**.

### 4.5 Alignement (« look ») : *piste, à confirmer*
Aujourd'hui toutes les lignes sont étirées sur la largeur (`space-between`). Dans le mushaf imprimé, les lignes de fin de sourate et certaines lignes courtes ne le sont pas. Proposition : lire le type de ligne (centrée / justifiée) depuis les données de mise en page (le champ `line_type` des données de mise en page de la source, à vérifier) au lieu de la règle « pages 1 et 2 ». **Sans capture de l'écart observé, je ne peux pas dire si c'est la seule cause** (Q3).

### 4.6 Fidélité 1405 H : un seul moteur, les glyphes de page (module M1 bis)

**Décision (31 déc.)** : **pas de mode « texte »**. Un seul moteur : les glyphes de page QPC v4 (une police par page, un glyphe par mot). Le texte Unicode ne reproduit pas l'imprimé ; il est abandonné (et avec lui le réglage `qt:engine`, le ticket « moteur texte » et la bascule de secours).

**Ce que le code fait aujourd'hui** (`qpc.ts`, `QuranPage.tsx`) : polices v4, glyphes `code_v2` de l'API quran.com, lignes par `line_number`. Trois sources d'écart avec l'imprimé :
1. **Lignes devinées** (§ 4.6 bis) : cartouche, basmala, centrage.
2. **Signes de remplacement** : la liste de polices est `qpc-v4-pN, var(--font-amiri)`. Un glyphe absent de la police est dessiné par Amiri avec **un autre signe**, sans erreur visible. Ponctuation, marques de pause et médaillon de fin de verset sortent de la police ; aucun ne doit venir d'ailleurs.
3. **Réduction** (`scale`) d'une ligne plus large que la page : elle écrase les espaces au lieu de les répartir.
Les polices v4 suivent la réimpression 1441 H ; la 1405 H s'obtient en remplaçant les seuls signes d'arrêt et en suivant les coupes de ligne 1405 H (§ 4.7), sans modifier les polices officielles.

### 4.6 bis Quinze lignes, cartouche, basmala, ponctuation (module M1 bis)

Demande : être **le plus proche possible** de la mise en page, de l'alignement et de la ponctuation ; problèmes actuels : **pages mal affichées** et **basmala** (planche 8).

**Cause** (`QuranPage.tsx`) : la page est une boucle de 15 rangées, mais les rangées sans mot sont **devinées** (« cartouche » ou « basmala » selon la place du premier verset de la sourate suivante), la basmala est **réécrite en texte Amiri**, et le centrage est codé en dur pour les pages 1 et 2.

**Règles corrigées**
1. **15 rangées de même hauteur**, toujours. Chaque rangée a un **type** : `texte`, `cartouche`, `basmala`. Les pages 1 et 2 répartissent leurs rangées sur toute la hauteur (page 2 : cartouche, basmala, 5 lignes).
2. **Type et coupes de ligne lus dans des données, pas devinés** : la mise en page des 604 pages (types `texte`/`cartouche`/`basmala`, mots de chaque ligne, signe d'arrêt à part) est générée **une fois** dans `src/data/quran/layout.ts` à partir du jeu de données de l'artefact de référence « Mushaf Madina Tajwid V4 1405H » (§ 4.7), comme `rub-starts.ts` : `[page][rangée]`. Un script de génération et un test de cohérence (15 rangées, un cartouche par début de sourate, exceptions sourate 1 sans basmala séparée et sourate 9 sans basmala) l'accompagnent.
3. **Alignement** : une ligne est justifiée, sauf si elle est marquée centrée (dernière ligne d'une sourate, lignes courtes). Au lieu de réduire (`scale`) une ligne trop large, on réduit la taille de police de **cette seule rangée**.
4. **Cartouche et basmala en glyphes, plus d'images** : voir § 4.7.
5. **Ponctuation** : aucun signe écrit par l'application. Retirer `var(--font-amiri)` des lignes de texte ; un glyphe manquant (`document.fonts.check`) déclenche « Page à recharger » + Réessayer, jamais un signe de remplacement.
6. **Test** : grille de contrôle des 604 pages (15 rangées, types attendus, une sourate = un cartouche) ; comparaison visuelle des pages 1, 2, 187, 604 et de chaque début de sourate à cheval sur deux pages.

**Ticket** : QT4-01 devient « mise en page 15 rangées » et passe en premier.

### 4.7 Édition 1405 H avec tajwid, cartouches, basmala, signes d'arrêt (module M1 bis ; décisions du 31 déc., vérifiées dans la planche 8)

**Édition par défaut : 1405 H avec les couleurs du tajwid.** Les polices de page v4 (1441 H) donnent les couleurs ; seuls les **signes d'arrêt** (pause obligatoire, interdite, etc.) diffèrent. Dans ces polices le signe est un **glyphe séparé**, placé après le glyphe du mot dans la même chaîne (ex. `fc6d` mot + `fc6e` signe, page 30). Méthode de l'artefact de référence :
- Données (`layout.ts`) : chaque ligne = liste de `[police de page, glyphes du mot, signe 1405 H éventuel]`, avec les **coupes de ligne de la 1405 H** (la page 30 diffère de l'API quran.com aux lignes 13 et 14).
- Le mot est écrit dans la police de page v4 ; le signe d'arrêt des endroits qui diffèrent est écrit à part avec une police dédiée `waqf.ttf` (85 Ko, 308 glyphes, codes `fc41` à `fd73`), les autres signes restent ceux de la police.
- **Réglage « Aa » › Signes d'arrêt : 1405 H (défaut) / 1441 H** (1441 H = chaîne brute de l'API, sans `waqf.ttf`). Clé locale `qt:waqf-edition`, ajoutée à la sauvegarde cloud. Mêmes réglages dans Profil › Affichage du Coran. Masqué en Warch.
- **Tajwid** : palette de la page de référence (palette 0 de la police) ; redéfinissable par `@font-palette-values … override-colors` (table de 14 couleurs). **Nuit** : comme en V3, palette sombre de la police (ou Papier) ; aucun filtre d'inversion.
- Hors tajwid : les polices « v1 » du CDN (`hafs/v1`, vraie 1405 H) n'ont **aucune couleur** ; elles ne sont pas utilisées.

**Cartouche de sourate** : police KFGQPC « Surah Header » (`surah-header.ttf`, 1,8 Mo, 114 glyphes monochromes, un par sourate). Correspondance vérifiée : sourate s ≥ 22 → code numéro (s − 22) de la liste triée des 114 codes (formes de présentation arabes U+FB51…FC64) ; s ≤ 21 → numéro (s + 92). Tableau de 114 codes dans `layout.ts`. Couleur chaude du style (ambre `#a8681f` en Papier, `#e2b878` en Nuit), à définir comme jeton `--qt-*`. Le glyphe ne peut pas avoir deux tons comme l'image de référence.

**Basmala** : plus d'image. Hafs : glyphes de la ligne 2 de la page 1 (verset 1:1, 4 mots), **sans le médaillon de fin de verset**, police de la page 1, palette Nuit/Papier ; la basmala d'Al-Fatiha est le verset 1 et reste dans le texte. Warch : glyphes réels du verset 1:1 de la police Warch (orthographe Warch).

**Taille et alignement** : police dimensionnée pour que la ligne la plus large remplisse la page (pages 1 et 2 : 7,35 % de la largeur ; pages courantes : 6,05 %) ; une ligne dont la largeur naturelle est inférieure à 70 % de la page est centrée au lieu d'être étirée. Limite : sur l'imprimé, la ligne de basmala de la page 1 est étirée par des tatwîl, impossible avec un glyphe par mot ; elle reste centrée.

**Warch** (§ 9) : polices Warsh de fonts.quran.ws, glyphes par verset, **sans couleur de tajwid** (aucune table COLR/CPAL) et sans signes d'arrêt à choisir : légende, interrupteur du tajwid, réglage des signes d'arrêt et couleurs du tajwid sont masqués. Mise en page en flux justifié (Q15). Polices TTF d'environ 2 Mo par plage (≈ 100 Mo au total) : chargement paresseux par plage.

**Hébergement des polices** : CDN Quran Foundation pour Hafs (woff2, ≈ 30 Ko par page) ; Warch depuis fonts.quran.ws ou auto-hébergé ; `waqf.ttf` et `surah-header.ttf` auto-hébergés. Les trois jeux de polices sont du KFGQPC : licence à confirmer par écrit (Q6) ; l'auteur de `waqf.ttf` et l'origine de ses contours sont à vérifier avant publication.

---

## 5. Règles : pages favorites et marque-pages (module M9)

Modèle visuel : l'écran de référence fourni (carte « dernière lecture » + marque-pages à ruban de couleur + bouton rond « + »).

- **Page « Mes pages »** (`/pages`), ouverte depuis la feuille « Sourate, juz, page » du Coran et depuis Profil. **Pas de nouvel onglet dans la barre du bas** (V3.1 : 5 onglets fixes).
- **Deux onglets, deux logiques** (décision utilisateur) :
  - **Marque-pages = automatiques.** La page où je me suis arrêté, pour y revenir plus tard : **sauvegarde auto** à la sortie de la lecture (c'est la « dernière lecture »). Pas de bouton « + » manuel. Un marque-page par sourate (le dernier arrêt dans cette sourate écrase le précédent) ; on garde les **10 plus récents**. Cartes à **ruban de couleur** (forme « turban » conservée) : sourate, page, « Arrêté aujourd'hui · 15:47 ». Menu ⋯ : renommer, changer la couleur du ruban (6 au choix, non sémantiques), supprimer (`ConfirmModal`).
  - **Carte « Dernière lecture »** en tête de l'onglet : le marque-page le plus récent ; un appui rouvre la page. Elle indique aussi « Dernière séance : 1 min, 3 pages » (§ 5 bis).
  - **Favoris = action volontaire sur une sourate.** Exemples : Al-Kahf (lue chaque vendredi), Al-Mulk (lue chaque nuit). Le favori est au niveau de la **sourate**, pas de la page ; il a une **étiquette libre facultative** (« Chaque vendredi », ≤ 30 car.). **L'icône ruban (turban) de l'en-tête Coran, et non une étoile,** bascule la sourate en cours ; **pas de bouton « + »** sur l'onglet (inutile) : on ajoute uniquement depuis le Coran. Un appui ouvre la sourate à sa première page. Suppression avec `ConfirmModal`.
  - **Présentation** : l'onglet Favoris reprend **la même carte à ruban que Marque-pages** (pas de carte « Dernière lecture ») : nom, sourate, page, étiquette.
- Les données sont séparées par riwaya (§ 8).

## 5 bis. Règles : statistiques de lecture (module M15)

> **Intégration (décision utilisateur)** : le calendrier ne remplace pas la page `/progression` existante. Il s'**ajoute** : on garde les 4 indicateurs (pages aujourd'hui, moyenne 7 j, série, régularité), le graphique « pages révisées par jour », les pages marquées et « Maîtrise de mes sourates » ; le calendrier (filtre Tout/Révision/Lecture, totaux, séances du jour ; **pas de bouton « + »** : les séances viennent de la lecture, pas de saisie manuelle) s'insère entre les indicateurs et le graphique.

Modèle visuel : l'écran de référence « Reading Stats » (calendrier du mois, totaux, détail du jour).

- **Où** : section **« Calendrier »** dans `/progression` (pas de nouvelle entrée de navigation).
- **Calendrier du mois** : jours lus entourés d'un rond vert pâle avec un point ; le **jour sélectionné** en rond vert plein ; flèches mois précédent / suivant (suivant désactivé au mois courant). Semaine commençant le **lundi** (comme la référence).
- **Totaux du mois** : minutes · pages · jours lus.
- **Détail du jour** : trois pastilles (minutes, pages, séances) puis la liste des séances : sourate, plage de pages, durée, heure. Bouton rond **+** : ajouter à la main une séance oubliée (sourate, pages, durée).
- **Séance** : période de lecture continue dans `/coran`. Elle **démarre** à la première page affichée, **se termine** après 5 min sans changement de page ni geste, ou à la fermeture de l'onglet. **Durée = temps d'onglet visible**, jamais le temps d'ouverture.
- **Une séance est étiquetée** `libre` | `revision` | `lecture`. Les trois comptent dans le calendrier (qui mesure l'assiduité), mais **la charge de révision et le programme de lecture ne changent pas** (règle « ne jamais mélanger lecture et révision » respectée : le calendrier ne rappelle jamais `markRevised` ni `markPagesRead`). Un filtre « Tout · Révision · Lecture » est proposé.
- **Reprise de l'existant** : `useReadLogStore` (pages par jour) alimente les anciens jours : une séance sans heure ni durée s'affiche avec ses pages et « — min ».
- **Vie privée** : les séances sont locales et dans l'instantané cloud ; **jamais partagées** avec un prof en V4.

## 6. Règles : contact (module M9)

- Page `/contact`, depuis Profil. Champs : **sujet** (liste : Bug · Suggestion · Question sur mon compte · Contenu du Coran / Warch · Partage prof-élève · Autre), message (≤ 2 000 car.), adresse de réponse (préremplie si connecté, **modifiable**), case « Joindre les informations techniques » (version, navigateur, page ouverte ; **décochée par défaut**).
- **Envoi** : insertion dans une table `contact_messages` (RLS : insertion autorisée, lecture réservée au propriétaire du projet). Anti-spam : champ piège + limite 5 messages/heure/IP côté fonction. **Q4** : à quelle adresse le propriétaire veut-il recevoir ? Sans réponse, repli sur un lien `mailto:` prérempli.
- Confirmation : écran « Message envoyé » et conservation du brouillon en cas d'échec.

---

## 7. Règles : partage prof / élève (modules M10, M11, M12)

### 7.1 Relation
- Une **relation** lie un prof (`teacher_id`) et un élève (`student_id`). États : `invitee` → `active` → `revoquee`.
- **Invitation** : le prof génère un **code de 8 caractères** (validité 7 jours, usage unique) ou un lien. L'élève le saisit dans Profil › « Mes profs ». Écran de **consentement** : ce que le prof verra et pourra faire (§ 7.2). L'élève accepte ou refuse.
- Un compte peut être **prof de plusieurs élèves** et **élève de plusieurs profs**.
- **Révocation** par l'une ou l'autre partie, immédiate : le prof perd tout accès. Les annotations du prof déjà posées **restent chez l'élève**, étiquetées « ancien prof », supprimables par l'élève. Les audios restent chez leur destinataire.

### 7.1 bis Élèves mineurs (Q8, décision : oui, possibles)

- **Âge déclaré** à la création du compte élève. Sous **15 ans** (majorité numérique en France ; seuil à faire valider juridiquement) : le lien prof/élève et tout **audio** exigent le **consentement d'un parent ou tuteur** (adresse e-mail du parent, confirmation par lien).
- Tant que le consentement n'est pas confirmé : aucun audio enregistré ni envoyé, le partage de tracés reste désactivé.
- Le parent peut **retirer** son accord à tout moment : le lien est révoqué et les audios de l'élève sont supprimés (bouton dans Mes profs, § 2 bis).
- Les audios restent dans un bucket **privé** (§ 7.5), durée de conservation limitée (à fixer, ex. 12 mois) et suppression à la demande. La transcription est locale (§ 3.6).
- Le prof ne voit jamais l'e-mail ni l'âge exact de l'élève.

### 7.2 Droits

| Action | Élève (propriétaire) | Prof |
|---|---|---|
| Voir ses propres annotations | oui | n/a |
| Voir les **annotations de l'élève** | oui | **seulement si l'élève a activé « Partager mes tracés »** pour cette relation (désactivé par défaut) |
| Poser une annotation sur la page de l'élève | oui | oui (visible de l'élève dès la pose) |
| Modifier / supprimer ses annotations | oui | oui |
| Supprimer les annotations de l'autre | oui pour celles du prof (c'est son carnet) | **non** (celles de l'élève) |
| Envoyer / recevoir un audio | oui | oui |
| Supprimer un audio | ceux qu'il a envoyé ou reçu | ceux qu'il a envoyé ou reçu |
| Lire le planning de révision de l'élève | non | non (hors périmètre) |

### 7.3 Interface prof
- **Tableau de bord** (web et mobile) : liste des élèves ; pour chacun : pages **difficiles** (taux, § 3.8), **nouveaux tracés depuis ma dernière visite**, audios non écoutés, état du partage.
- **Fiche élève** (planche 5) : liste de pages classées par taux de fautes. Chaque ligne affiche seulement **le numéro de page, la sourate, la barre et le pourcentage** (pas de « 6 mots sur 112 »), et **une petite icône « Ouvrir la page »** (livre ouvert, 44 px, `aria-label` « Ouvrir la page N ») **sur chaque ligne**. Il n'y a plus de bouton « Ouvrir la page N » ni « Enregistrer un audio » en bas de la fiche : l'audio se fait dans le Coran de l'élève (§ 7.5).
- Ouvrir une page = le Coran de l'élève, en lecture, avec la barre d'annotation du prof.

#### 7.3 bis Procédé : comment un prof suit un élève, étape par étape
1. **Le prof crée l'invitation** : tableau de bord › « Inviter un élève » › un **code de 8 caractères** (valable 7 jours, usage unique) est généré.
2. **Il le transmet** à l'élève (message, en main propre).
3. **L'élève saisit le code** dans Profil › « Mes profs », lit l'écran de **consentement** (le prof pourra annoter ses pages et lui envoyer des audios ; il ne voit ses tracés que si l'élève le permet) et **accepte**. La relation passe à `active`.
4. **L'élève décide du partage** : option « Partager mes tracés » (désactivée par défaut). Sans elle, le prof ne voit aucune page marquée et peut seulement envoyer des audios.
5. **L'élève travaille normalement** : il lit et annote ses erreurs (stylet ou appui long), ce qui calcule le taux de fautes par page.
6. **Le prof ouvre son tableau de bord** : il voit pour chaque élève les pages difficiles, les nouveaux tracés depuis sa dernière visite, les audios non écoutés.
7. **Il choisit un élève** puis, dans la liste des pages classées par taux, touche **l'icône « Ouvrir la page »** de la ligne voulue.
8. **Il voit le Coran de l'élève en lecture seule**, avec les tracés de l'élève (traits pleins) et la barre d'annotation du prof ; les siens apparaissent en pointillé avec un badge « P ».
9. **Il corrige** : sur un mot précis (appui long › Note › audio 1 min max, ou annotation), ou sur toute la page avec le bouton micro flottant (**Lecture** ou **Correctif global**).
10. **L'élève est prévenu** (pastille sur son bouton micro et ses pages) : il écoute, relit la page corrigée, répond par un audio s'il le souhaite.
11. **Fin du suivi** : l'une ou l'autre partie révoque la relation à tout moment ; l'élève garde les annotations du prof (étiquetées « ancien prof »).

### 7.4 Distinguer les auteurs
- Chaque annotation porte `author_role` (`eleve` | `prof`). **Prof** : mêmes couleurs d'usage, dessinées avec un **liseré en pointillé** et un **badge « P »** sur le mot ; **Élève** : trait plein. L'information n'est **jamais portée par la couleur seule** (contraste et daltonisme).
- Filtre : « Mes tracés · Tracés du prof · Tout », dans le panneau « Aa ».

### 7.5 bis Boutons flottants (stylet et micro)
**Icônes à la place des mots** : partout où l'on choisit la forme (planche 1 A et B, web), « Souligné » et « Surligné » sont remplacés par des **icônes** (soulignement sous un U ; surligneur), comme Rond (cercle) et Carré (carré), avec `aria-label` et `title` conservés pour l'accessibilité.

Le bouton Style et le bouton micro partagent les propriétés de l'`InkFab` V3 : ronds (56 px), **flottants et déplaçables** (glisser > 6 px = déplacement, sinon clic), contenus dans la page, position mémorisée en local (`qt:ink-fab-pos` pour le stylet, `qt:mic-fab-pos` pour le micro), pastille de compteur. Ils ne sont **pas fixés dans l'en-tête**.

### 7.5 Audio (module M12)
- **Deux types** : **lecture** (récitation de la page ou du passage) et **correctif** (reprise d'une faute). L'élève peut aussi envoyer.
- **Deux endroits pour ajouter un audio** (la même durée max, le même enregistreur) :
  1. **Sur un mot** : appui long › **Ajouter une note** › bloc Audio (planche 1 C). Type **correctif**, `word` renseigné. C'est le « correctif lié à un mot ».
  2. **Sur la page** : bloc **« Audio de la page »** (planche 3 C), ouvert, **dans une barre d'outils, sans modale (comme la barre du stylet) : Lecture / Correctif global, enregistrement, Envoyer, ✕**, depuis le **bouton micro flottant** du Coran (mêmes propriétés que le bouton stylet V3, § 7.5 bis ; `aria-label` « Audio de la page »), affiché seulement quand une relation prof/élève existe ; il déplie le choix Lecture / Correctif global, puis l'enregistreur (planche 2 A mobile, planche web 1). Choix **Lecture** (page entière, `word` vide) ou **Correctif global** (remarque sur toute la page, `word` vide).
- Lié à `(riwaya, page)` ; `word` est vide pour un audio de page, renseigné pour un audio de mot.
- **Enregistrement** : `MediaRecorder`, format `audio/webm;codecs=opus` (Chrome, Android, Firefox) ou `audio/mp4` (Safari iOS), le type MIME est stocké. **Maximum 1 min par audio** (H6, décision), pour les audios prof/élève comme pour les notes de mot, compte à rebours visible, arrêt automatique. Permission du micro demandée **au moment** de l'enregistrement, jamais au chargement.
- Écoute : lecteur avec vitesse (0,75× / 1× / 1,25×) ; marquage « écouté ». Stockage : bucket **privé**, **URLs signées** de 10 min.
- **Hors ligne** : l'envoi échoue proprement avec « Réessayer » ; aucun envoi en attente en V4.

---

## 8. Modèle de données

### 8.1 Locale (TypeScript)

```ts
type Riwaya = 'hafs' | 'warsh';
type InkUsage = 'oublie' | 'prononciation' | 'harakat' | 'tajwid';   // dérivé de la clé en mode usage

interface Annotation {                    // remplace Stroke ; Stroke reste lisible (rétro-compatible)
  id: string;
  riwaya: Riwaya;                         // absent = 'hafs'
  page: number;
  color: MarkColor;                       // + 'jaune' ; la clé reste la source de vérité
  words?: string[];                       // ["2:255:7", …] ; absent = trait libre
  at?: number;                            // repère dans le mot, 0 (droite) à 1 (gauche) ; absent = mot entier
  span?: number;                          // largeur du repère en em (défaut 0,5)
  shape: 'rond' | 'carre' | 'souligne' | 'surligne' | 'trait';   // défaut 'souligne'
  points?: number[];                      // trait libre ou tracé d'origine (jamais supprimé)
  note?: string;                          // transcription, ≤ 280
  noteAudio?: { path: string; mime: string; seconds: number };   // ≤ 60 s
  date: string;
  surah?: number;
  authorRole?: 'eleve' | 'prof';          // absent = local, moi
  authorId?: string;
}
// Marque-page : automatique, un par sourate, les 10 plus récents
interface Bookmark { id: string; riwaya: Riwaya; surah: number; page: number; label?: string; ribbon: 'sarcelle'|'rouge'|'ardoise'|'vert'|'or'|'prune'; updatedAt: string }
// Favori : sourate choisie à la main, étiquette libre facultative
interface FavoriteSurah { id: string; riwaya: Riwaya; surah: number; label?: string; createdAt: string }
interface ReadingSession { id: string; riwaya: Riwaya; date: string; start?: string; minutes?: number; surah: number; pageFrom: number; pageTo: number; mode: 'libre'|'revision'|'lecture'; manual?: boolean }
// Préférences : inkPalette.libre (5 couleurs), inkPalette.usage ({oublie, prononciation, harakat, tajwid}) ; plus de tajwidRule
```

Nouveau `useSessionsStore` (`qt:sessions`, dans l'instantané cloud). Nouvelle clé `qt:tajweed-colors` (`oui` | `non`).

- `useMarksStore` : clé `qt:marks` **conservée** (version 2, migration `v1 → v2` : ajoute `riwaya:'hafs'`, `shape:'trait'`). Indexation interne par `riwaya:page`.
- Nouveau `useBookmarksStore` (`qt:bookmarks`, dans l'instantané cloud).
- Nouvelles clés : `qt:ink-mode`, `qt:riwaya`, `qt:ink-snap`. Les ajouter à `EXTRA_KEYS` de `sync.ts`.

### 8.2 Supabase (migration `2027xxxx_partage.sql`, rejouable)

```sql
teaching_links (id uuid pk, teacher_id uuid → auth.users, student_id uuid → auth.users null jusqu'à acceptation,
                code text unique, code_expires_at timestamptz, status text check (invitee|active|revoquee),
                share_marks boolean default false, created_at, updated_at)
shared_annotations (id uuid pk, link_id → teaching_links, owner_id → auth.users /* l'élève */, author_id → auth.users,
                    author_role text, riwaya text, page int, data jsonb /* Annotation sans les champs de transport */,
                    created_at, updated_at, deleted_at)
audio_messages (id uuid pk, link_id, from_id, to_id, riwaya, page int, word text null, kind text check (lecture|correctif),
                mime text, duration_s int check (duration_s <= 60), storage_path text, created_at, heard_at, deleted_at)
contact_messages (id uuid pk, user_id uuid null, reply_to text, subject text, body text, tech jsonb null, created_at)
-- Storage : bucket « audios » privé ; lecture/écriture par les deux membres d'une relation active
```

- **RLS** : chaque ligne n'est lisible que par les membres de sa relation **active** ; `shared_annotations` d'un élève n'est lisible du prof que si `share_marks`. Un trigger refuse tout UPDATE/DELETE d'une ligne dont `author_id <> auth.uid()`.
- Les **annotations privées** restent dans `user_state` (inchangé). `shared_annotations` ne contient que ce qui est partagé : annotations du prof, et copies des annotations de l'élève **si** partage actif. Pas de migration lourde du JSON existant.
- Les trois tables et le bucket sont **testés par des tests de politiques** (un tiers n'accède à rien ; un prof révoqué n'accède à rien) avant tout code d'interface.

---

## 9. Warch (module M13)

### 9.1 Portail de validation (R2)

Le module n'est fusionné que si **les quatre** conditions sont remplies :

1. **Source** de texte et de **mise en page par ligne** pour la riwaya de Warch d'après Nafi' : polices de page de la KFGQPC (« Warsh »), distribuées par exemple via des dépôts tiers ; la mise en page par ligne pour QCF4 Warsh fait l'objet d'une demande ouverte chez Quranic Universal Library ([#1014](https://github.com/TarteelAI/quranic-universal-library/issues/1014)), donc **à vérifier qu'elle existe sous forme exploitable**.
2. **Licence** écrite : les polices Warsh sont décrites par un dépôt tiers comme « utilisées avec l'autorisation du Complexe, non modifiées, **sans usage commercial** » ([AbedKarmi](https://github.com/AbedKarmi/quran-companion-models/releases/tag/mushaf-warsh-v1)) ; les conditions générales du Complexe semblent plus larges, mais **je n'ai trouvé aucun texte primaire pour Warsh**. **Action : écrire au Complexe** avant de publier, et décider si l'application reste gratuite (**Q6**).
3. **Relecture** par une personne qualifiée en riwaya (fidélité du texte, signes propres à Warsh).
4. **Pagination** : nombre de pages et sauts de page propres à la source. L'API quran.com expose un paramètre `mushaf` qui change les frontières de page, mais je n'ai pas pu trouver d'identifiant Warsh ; le nombre de pages peut **différer de 604**.

Sans les quatre : le sélecteur Hafs / Warch n'apparaît pas, la V4 sort sans Warch.

> **Décision du propriétaire (31 déc.)** : le module Warch est livré **sans attendre le portail**. Conditions 1 et 4 traitées techniquement (source `fonts.quran.ws`, 604 pages en numérotation Madani de Warsh) ; **conditions 2 (licence) et 3 (relecture) restent ouvertes** et sont à fermer avant toute publication publique.

### 9.2 Comportement (si validé)
- Sélecteur **Hafs / Warch** dans le panneau « Aa » (et choix persistant `qt:riwaya`) ; chaque lecture ouvre dans la riwaya choisie.
- **Séparation totale** : annotations, notes, favoris, marque-pages, taux de difficulté sont **par riwaya** (clé `riwaya:page`). Le numéro de page n'a pas le même sens d'une riwaya à l'autre ; aucun mélange, aucune conversion.
- La numérotation des versets de Warsh diffère en certains endroits ; les identifiants de mots (`sourate:verset:position`) sont donc **propres à la riwaya**.
- **Révision** : Hafs seulement (H5). Dans une page Warch, aucun bouton de planning de révision.
- **Lecture (programme de lecture)** : Hafs seulement (le plan lit les pages Hafs). **Q7**.
- Attribution visible : « Texte : King Fahd Complex… » dans Profil › À propos.

### 9.3 Sources Warch trouvées (31 déc., vérifiées en ligne)
Source : [fonts.quran.ws, Warsh Page Glyph V4](https://fonts.quran.ws/fonts/warsh-glyphs-v4/), licence indiquée « KFGQPC ».
- **Polices** : **51 plages** (`QCF4_Warsh_01_W` à `_51_W`), pas une par page ; **TTF seulement** (≈ 2 Mo chacune, 404 en WOFF2) donc **≈ 100 Mo au total** à charger au fil des pages. `fonts.css` fournit les déclarations. En-têtes CORS ouverts.
- **Données** : `quran.json` (6 213 versets, numérotation Warch, **page de 1 à 604** par verset, source Quranpedia « mushaf #4 ») et `quran-glyphs.json` (par verset : police et **codes de glyphes**).
- **Ce qui manque** : **aucun numéro de ligne par mot**. On connaît le verset et sa page, pas les coupes de ligne. Sans coupes, pas de justification fidèle à l'imprimé Warch ; la mise en page par ligne reste une demande ouverte chez QUL ([#1014](https://github.com/TarteelAI/quranic-universal-library/issues/1014)).
- **Licence** : « KFGQPC » seul, sans texte ; usage à confirmer (§ 9.1, Q6).
- Texte seul : [Talqin](https://github.com/TalqinApp/talqin-app) (texte du Complexe v2.1), [quran-json](https://github.com/risan/quran-json), [quran-registry](https://github.com/bdsanxz/quran-registry). Pas de mise en page.

**Faisable** : Warch **verset par verset** (flux de glyphes qui se replie, pages de 1 à 604) dès maintenant. **Pas faisable aujourd'hui** : 15 rangées identiques à l'imprimé Warch, faute de données de ligne. Piste : **déduire les coupes de ligne** en mesurant la largeur des glyphes d'une page (remplir 15 rangées), à valider page par page par un relecteur.

### 9.4 Constats du test réel (planche 8)
- **Hafs, pages 1 et 2** : l'API renvoie les lignes 2 à 8 (page 1) et 3 à 8 (page 2) ; les rangées sans mot (cartouche, basmala de la page 2) sont donc **bien déterminables** : une page de 8 rangées au lieu de 15, rangées réparties sur la hauteur.
- **Basmala** : le verset 1 d'Al-Fatiha contient la basmala en glyphes ; pour les autres sourates elle n'est **pas** dans les données, d’où la reprise des glyphes de la ligne 2 de la page 1 (§ 4.7).
- **Palette** : la police v4 embarque 6 palettes de 16 couleurs (palette 0 = celle de vos pages de référence : noir, rouge sombre, orange, or, vert, bleu, bleu clair, rose, gris…). Elles sont remplaçables par `@font-palette-values … override-colors` si l'on veut un code de couleurs propre, **à condition d'associer chaque numéro de couleur à une règle** (déduction par la teinte, à valider glyphe par glyphe).
- **Warch** : polices par plages (`QCF4_Warsh_01_W` couvre au moins les pages 1 à 3), glyphes par verset, **pas de coupe de ligne**. Pagination Warch : p. 1 = Al-Fatiha, p. 2 = Al-Baqara 1 à 4, p. 3 commence au verset 5 (numérotation Warch).

---

## 10. Critères d'acceptation

| Module | Critères (Étant donné / Quand / Alors) |
|---|---|
| **M0 Fondations** | Un mot est identifié par `sourate:verset:position`. Le cache d'une ancienne page est ignoré et rechargé. Les stores acceptent `riwaya` absent comme `hafs`. Les tests existants passent. |
| **M1 Alignement** | Chaque page affiche 15 rangées (ou 8 pour les pages 1 et 2) lues dans `layout.ts`, sans police de repli. Une ligne dont la largeur naturelle est < 70 % de la page est centrée, aucune ligne ne déborde à 360 px. Pages 1, 2, 30, 187, 604 et chaque début de sourate à cheval sur deux pages vérifiés à l'œil. Page 30 : les lignes 13 et 14 suivent la 1405 H. Le réglage « Signes d'arrêt » bascule 1405 H / 1441 H sur la page affichée. |
| **M2 Zoom et gestes** | Sur un écran de 390 px, **chaque cran** change visiblement la taille du texte. Le pincement agrandit sans que le texte se déforme ni que les annotations se décalent de plus de 1 px. Un balayage vers la droite ouvre la page suivante ; vers la gauche, la précédente ; en mode stylet, rien ne tourne. Le cran « Ajusté » fait tenir la page en hauteur à 1440 × 900. |
| **M3 Ancrage** | Un trait ancien est converti en mots à la première ouverture ; ses `points` restent. Après un zoom ×2, le soulignement d'un mot reste sous ce mot. |
| **M4 Couleurs d'usage** | En mode usage, la légende affiche les 4 usages ; basculer de mode ne change aucune annotation. Le jaune tient 3:1 sur page blanche et sur Nuit. |
| **M5 Annotations** | L'appui long de 450 ms sur un mot l'annote ; un trait quasi droit se redresse ; un tracé fermé se résout en mots **dont le centre est dedans** ; « Annuler » rend le tracé brut ; la forme (souligné par défaut, carré, souligné, surligné) se règle, l'épaisseur est automatique ; la croix ferme la barre. |
| **M6 Notes** | L'audio (≤ 60 s) est en haut, la transcription en bas ; arrêter l'enregistrement génère une transcription modifiable ; 280 caractères s'enregistrent, 281 est refusé avec le compteur. Le point apparaît sur le mot ; la suppression passe par `ConfirmModal`. La transcription est faite dans l'appareil (aucun envoi de la voix) ; si le modèle n'est pas chargé, la note garde l'audio et un champ texte vide, et le repli du navigateur n'est utilisé qu'après un message clair. |
| **M7 Maîtrise** | Page de 128 mots, 13 mots distincts marqués : **90 %, très bien** ; 14 mots : 89 %, bien. Deux traits sur le même mot : **1 mot**. Page 1 (≈ 29 mots), 1 mot : 97 %, très bien. Violet seul : **0 faute** (H2). Page sans annotation : non évaluée. |
| **M8 Pages** | Quitter la lecture crée ou met à jour le marque-page de la sourate (sans action de ma part) ; la carte « Dernière lecture » rouvre la bonne page ; un marque-page garde sa couleur de ruban renommée ; l'icône ruban de l'en-tête ajoute une sourate aux favoris avec son étiquette ; un favori Hafs n'apparaît pas en Warch. |
| **M15 Calendrier** | Un jour lu est cerné ; le total du mois = somme des séances du mois ; 5 min sans geste terminent la séance ; un onglet masqué ne compte pas de minutes ; le mois courant n'a pas de « suivant » ; ajouter une séance à la main met à jour les totaux ; lire en mode révision ne valide **aucune** révision. |
| **M4 bis Tajwid** | Aucune annotation ne change la couleur d'une lettre ; « Couleurs du tajwid : non » affiche la page sans tajwid ; une annotation violette accepte une règle parmi 8, affichée en pastille. |
| **M9 Contact** | Le sujet est obligatoire ; sans message le bouton est désactivé avec la raison écrite ; l'envoi réussi affiche la confirmation ; l'échec garde le brouillon. |
| **M10 Relation** | Un code expiré ou déjà utilisé est refusé ; l'élève voit l'écran de consentement ; la révocation coupe l'accès **immédiatement** (test de politique). Élève de moins de 15 ans : sans consentement du parent confirmé par lien, aucun audio ni partage de tracés ; le retrait de l'accord révoque le lien et supprime les audios ; le prof ne voit jamais l'âge ni l'e-mail du parent. |
| **M11 Tracés partagés** | Le prof ne voit **rien** des tracés de l'élève tant que « Partager mes tracés » est désactivé. Une annotation du prof apparaît chez l'élève avec liseré pointillé et badge « P ». Le prof ne peut pas supprimer une annotation de l'élève. |
| **M12 Audio** | Un audio de 61 s est interrompu à 60 s (1 min maximum, notes de mot comprises). Un tiers ne peut pas obtenir l'URL signée. Un audio apparaît lié à `(riwaya, page)` et affiche sa durée. Le refus du micro affiche un message avec la marche à suivre. |
| **M13 Warch** | Les quatre conditions du § 9.1 sont cochées dans la PR. Basculer Hafs → Warch change la page, l'annotation d'une riwaya n'apparaît pas dans l'autre. En Warch : aucune légende ni réglage de tajwid ni de signes d'arrêt. |

Transverses : tests unitaires par module (Vitest) ; `npm run typecheck`, `lint`, `build` verts ; aucun hex hors `globals.css` / `theme.ts` ; confirmations par `ConfirmModal` ; clair, sombre, Nuit, Papier ; cibles ≥ 44 px ; `prefers-reduced-motion` respecté.

---

## 11. Priorités

| Priorité | Contenu | Raison |
|---|---|---|
| **P0 (corrige l'existant)** | M2 zoom + balayage, M1 alignement | Bugs qui rendent la page Coran inutilisable sur mobile |
| **P1 (socle)** | M0 fondations, M3 ancrage | Tout le reste en dépend |
| **P1** | M4 couleurs, M5 annotations, M7 taux | Cœur de la demande |
| **P2** | M6 notes, M8 pages, M9 contact | Indépendants, valeur moyenne |
| **P2** | M10 relation, M11 tracés, M12 audio | Gros chantier, dépend de M3, M4 ; ne démarre qu'après la validation de M3 |
| **P3 (portail)** | M13 Warch | Bloqué par la source et la licence ; ne retarde aucun autre module |

Livraison par vagues : **V4.0** (P0 + P1) · **V4.1** (P2 hors partage) · **V4.2** (partage) · **V4.x** (Warch quand le portail est franchi).

---

## 12. Git : un module = un ticket = une branche

### 12.1 Règles
- **Branche d'intégration** : `feature/v4-integration` (renommée de `feature/V4`, locale). **Conséquence technique** : git refuse qu'une branche soit aussi un dossier (`feature/v4` et `feature/v4/<module>`), et le dossier du projet ne distingue pas les majuscules des minuscules (`feature/V4` = `feature/v4`). L'intégration porte donc un nom hors du dossier `feature/v4/`. **Chaque branche de ticket est `feature/v4/<id>-<slug>`** (décision du propriétaire).
- **Une branche par ticket**, créée depuis l'état à jour de `feature/v4-integration`, **fusionnée dans `feature/v4-integration`** par PR (merge `--no-ff`, pour garder la trace du module). `main` ne reçoit que l'intégration complète, ou une vague (V4.0, V4.1…).
- **Commits** : style existant, en français (`feat(coran): …`, `fix(zoom): …`, `test(stats): …`), un commit = un changement lisible. Pas de commit qui touche deux modules.
- **Un module ne modifie que son périmètre** (colonne « Fichiers »). Un besoin hors périmètre = nouveau ticket, ou une PR séparée vers le module concerné.
- **Définition de « fait »** : critères du § 10 cochés, tests, `typecheck` + `lint` + `build` verts, entrée dans `CLAUDE.md` si l'architecture change.
- **Migrations SQL** : une par module, datée, rejouable ; jamais de modification d'une migration déjà fusionnée.

### 12.2 Tickets et branches

| Ticket | Branche | Périmètre (fichiers) | Dépend de |
|---|---|---|---|
| QT4-00 | `feature/v4/00-spec-maquettes` | `docs/design/v4/` | — |
| QT4-01 | `feature/v4/01-alignement-mushaf` | `QuranPage.tsx`, `qpc.ts`, `src/data/quran/layout.ts` généré (604 pages × 15 rangées, signe d'arrêt à part, 114 codes de cartouche), script de génération, polices `waqf.ttf` et `surah-header.ttf`, réglage `qt:waqf-edition` (§ 4.6 bis, 4.7) | — |
| QT4-02 | `feature/v4/02-zoom-gestes` | `app/coran/page.tsx` (zoom, balayage), nouveau `useZoom`/`usePageSwipe` | — |
| QT4-03 | `feature/v4/03-fondations-riwaya-mots` | `qpc.ts` (position, riwaya), cache, clés de stores | — |
| QT4-04 | `feature/v4/04-ancrage-mots` | `QuranPage.tsx` (`data-w`), `useMarksStore`, migration des traits | QT4-03 |
| QT4-05 | `feature/v4/05-couleurs-usage` | `useMarksStore` (`jaune`, `usage`), `globals.css`, Profil › Annotations | QT4-04 |
| QT4-06 | `feature/v4/06-annotations-style-forme` | `InkLayer`, `InkToolbar`, `InkFab`, appui long, redressement | QT4-04, QT4-05 |
| QT4-07 | `feature/v4/07-notes-mot` | `NoteBubble`, `useMarksStore`, transcription Whisper dans l'appareil (transformers.js, chargement paresseux du modèle, cache, repli `SpeechRecognition`, langue au choix dans Profil ; § 3.6, Q13) | QT4-04 |
| QT4-08 | `feature/v4/08-taux-difficulte` | `stats.ts`, `MarkedPages`, `progression` | QT4-04, QT4-05 |
| QT4-09 | `feature/v4/09-favoris-reperes` | `useBookmarksStore` (marque-pages auto + sourates favorites), `app/pages/` (carte « dernière lecture », rubans) | QT4-03 |
| QT4-15 | `feature/v4/15-stats-lecture-calendrier` | `useSessionsStore`, section « Calendrier » de `app/progression/`, détection de séance dans `/coran` | QT4-03 |
| QT4-10 | `feature/v4/10-contact` | `app/contact/`, migration `contact_messages` | — |
| QT4-11 | `feature/v4/11-relation-prof-eleve` | `teaching_links` + RLS, invitation, consentement, **élèves mineurs** (âge déclaré, e-mail du parent, confirmation par lien, retrait de l'accord = lien révoqué et audios supprimés ; § 7.1 bis, Q8) | QT4-04 |
| QT4-12 | `feature/v4/12-traces-partages` | `shared_annotations`, filtre auteur, tableau prof | QT4-06, QT4-11 |
| QT4-13 | `feature/v4/13-audio` | `audio_messages`, bucket, enregistreur, lecteur | QT4-11 |
| QT4-14 | `feature/v4/14-warch` | `qpc.ts`, sélecteur, polices Warsh par plage (chargement paresseux), flux justifié, masquage tajwid et signes d'arrêt en Warch, attribution (§ 4.7, 9) | QT4-03, QT4-01, **portail § 9.1** |
| QT4-16 | `feature/v4/16-navigation-profil` | `app/profil/` (sommaire), `app/mes-profs/`, entrées de `MobileMenu` et `AppShell` | QT4-09, QT4-10, QT4-11 |

Ordre conseillé : **QT4-02 → QT4-01** (les bugs) ; en parallèle **QT4-03 → QT4-04** ; puis 05, 08, 06, 07 ; 09 et 10 à tout moment ; 11 → 12 et 13 ; 14 en dernier ou en parallèle si le portail s'ouvre ; 16 après 09, 10, 11.

### 12.3 Mise en place (après validation, pas avant)
1. Commiter ce dossier `docs/design/v4/` sur `feature/v4/00-spec-maquettes`, fusionner dans `feature/v4-integration`.
2. Créer les branches **au fur et à mesure** (pas toutes d'un coup : elles deviendraient périmées).
3. Pour chaque ticket, ouvrir une PR vers `feature/v4-integration`. Pas de PR vers `main` avant la vague complète.

---

## 13. Suggestions évaluées

| Suggestion | Verdict | Où |
|---|---|---|
| Rattacher les annotations aux mots | **Retenu**, c'est le socle (M3) | § 3.2 |
| Séparer annotations, notes, favoris entre Hafs et Warch | **Retenu** | § 9.2 |
| Texte et mushaf Warch vérifiés, avec droits | **Retenu comme portail bloquant** | § 9.1 |
| Comptes, invitation prof/élève, droits de partage | **Retenu** | § 7.1, 7.2 |
| Distinguer annotations prof et élève | **Retenu**, sans dépendre de la couleur seule | § 7.4 |
| Limiter la durée des audios | **Retenu** : 1 min, 1 Mo, 180 jours | § 7.5, H6 |

## 14. Questions ouvertes

| # | Question | Ma recommandation |
|---|---|---|
| Q1 | Le violet est-il confirmé comme « Tajwid » (H1) ? | Oui, les remarques passent par la note |
| Q2 | Le violet compte-t-il comme faute ? | Non par défaut, réglable (H2) |
| Q3 | Quel défaut d'alignement observez-vous ? | **Reportée** : on jugera le rendu final après les corrections (§ 4.6 bis). Capture à fournir si un défaut subsiste. |
| Q4 | Où le propriétaire reçoit-il les messages du formulaire de contact ? | **Répondue** : table Supabase + notification par e-mail. **Adresse e-mail à fournir** (variable d'environnement, jamais dans le code public). |
| Q5 | Une note est-elle visible du prof ? | Privée, partageable note par note |
| Q6 | L'application restera-t-elle gratuite et non commerciale ? | **Répondue : oui, gratuite pour l'instant.** À faire : écrire au Complexe (polices de page, Warch, cartouches) ; vérifier l'auteur et l'origine de `waqf.ttf` avant publication (§ 4.7). |
| Q7 | Le programme de **lecture** doit-il aussi fonctionner en Warch ? | Non en V4 (H5) |
| Q8 | Les élèves peuvent-ils être mineurs ? | **Répondue : oui.** Consentement parental, voir § 7.1 bis. |
| Q9 | Le seuil « difficile » convient-il ? | **Répondue** : pourcentage seulement, 90 % = très bien, puis on descend par paliers (§ 3.8). |
| Q10 | Les minutes du calendrier sont-elles mesurées ou saisies ? | **À voir** : par défaut mesurées (temps d'onglet visible) avec saisie manuelle en secours, à revoir après essai. |
| Q11 | Le calendrier compte-t-il aussi la révision et la lecture programmée ? | **Répondue : oui**, avec filtre. |
| Q12 | Les rubans de marque-pages : 6 couleurs fixes suffisent-elles ? | **Répondue : oui.** |
| Q13 | Quel moteur de transcription ? | **Répondue** : le modèle gratuit le plus fiable, Whisper dans l'appareil (§ 3.6), à confirmer par un essai. |
| Q14 | Un verset entier annoté compte-t-il pour tous ses mots ? | **Répondue : tous ses mots** (§ 3.8). |
| Q15 | Accepter une mise en page Warch en flux justifié (pas 15 rangées exactes) ? | **Ouverte** : aucune donnée de coupe de ligne Warch n'existe ; mesurer les glyphes pour deviner les coupes n'est pas fiable. Proposition : flux justifié en V4 (§ 4.7). |
| Q16 | **Répondue** : fidélité maximale (mise en page, alignement, ponctuation). Voir § 4.6 bis. | Données de type de ligne ; moteur Glyphes principal |

## Corrections QT4-17 (validées par l'utilisateur)

- Couleurs : palette de 32 couleurs (planche 3 et planche web 7), 5 couleurs libres au choix, une couleur par usage, « Compter le tajwid comme faute » et « Appui long pour annoter un mot » dans Paramètres › Annotations.
- Stylet : ✕ « Fermer le stylet » à la place de « OK » ; seuil de contact des mots 25 % de la hauteur de ligne (au lieu de 40 %) ; aperçu bleu des mots touchés pendant le tracé. Non fait : précision à la lettre.
- Micro : bouton rond flottant déplaçable, toujours visible dans le Coran.
- Navigation : la page Profil disparaît ; onglet Favoris, entrée Nous écrire ; Paramètres › carte « Profs et élèves » (Mes profs en fenêtre, Devenir prof / Mes élèves en page).
- QT4-18 : nuances de la palette plus espacées (foncé plus sombre, clair pastel, neutres écartés) ; plus de pastille « Annuler » après une annotation (l'annulation passe par la barre du stylet ou la gomme) ; calendrier de Progression compact (grille 340 px à gauche, détail du jour à droite sur grand écran) ; panneau « Aa » plus large et plus aéré, le cran « ajusté » du zoom est une icône.
