# ImmoCRM — Avancement des zones dessinées (phase I)

Ce tableau suit les 8 étapes du [plan de développement des zones dessinées](plan-developpement-zones.md), d'après la maquette « Prospection par zones dessinées » ([maquettes/zones-dessinees.html](maquettes/zones-dessinees.html)). La référence de la phase est [zones-dessinees.md](zones-dessinees.md). Il est mis à jour à la fin de chaque étape I, à la place de [avancement.md](avancement.md) et de [avancement-design.md](avancement-design.md).

États possibles : **à faire**, **en cours**, **terminée**, **annulée**. Une étape est « terminée » quand sa pull request est ouverte ; elle n'est acquise qu'une fois vos vérifications faites et la pull request fusionnée dans `main`.

## Résumé

| Partie | Étapes | Terminées | État |
| --- | --- | --- | --- |
| Référence | I.0 | 1 sur 1 | terminée |
| Base et carte | I.1 et I.2 | 2 sur 2 | terminée |
| Reprise | I.3 | 1 sur 1 | terminée |
| Écrans | I.4 et I.5 | 2 sur 2 | terminée |
| Découpages officiels | I.6 | 1 sur 1 | terminée |
| Nettoyage et recette | I.7 | 1 sur 1 | terminée |

La phase I se place avant l'étape 4.7 (recette finale et migration d'hébergement). Version cible : 4.1.0. Ordre : I.1 avant I.2 (I.2 enregistre une zone et suppose la migration 0048) ; I.3 après I.1 et I.2 ; I.4 et I.5 après I.3 fusionnée **et** la reprise faite sur le projet réel ; I.6 est indépendante de I.3 à I.5.

## Étapes

