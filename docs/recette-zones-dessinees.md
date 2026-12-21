# ImmoCRM — Recette des zones dessinées (phase I, version 4.1.0)

Faite le 21 décembre 2026 (étape I.7). Elle clôt la phase I : la prospection par zones dessinées, d'après la maquette « Prospection par zones dessinées » (étapes I.0 à I.6). Le site porte désormais le numéro **4.1.0**.

Ce document suit la méthode de la [recette de la nouvelle interface](recette-nouvelle-interface.md) : l'inventaire de [zones-dessinees.md](zones-dessinees.md) ligne par ligne, la non-régression, la cohérence des chiffres, la couche des découpages, les cinq règles de la phase H, les mesures, la sécurité, les écarts corrigés, ce qui reste et ce que vous devez vérifier vous-même.

États : **fait** (conforme), **corrigé en recette** (écart trouvé et réparé à cette étape), **accepté** (écart connu, gardé pour la raison donnée), **à vérifier par vous** (je n'ai pas pu le voir).

Preuves : **T** = test automatique du dépôt (`npm run test`), **B** = vérifié dans la base du projet de test de Supabase, **C** = lu dans le code (sans l'avoir vu à l'écran).

## En bref

- **Aucun secteur ni quartier ne subsiste.** Projet réel : la requête de contrôle (état des lieux par type) a renvoyé « Success. No rows returned », donc aucune zone du tout dans la table `zones` du projet réel. Projet de test : 0 secteur et 0 quartier actifs ; 1 secteur et 1 quartier **archivés** (« Ne pas reprendre »), traités par la migration.
- **Migration `0050_zones_nettoyage` appliquée sur le projet de TEST seulement** : types réduits à `rue` et `zone`, colonne `parent_id` retirée avec ses contraintes et son index, `zones_verifier` et `zones_synthese` réécrits. **Rien n'a été appliqué sur le projet réel** : c'est à vous de décider, après avoir lu cette recette.
- Le code qui construisait ou lisait l'arbre est retiré (page « Zones à convertir », reprise, regroupement, `zonesContenues`…) ; `/zones/reprise` renvoie à `/zones`. Après le nettoyage, `npm run lint`, `npm run test` (158 fichiers, 2 217 tests) et `npm run build` passent.
- Cohérence des chiffres : sur 10 zones (parmi 50) et 30 000 biens, **zéro écart** entre `zones_synthese`, `zone_biens` et un décompte indépendant (section 3).
- **Ce que cette recette n'a pas pu voir** (section 1) : tout ce qui demande l'application ouverte dans un navigateur sur un téléphone, une tablette et un ordinateur, en clair et en sombre. Les cinq règles de la phase H sur les écrans modifiés et la séance de prospection ne sont donc **pas vérifiées à l'œil** ; elles sont à faire par vous (section 10).
- L'étape **4.7 (recette finale et migration d'hébergement) peut commencer** une fois la migration appliquée sur le réel et vos vérifications faites. Un point la concerne : voir « Sauvegardes » en section 8.

## 1. Comment la recette a été faite

Cette recette est **plus légère que celle de la phase H**, et il faut le dire franchement.

- **Base** : le projet de test de Supabase lui-même (la phase H avait monté une base PostgreSQL locale). Les mesures et les contrôles de la base y sont faits dans des transactions **annulées à la fin** : aucune trace. Les scripts sont dans le dépôt (`supabase/tests/zones-contours.sql`, `supabase/tests/mesures-zones-i7.sql`).
- **Le projet de test était vide** au moment de la recette : aucune ligne dans `zones`, `biens`, `contacts`, `campagnes` (les 19 zones vues au début de la session avaient disparu, sans que la migration y soit pour quoi que ce soit : elle ne supprime que les secteurs et quartiers). Les essais ont donc été faits sur des données fictives créées puis annulées, pas sur le jeu d'Oullins.
- **Pas de navigateur** : je n'ai pas pu ouvrir l'application connectée à une base (pas de mot de passe de connexion, pas de base locale dans cet environnement). Aucune capture, aucune vue aux trois tailles, aucune mesure de chargement à l'écran.
- **Tests automatiques** : la logique pure (tracé, contours, cas fixes, liste, campagnes, fonds de carte) est couverte par les tests du dépôt.

