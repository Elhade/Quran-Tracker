# Polices locales

`waqf.ttf` : signes d'arrêt de l'édition 1405 H (spec V4 § 4.7), chargée par `src/lib/quran/qpc.ts`.
Sans ce fichier, le Coran affiche les signes d'arrêt de l'édition 1441 H (aucune erreur visible).

Construite par `scripts/build-waqf.py` (à lancer depuis un dossier vide : il y crée `src/` et `out/` ; Python, npm, git et Internet requis).
Les dessins viennent des polices du complexe du roi Fahd (KFGQPC, tous droits réservés) :
- signes repris des polices de page V4 tajwid (`@tlawat/mushaf-fonts-qpc-v4-tajweed@1.20260912.0`) ;
- « lam-alif » repris d'une police V1 (`github.com/nuqayah/qpc-fonts`) ;
- place des signes d'après la mise en page 1405 H (`github.com/zonetecde/mushaf-layout`).