| Étape | Intitulé | Écrans de la maquette | État | Date | Pull request | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| I.0 | Référence de la phase I | Tous (copiés dans `docs/maquettes/`) | terminée | 20/12/2026 | [#118](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/118) | Référence [zones-dessinees.md](zones-dessinees.md) : règles, inventaire complété, modèle de données (contour, `zone_biens`, règle des bords et 18 cas fixes), écrans cibles, téléphone et tablette, ce qu'on ne construit pas, sources de données et licences ; maquette copiée ; état des lieux du projet de test ; requête de lecture pour le projet réel ; 10 écarts du plan relevés. Aucune migration, aucun code. |
| I.1 | Base de données : contour et appartenance calculée | — | terminée | 20/12/2026 | [#120](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/120) | Migration `0048_zones_dessinees` appliquée sur le projet de TEST (puis sur le réel, constaté le 22/12/2026) : type `zone`, `contour`, `contour_a_valider`, `point_dans_contour`, `contour_valide`, `zone_biens` (lecture seule) et ses déclencheurs, `zones_synthese`, `zone_rues`, `zone_apercu`. Test `supabase/tests/zones-contours.sql`. Aucun écran modifié. D11 appliquée par la migration `0049_zones_position_approximative` (même situation). |
| I.2 | Carte : l'outil de tracé et les zones en contour | Carte | terminée | 20/12/2026 | [#122](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/122) | Aucune migration. `contour.ts` et `trace.ts` (purs, 54 tests dont les cas fixes du SQL), bouton « Dessiner une zone », mode tracé au-dessus de Leaflet (sommets au clic ou au toucher, fermeture, glisser un sommet, annuler, abandonner), décompte en direct (contacts par `zone_apercu`), avertissement de chevauchement, refus d'un tracé qui se croise, enregistrement, retouche par `/carte?tracer=<id>`, zones en contour pointillé, filtre Zone qui surligne et estompe, barre d'outils au téléphone. Détail et écarts dans [zones-dessinees.md](zones-dessinees.md). |
| I.3 | Reprise des zones existantes | — | terminée | 20/12/2026 | [#123](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/123) | Aucune migration. `reprise.ts` (enveloppe convexe, élargissement de 30 m, plan de reprise, vignette ; 34 tests), `convertirEnZone` et `creerZoneDepuisRue` dans `zones.ts` (une écriture, ou retour en arrière), page `/zones/reprise` (Valider, Retoucher, Plus tard, « à tracer »), bandeau « N zones sur M à convertir », tracé de la carte ouvert sur la proposition (`/carte?reprendre=`), minimum pour les zones converties (rues de `zone_rues` pour le mode terrain et les campagnes, fiche zone). Décompte des références sur un jeu fictif du projet de test : aucun lien perdu. La reprise réelle reste à faire par vous dans l'application. |
| I.4 | Zones et Fiche zone | Zones, Fiche zone | terminée | 20/12/2026 | [#128](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/128) | Aucune migration. Une seule liste de zones dessinées avec miniatures SVG, imbrication déduite de `zone_biens` (`deduireImbrication`), recherche par zone ou rue, bandeau des biens sans position ; fiche avec carte Leaflet en différé, « Rues traversées », biens par situation, « Dans : … » déduit ; fiche d'une rue gardée à `/zones/:id` ; « Nouvelle zone sur la carte » ouvre le tracé ; regroupement, onglets, création de secteur ou quartier et « Rangée dans » supprimés ; `cheminZone` testée. Détail dans [zones-dessinees.md](zones-dessinees.md). |
| I.5 | Campagnes | Campagnes | terminée | 20/12/2026 | [#129](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/129) | Aucune migration. Colonne Zone (miniature, nom, « 18 rues · 41 biens ») ; fenêtre « Nouvelle campagne » : zones dessinées + « Dessiner une nouvelle zone sur la carte… » (brouillon gardé, retour avec la zone choisie), encadré « 18 rues à parcourir » ou « 41 biens et 13 contacts » ; rues du porte-à-porte et du mode terrain lues dans `zone_rues`, y compris pour une zone archivée ; avertissement zone archivée ou à reprendre ; règle des portes déjà frappées écrite et testée. Pas d'estimation d'habitants (I.6). Détail dans [zones-dessinees.md](zones-dessinees.md). |
| I.6 | Couche des découpages officiels | Carte, Fiche zone | terminée | 20/12/2026 | [#130](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/130) | Aucune migration, rien en base. Données de la Métropole de Lyon ajoutées dans `public/donnees-territoire/` (578 Ko au total) par la pull request [#131](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/131) ; script `scripts/donnees-territoire/preparer.ts` à relancer à la main pour les mettre à jour (guide dans son LISEZ-MOI). Territoire : Métropole de Lyon entière, communes et IRIS (« Grande Échelle »), pas de quartiers (aucune source). Chiffres INSEE : licence non nommée, donc seulement deux chiffres calculés par IRIS publiés, jamais le fichier brut. Couche : fond sans interaction (volets non interactifs), libellés à l'angle haut-gauche selon le zoom sans recouvrement, noms de zones masqués s'ils recouvrent un libellé, mention de la source dans l'attribution, choix gardé sur l'appareil. Fiche zone : tuile « Habitants (estimés) », bloc « Repères INSEE » (échantillonnage, arrondi à 10), « Voir la zone sur les IRIS » ; encadré de la campagne : « ≈ N habitants ». **Écart** : les contacts ne figurent pas dans les points de la carte (`carte_biens`) ; les libellés donnent les biens, pas les contacts. |
| I.7 | Nettoyage, recette, version 4.1.0 | Tous | terminée | 21/12/2026 | [#132](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/132) | Migration `0050_zones_nettoyage` appliquée sur le projet de test, puis sur le projet réel le 22/12/2026 avec votre accord : types réduits à `rue` et `zone`, `parent_id` retiré, `zones_verifier` et `zones_synthese` réécrits ; secteurs et quartiers archivés supprimés (ou gardés en zone archivée « à valider » s'ils sont référencés). Réel : aucune zone, donc rien à reprendre. Code mort retiré (reprise, arbre, `zonesContenues`) ; `/zones/reprise` renvoie à `/zones` ; maquettes r02 à r04 archivées ; tests SQL sans `parent_id` ; mesures `mesures-zones-i7.sql`. Recette dans [recette-zones-dessinees.md](recette-zones-dessinees.md) : 0 écart sur 10 zones à 30 000 biens ; **pas de vérification à l'écran** (à faire par vous). Version 4.1.0. |
| I.8 | Carte du secteur en deux onglets | Carte | terminée | 21/12/2026 | [#133](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/133) | Aucune migration. Onglet **Prospection** (panneau à gauche, carte pleine hauteur, outils flottants) et onglet **Données et statistiques** (couches communes et IRIS, indicateur de coloration, clic, détail à droite, « Créer une zone depuis ce contour »), d'après la maquette [maquettes/carte-deux-onglets.html](maquettes/carte-deux-onglets.html). Parcelles cadastrales : extension conçue, source **non ajoutée** (proposition dans [carte-deux-onglets.md](carte-deux-onglets.md)). Les biens restent cliquables sur l'onglet Prospection (écart avec la maquette, voir le document). |
| I.9 | Ajouter un point sur le tracé | Carte | terminée | 22/12/2026 | [#136](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/136) | Aucune migration. `insererSommet`, `supprimerSommet`, `milieuxDesCotes` (purs, testés) ; pastilles au milieu des côtés (glisser = nouveau sommet), double-clic sur un sommet = le retirer, trois sommets au minimum. |
| I.10 | Jeux de données à tester sur la carte | Carte (Données et statistiques) | terminée | 22/12/2026 | [#137](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/137) | Aucune migration, rien en base. Rubrique « Jeux de données à ajouter » (cases, choix gardé sur l'appareil, chargement à la demande) : ventes DVF (médianes par IRIS), logement Insee (5 indicateurs), DPE par commune, « Mon activité » (calculée sur l'écran), plus la couche « Parcelles cadastrales » d'Oullins. Script `scripts/donnees-couches/preparer.ts` (tests), fichiers dans `public/donnees-couches/` (35 Ko hors parcelles, 1,6 Mo les parcelles d'Oullins). DVF : médianes seulement, aucune vente publiée (conditions d'utilisation). |

## Décisions du plan à confirmer

Recommandations de l'étape I.0 ; sans réponse, la recommandation s'applique. Liste complète dans [zones-dessinees.md](zones-dessinees.md), « Décisions à confirmer ».

| N° | Sujet | État |
| --- | --- | --- |
| D1 à D10 | Tableau « Décisions prises dans ce plan » | **confirmées** (20/12/2026) |
| D5 | Un bien dans plusieurs zones | **confirmée** : autorisé |
| D11 | Biens placés « au centre de la commune » hors de toute zone (ajout I.0) | **confirmée**, appliquée par la migration 0049 (test) |
| D12 | Couleur d'une zone tirée de son identifiant (ajout I.0) | **confirmée** |

## Réponses de l'utilisateur (20/12/2026)

- **Décisions D1 à D12 : toutes confirmées** (« oui pour tout »), D5 et D11 comprises : un bien peut être dans plusieurs zones ; les biens placés au centre de la commune sont hors de toute zone.
- **Projet réel** : la requête d'état des lieux retourne 0 (aucune zone à reprendre).
- **Territoire** : commune principale Oullins (69600), Métropole de Lyon ; extension possible aux communes limitrophes et à d'autres. Sources de la couche I.6 mises à jour dans [zones-dessinees.md](zones-dessinees.md).

## Écarts et décisions

Écarts relevés à l'étape I.0 (20/12/2026), détaillés dans [zones-dessinees.md](zones-dessinees.md), « Écarts et points de vigilance » :

- I.1 avant I.2 ; fonction `zone_apercu` ajoutée à I.1 pour les contacts du décompte en direct ; conversion d'un secteur : ses quartiers sont détachés aussi.
- **Traité en I.7** : les secteurs et quartiers *écartés* de la reprise (« Ne pas reprendre », archivés) sont traités par la migration 0050 (suppression, ou conversion en zone archivée « à valider » s'ils sont référencés) avant la réduction des types.
- I.3 doit inclure le minimum pour que les zones converties restent visibles et que leurs campagnes gardent leurs rues avant I.4 et I.5.
- La reprise se dit « à convertir » (« à reprendre » reste réservé à l'action vieille de 30 jours).
- Fiche zone : trois onglets (règle 2 de la phase H), contenu de la maquette.
- Copie de la maquette : le prénom de l'utilisateur dans la colonne de navigation est remplacé par « Alex » (même retouche qu'à l'étape H.0, dépôt public). Rien d'autre n'a changé.