### Ce que la recette n'a pas pu voir

- Tout le parcours à l'écran : tracer une zone au doigt, créer une campagne, noter des portes en mode terrain, ouvrir le bilan, aux trois tailles, en clair, en sombre et en thème Forêt.
- La carte réelle : le fond de carte, la lisibilité des libellés des découpages, la fluidité avec 30 000 biens.
- Les anciens favoris, ouverts dans un vrai navigateur.
- Le projet réel : jamais touché, hormis la requête de comptage que vous avez lancée.

## 2. L'inventaire, ligne par ligne

### Zones et fiche zone

| Ligne de l'inventaire | État | Preuve et remarque |
| --- | --- | --- |
| Créer un quartier ou un secteur | **fait** (remplacé) | « Nouvelle zone sur la carte » ouvre le tracé ; `FenetreZone` ne sert plus qu'aux rues. C |
| Regrouper des rues / des quartiers | **fait** (supprimé) | Plus de `FenetreRegrouper` ni de choix de regroupement. C |
| Onglets Secteurs, Quartiers, Rues seules | **fait** (supprimés) | Une seule liste, avec miniatures. T (`liste-zones.test.ts`) |
| Rues « sans zone » | **fait** | Disparaît ; bandeau des biens sans position. C |
| Liste : nom, sous-titre, Biens, Mandats, Ventes, Dernière action | **fait** | T |
| Recherche par nom ou commune | **fait** | T (`zoneCorrespond`) |
| Sous-zones comprises dans les chiffres | **fait** | `zones_synthese` n'est plus récursive (migration 0050) ; chiffres lus de `zone_biens`. B |
| Dessiner / retoucher une zone | **fait** | T (`trace.test.ts`, `contour.test.ts`) ; à l'écran : à vérifier par vous |
| Zones sur la carte | **fait** | C ; à l'écran : à vérifier par vous |
| Filtre « Zone » de la carte | **corrigé en recette** | Il restait un second chemin « par l'arbre » (`zonesContenues`, fondé sur `parent_id`). Retiré : une zone dessinée surligne sa surface, une rue ne garde que ses propres biens. T |
| Filtre de zone gardé sur l'appareil | **fait** | Une zone gardée devenue inconnue est oubliée. C |
| Résumé du point touché (« Zones : A, B » ou hors de toute zone) | **fait** | C |
| Message « Placer les N biens » | **fait** | Il précise que ces biens ne sont dans aucune zone. C |
| Rues d'une zone (« Rues traversées ») | **fait** | `zone_rues` : 406 rues pour une zone de l'essai de volume, 32 ms. B |
| « Rangée dans » et ancêtres | **fait** (remplacé) | « Dans : … » déduit des biens. T (`deduireImbrication`) |
| Tuiles, biens par statut, biens connus, notes | **fait** | C |
| Modifier une zone : nom, commune, notes | **fait** | C |
| Retirer une zone ; refus si la rue a des biens | **fait** | La règle « zone qui contient des zones » a disparu avec l'arbre ; celle de la rue avec des biens est gardée dans `zones_verifier`. C |
| Onglets de la fiche | **fait** | Vue d'ensemble, Rues, Notes. **Écart accepté** avec la maquette (règle 2 de la phase H) |
| Fiche d'une rue | **fait** | `/zones/:id` d'une rue ; **corrigé en recette** : le renvoi « Ce secteur n'est pas encore une zone dessinée » et la page de conversion sont retirés. C |
| Créer une rue à la main (mode terrain) | **fait** | C |
| Rue du bien, « Zones : A, B » | **fait** | C |
| Entrée « Zones » de la navigation, favoris, récents, ⌘K | **fait** | T (`navigation.test.ts`) |
| Redirections `/plus/prospection/zones…` | **fait** | T (`redirections.test.ts`) |

### Campagnes, terrain, pige

| Ligne de l'inventaire | État | Preuve et remarque |
| --- | --- | --- |
| Choix de la zone d'une campagne | **fait** | Zones dessinées + « Dessiner une nouvelle zone sur la carte… ». C |
| Nom de campagne proposé | **fait** | T (`nomPropose`) |
| Colonne Zone de la liste des campagnes | **fait** | C |
| Lien « zone X » de la fiche campagne, avertissement | **corrigé en recette** | Une zone « à reprendre » ne renvoyait plus à une page de reprise : le texte dit désormais de redessiner la zone sur la carte, et seul un contour à valider reste « à reprendre » (plus de secteur ni de quartier). T (`zone-campagne.test.ts`) |
| Rues d'une campagne de porte-à-porte (`ruesDeLaZone`) | **corrigé en recette** | La branche « secteur et quartier » (descente de l'arbre) est retirée. T |
| Portes hors de la zone de la campagne | **fait** | T |
| Mode terrain | **fait** | C |
| Contact créé depuis une porte | **fait** | C |
| Pige : champ de zone, titre, lien | **fait** | C |
| Annonce de pige déjà rattachée à une ancienne zone | **fait** | La migration 0050 garde (en zone archivée « à valider ») toute zone référencée : aucune annonce ne perd son lien. B (code SQL ; sur le test, les deux zones archivées ne l'étaient pas, elles ont été supprimées) |
| Bilans de campagne, campagne d'origine | **fait** | Aucune de ces fonctions ne lit `zones`. B |
| Portes frappées | **fait** | `activites.zone_id` garde la rue de la porte. C |

### Base de données, outils et documents

| Ligne de l'inventaire | État | Preuve et remarque |
| --- | --- | --- |
| Types `secteur`, `quartier` ; `parent_id` ; arbre vérifié | **fait** | Migration 0050 appliquée sur le TEST : `parent_id` n'existe plus, les types `secteur` et `quartier` sont refusés. B |
| `zones_synthese()` | **fait** | Réécrite sans récursion ; 191 ms avec 650 zones et 30 000 biens. B |
| `zone_rue_biens`, `biens.zone_id`, `rue_de_l_adresse`, `biens_rattacher_rue` | **fait** | 600 rues nées de 600 adresses différentes. B |
| `carte_biens()` | **fait** | Même forme. B |
| Aperçu en direct `zone_apercu` | **fait** | 949 ms sur 30 000 biens et 50 zones : voir section 6. B |
| `vider_donnees_test()` | **fait** | Inchangée. C |
| Table `zone_biens` hors de l'export | **fait** | `TABLES_NON_EXPORTEES`. T |
| Export complet : `contour` dans `zones` | **fait** | La colonne fait partie de la table exportée. T |
| Sauvegarde et restauration chiffrées | **à vérifier par vous** | Voir « Sauvegardes » en section 8 : une sauvegarde faite **avant** la migration 0050 ne se restaure pas après, et inversement. |
| Tests de sécurité | **fait** | Section 7. B |
| Tests de cas fixes `zones-contours.sql` | **fait** | Mis à jour (plus de parent). Une version réduite a été jouée en base : tous les cas rejoués sont « OK ». B |
| Tests qui créent secteurs et quartiers | **corrigé en recette** | `indicateurs-v3.sql`, `zones-fictives-oullins.sql`, `donnees-fictives.ts` réécrits sans `parent_id`. `indicateurs-v3.sql` **n'a pas été rejoué** (il faut une base de la recette) : à lancer à la prochaine recette de version. |
| Mesures de volume (50 zones, 30 000 biens) | **fait** | `supabase/tests/mesures-zones-i7.sql`, section 6. B |
| Documents | **fait** | `donnees.md`, `nouvelle-interface.md`, `guide-utilisateur.md`, `CLAUDE.md`, `zones-dessinees.md`, `avancement-zones.md`. `design.md` et la page « Composants de l'interface » ne mentionnent ni secteur ni quartier de zone : rien à changer. |
| Maquettes r02, r03, r04 | **fait** | Déplacées dans `docs/maquettes/archives/`, avec une ligne dans le README. |

### Fonctions nouvelles de la phase I

| Fonction | État | Preuve et remarque |
| --- | --- | --- |
| Tracer, fermer, retoucher, abandonner | **fait** | T ; à l'écran : à vérifier par vous |
| Décompte en direct et chevauchements | **fait** | `zone_apercu`. B |
| Nommer et enregistrer la zone | **fait** | C |
| Reprise des secteurs et quartiers | **retirée** | La reprise a servi (aucune zone à reprendre sur le réel) ; la page, les propositions de contour et le bandeau « N zones sur M à convertir » sont supprimés avec leurs tests (environ 1 170 lignes de code et 810 de tests). |
| Bandeau « N biens sans position… » | **fait** | C |
| Sélecteur Aucune / Communes / Quartiers / IRIS | **fait** | T |
| Libellés fixes des unités | **fait** | T (`decoupages.test.ts`) |
| Tuile « Habitants (estimés) », « Repères INSEE » | **fait** | T |
| « Voir la zone sur les IRIS » | **fait** | C |
| « ≈ N habitants » dans la fenêtre de campagne | **fait** | C |

## 3. La cohérence des chiffres

Jeu d'essai : **30 000 biens fictifs** (70 % placés à la main, 10 % en position approximative « centre de la commune », 20 % sans position), **50 zones dessinées** rectangulaires (une grille de 10 × 5) qui se chevauchent. Pour **10 de ces zones**, trois nombres de biens ont été comparés :

1. celui de `zones_synthese()` (c'est ce que lisent la liste et la fiche) ;
2. le nombre de lignes de `zone_biens` pour la zone (ce que la carte reconnaît) ;
3. un décompte **indépendant**, par bornes (longitude et latitude entre les bords du rectangle, bords compris, sans les biens archivés ni les biens en position approximative).

**Résultat : 0 écart sur 10 zones.** Le script (`supabase/tests/mesures-zones-i7.sql`) s'arrête sur une ligne « ÉCART » nommant la zone s'il y en avait un.

Ce qui n'est **pas** comparé ici : le nombre affiché par l'écran lui-même (carte, liste, fiche). La carte compte côté navigateur avec `pointDansContour` ; ses cas fixes sont les mêmes que ceux du SQL (`contour.test.ts` et `zones-contours.sql`). La comparaison à l'écran sur les 10 zones du jeu d'Oullins est à faire par vous (section 10).

## 4. La couche des découpages

- **Aucune interaction** : l'élément Leaflet de chaque forme est `interactive: false`, dans un volet à part dont `pointer-events` vaut `none` (`couche-decoupages.ts`). C
- **Aucun libellé qui se recouvre** : les libellés se placent à l'angle haut-gauche, avec un niveau de détail qui suit le zoom, et on n'en garde jamais deux qui se recouvrent ; les noms de zones se masquent s'ils recouvrent un libellé. T (`decoupages.test.ts`)
- **Aucun appel réseau vers un service tiers** : les fichiers viennent du site lui-même (`public/donnees-territoire/`, chargés par `chargement-decoupages.ts`). Le seul appel externe de la carte, avant comme après, est le service d'adresses qui place un bien (`adresses.ts`) et les tuiles du fond de carte. C
- **Taille des fichiers** : `communes.geojson` 150 Ko, `iris.geojson` 415 Ko, `chiffres.json` 12 Ko, `index.json` 0,2 Ko, soit **582 Ko** au total (rien n'est chargé tant que la couche n'est pas choisie).
- **Rendu** : lisibilité des libellés, absence de gêne pour le tracé : à vérifier par vous.

## 5. La non-régression

| Fonction | Vérifié | Preuve |
| --- | --- | --- |
| Rues nées des adresses | oui | 30 000 biens sur 600 adresses donnent 600 rues, sans parent ni type autre que `rue`. B |
| Mode terrain | code et tests | Seule la liste des rues d'une campagne a changé (`ruesDeLaZone`). T |
| Pige | code | Le champ « Secteur » propose les zones dessinées et garde la rue déjà choisie. C |
| Portes frappées | code et tests | `activites.zone_id` = la rue de la porte ; règle des portes déjà frappées écrite et testée. T |
| Bilans de campagne | base | `campagnes_bilan` ne lit pas `zones`. B |
| Recherche ⌘K | tests | L'entrée « Zones » de « Aller à » ne change pas (`navigation.test.ts` passe) ; la recherche ne lit pas la table `zones`. T, C |
| Liens d'agenda | tests | Le flux d'agenda et ses tests ne dépendent pas des zones. T |
| Anciennes adresses | tests et code | `/plus/prospection/zones…` → `/zones…` (testé) ; **`/zones/reprise` → `/zones`** (ajouté à cette étape, route de redirection de `App.tsx`, non couvert par un test). T, C |
| Export complet | tests | `zone_biens` hors de l'export, `contour` dans `zones`. T |

## 6. Les mesures

Sur le projet de test de Supabase (hébergé, pas une base locale : les temps ne se comparent pas strictement à ceux de la recette de la phase H), avec 30 000 biens, dont 21 000 placés à la main, 3 000 en position approximative et 6 000 sans position, 600 rues et 50 zones. Un essai chacun, annulé à la fin.

| Mesure | Résultat |
| --- | --- |
| Insertion de 30 000 biens (sans zone) | 14,1 s |
| Création des 50 zones, appartenance calculée (total) | 3,0 s (60 ms par zone) |
| Lignes de `zone_biens` | 36 634 |
| Recalcul après modification d'un contour | 98 ms |
| Recalcul après déplacement d'un bien | 5,3 ms |
| `carte_biens()` (un seul retour, tous les points) | 297 ms |
| `zones_synthese()` (650 rues et zones) | 191 ms |
| `zone_rues` d'une zone (406 rues) | 32 ms |
| `zone_apercu` d'un tracé (le décompte en direct) | 949 ms |

**Comparaison avec la phase H.** La recette de la phase H mesurait `zones_synthese` à 15 ms et `carte_biens` à 35 ms avec 5 200 biens, et à 2 et 1 ms avec 20 biens. Ce n'est **pas comparable** : ici 30 000 biens, 650 zones, et une base hébergée. Ce qu'on peut retenir : rien ne dépasse la seconde côté base, mais **`zone_apercu` à 949 ms est le plus lent** : le décompte en direct du tracé le rappelle à chaque modification du contour, et sur une très grande base il pourrait se sentir (il y a 30 000 biens ici, dont 21 000 placés). **À décider** en section 9.

**Non mesuré** : le temps de chargement de la carte à l'écran avec 30 000 biens et 50 zones (le navigateur remplace, avec le regroupement des points, ce que la base ne dit pas). À mesurer par vous ou à la recette finale.

## 7. La sécurité

- **Test de sécurité des tables** (`supabase/tests/securite-acces.sql`, tel quel, sur le projet de test) : **35 tables sur 35 « OK »**, dont `zones` (3 règles) et `zone_biens` (1 règle). Réserve : les tables étaient vides, donc le test dit « OK (table vide) » pour `zones` et `zone_biens`. Il n'a pas pu éprouver des lignes réelles : à refaire sur une base avec des lignes (le jeu d'Oullins).
- **`zone_biens` en lecture seule** : une seule règle (`select`, au propriétaire), seul le droit `select` accordé à `authenticated`, aucun droit pour `anon`. B
- **Test d'écriture** (`supabase/tests/securite-ecriture.sql`) : **non rejoué** à cette étape. Aucune table n'est nouvelle ; `zone_biens` n'est pas écrite par l'application. À rejouer à la recette de version.
- **Alertes de sécurité de Supabase** après la migration : les mêmes trois qu'avant (table de la marque de test sans règle, `vider_donnees_test` exécutable par un compte connecté, protection des mots de passe divulgués désactivée) ; aucune nouvelle.
- **`zones-contours.sql`** : version réduite rejouée, tous les cas « OK ». Le fichier complet du dépôt, mis à jour, **n'a pas été collé en entier** dans l'éditeur ; son contenu repris dans l'essai réduit : cas du type refusé, de la rue qui ne devient pas zone, de la zone qui garde son type, du contour calculé, de l'archivage, de la position approximative, de la synthèse.

## 8. Les écarts corrigés pendant la recette et ce qui reste

**Corrigés** (tous dans cette pull request) :

1. La colonne `parent_id` et ses règles d'arbre (migration 0050, sections précédentes).
2. `zonesContenues` et le filtre « par l'arbre » de la carte.
3. `ruesDeLaZone` : branche de l'arbre retirée.
4. La page « Zones à convertir », le bandeau « N zones sur M à convertir », le renvoi de la fiche « pas encore une zone dessinée » et le paramètre `?reprendre=` de la carte.
5. Le message d'une campagne sur une zone à reprendre, qui renvoyait à une page supprimée.
6. Le jeu fictif d'Oullins : il créait des secteurs et des quartiers (désormais refusés).
7. Trois fichiers de tests SQL qui utilisaient `parent_id`.

**Accepté** :

- **Sauvegardes.** Les sauvegardes chiffrées sont des copies des données seules (`supabase db dump --data-only`) : **une sauvegarde faite avant la migration 0050 ne se restaure pas sur une base migrée** (la colonne `parent_id` n'existe plus), et inversement. À savoir pour l'étape 4.7 : appliquez la migration sur le réel, puis refaites tout de suite une sauvegarde ; ne restaurez pas une ancienne sauvegarde sans l'adapter.
- **Le projet de test s'est vidé** pendant la session (voir section 1) : je n'en connais pas la cause.
- `zones-contours.sql` complet et `indicateurs-v3.sql` non rejoués en entier.

## 9. Ce qui reste à décider

- **La migration 0050 sur le projet réel.** Le réel ne contient aucune zone : la migration n'y supprime rien (aucun secteur ni quartier) et retire seulement la colonne `parent_id` et ses règles. **Dites-moi « go » et je l'applique**, en vous redonnant le résultat ; je ne le fais pas sans votre accord explicite.
- **`zone_apercu` (949 ms à 30 000 biens)** : acceptable pour un usage de tracé ponctuel, mais le décompte en direct pourrait demander de ne pas rappeler la fonction à chaque point posé sur une très grande base. À mesurer à l'écran avant de décider.

## 10. À vérifier vous-même

1. **Une séance au téléphone** : tracer une zone autour d'une rue, créer une campagne de porte-à-porte, noter trois portes en mode terrain, ouvrir le bilan.
2. **Sur le site de test** (une fois la pull request fusionnée) : aucune page ne mentionne plus de quartier ni de secteur à ranger ; la page Zones n'a plus de bandeau « à convertir ».
3. **Trois anciens favoris** de zones ou de campagnes (dont `…#/zones/reprise`, qui doit ouvrir la liste des zones) ouvrent la bonne page.
4. **Les chiffres sur dix zones** : sur le site de test, avec le jeu d'Oullins (« Données fictives » de Réglages, ou `supabase/tests/zones-fictives-oullins.sql`), le nombre de biens d'une zone est le même sur la carte, dans la liste et sur la fiche.
5. **Ajouter un point sur le tracé** (après la pull request « ajout d'un point entre deux sommets ») : sur une zone à quatre points, « Modifier le tracé », glisser la pastille au milieu d'un côté (dont celui qui ferme le tracé) crée un cinquième point et le décompte se met à jour ; double-clic ou double toucher sur un point le retire ; impossible sous trois points ; à la souris et au doigt, la carte ne bouge pas pendant le glissé d'une pastille.
6. **Les cinq règles de la phase H** sur la carte, Zones, la fiche zone, Campagnes et la fenêtre « Nouvelle campagne », au téléphone, à la tablette et sur ordinateur, en clair et en sombre.
7. **La carte avec beaucoup de biens** : fluidité du déplacement et du zoom.
8. **Le chargement de la couche des découpages** : aucune demande vers un autre site dans l'onglet réseau du navigateur.
9. Une fois la migration appliquée sur le réel : **refaire une sauvegarde** (section 8).

## 11. Étape suivante

**4.7 : recette finale et migration d'hébergement** peut commencer.
