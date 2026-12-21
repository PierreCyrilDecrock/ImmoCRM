# Plan de développement : zones dessinées sur la carte (phase I)

Version du 20/12/2026. Maquette : [Prospection par zones dessinées](https://claude.ai/artifact/KgzZ5xx3ue9tu6yLNj3Y1J) (artefact claude.ai, option 1 retenue avec la couche de découpages en simple fond de carte). Avancement : `docs/avancement-zones.md` (créé à l'étape I.0).

## Résumé et principes

La prospection par zones se refait en **8 étapes (phase I, I.0 à I.7)**, une session Claude Code et une pull request chacune, comme la phase H. **Une seule migration de structure (I.1)** et une migration de nettoyage (I.7) ; la reprise des zones existantes (I.3) se fait dans l'application, pas en SQL. Version cible : **4.1.0**. La phase I se place **avant** l'étape 4.7 (recette finale et migration d'hébergement).

Ce que montre la maquette, et ce que la phase I construit :

1. **Une zone se dessine sur la carte.** On pose les sommets, l'application retrouve seule les rues, biens et contacts dedans et les compte en direct. Plus de quartiers ni de secteurs construits rue par rue.
2. **Une seule notion de « zone ».** Plus de types secteur, quartier, rue dans l'interface : les rues restent en coulisse (elles naissent toujours des biens, le mode terrain et la pige s'en servent), mais on ne les range plus. Une zone contenue dans une autre s'indente toute seule.
3. **Les découpages officiels sont un fond de carte.** Communes, quartiers, IRIS : contours, noms, habitants, part de propriétaires, biens et contacts dedans, affichés en permanence. Ils ne se cliquent pas, ne se survolent pas, ne servent pas à accrocher le tracé : ils ne gênent jamais la création d'une zone.
4. **Impacts** : Zones (une seule liste avec miniatures, plus d'onglets Secteurs / Quartiers / Rues seules, plus de « Regrouper des rues »), Fiche zone (carte du tracé, rues calculées, repères INSEE), Campagnes (zone dessinable depuis la fenêtre de création, rues du porte-à-porte déduites du tracé, habitants estimés de la cible).

Les cinq règles de la phase H (`docs/nouvelle-interface.md`) valent toujours : un seul défilement, onglets, une action principale à droite du titre, etc. Trois règles de non-régression s'y ajoutent :

- **Rien ne disparaît de ce qui sert.** Les rues continuent de naître des adresses des biens ; le mode terrain, la pige, les portes frappées et les fiches de rues continuent de fonctionner.
- **Les anciennes adresses restent valides.** `/zones`, `/zones/:id`, `/campagnes/:id` : aucune adresse enregistrée dans un favori ou un rendez-vous d'agenda ne casse.
- **Le téléphone reste le premier écran.** Le tracé se pose au toucher sur téléphone et tablette (cibles de 44 px, barre d'outils fixe en bas), la couche de découpages reste lisible.

### Décisions prises dans ce plan (modifiables)

| Sujet | Choix proposé | Pourquoi |
| --- | --- | --- |
| Stockage d'une zone | Colonne `contour` (GeoJSON, un seul polygone, longitude / latitude) sur la table `zones`, nouveau type `zone` | Une zone garde son propre contour : si un découpage officiel change, vos zones ne bougent pas. |
| Calcul de l'appartenance | Fonction SQL « point dans un contour » **sans extension PostGIS**, et table tenue par la base `zone_biens` (zone, bien), recalculée par déclencheurs quand un contour ou une position change | Peu de dépendances ; les totaux de la base et ceux de l'écran restent identiques. PostGIS seulement si un besoin réel apparaît : s'arrêter et demander. |
| Les rues | Les lignes `zones` de type `rue` restent, cachées de la liste Zones. Une rue est « dans » une zone si au moins un de ses biens placés est dans le contour | Le mode terrain, la pige et les portes frappées gardent leur rue. |
| Biens sans position | Ils ne peuvent entrer dans aucune zone dessinée ; la page Zones le dit et renvoie vers « Placer les biens » | Une zone dessinée est géographique. |
| Un bien dans plusieurs zones | **Autorisé** (voir « La décision ouverte », en fin de document) | Supprime la hiérarchie fixe. |
| Reprise des zones existantes | Chaque secteur et quartier actuel devient une zone **en place** (même identifiant : les campagnes suivent). Contour proposé = enveloppe des biens placés de la zone, élargie de 30 m, **à valider à l'œil**, jamais appliqué sans vous. Moins de 3 biens placés : « à tracer » | Une conversion automatique n'est pas fiable ; l'identifiant conservé évite de casser les campagnes. |
| Campagne rattachée à une rue | Une zone est créée à partir de la rue (même méthode, à valider) et la campagne y est reportée ; si la rue a moins de 3 biens placés, la campagne reste sur la rue, affichée « Rue … » | Aucune campagne n'est perdue. |
| Données des découpages | Fichiers statiques dans `public/donnees-territoire/`, simplifiés, chargés seulement quand la couche est affichée ; aucune donnée INSEE en base ; contours des communes et des IRIS (IGN) et chiffres de l'INSEE | Lecture seule, hors ligne de la base, aucun appel à un service tiers à l'exécution. |
| Quartiers | Pas de fichier national de l'INSEE : les quartiers viennent des données ouvertes de la commune ou de la métropole, s'il y en a | La maquette dit « quartiers INSEE » par simplification. Sans source, la couche se limite à Communes et IRIS. |
| Numérotation | Phase I, étapes I.0 à I.7 ; suivi dans `docs/avancement-zones.md` | Même méthode que la phase H. |

## Inventaire : de la fonction actuelle à l'écran cible

| Fonction actuelle | Où aujourd'hui | Après la phase I | Étape |
| --- | --- | --- | --- |
| Créer un quartier ou un secteur (type, nom) | Zones → « Nouvelle zone » | « Nouvelle zone » ouvre la carte en mode tracé | I.2, I.4 |
| Regrouper des rues / des quartiers | Zones → « Regrouper des rues », deux fenêtres | **Supprimé** : l'appartenance est calculée | I.4 |
| Onglets Secteurs, Quartiers, Rues seules | Zones | **Supprimés** : une liste unique avec miniatures ; l'imbrication se déduit des contours | I.4 |
| Rues « sans zone » | Onglet Rues seules | **Disparaît** (une rue n'est plus rangée) ; les biens sans position sont signalés | I.4 |
| Filtre « Zone » de la carte | Carte, liste déroulante | Même filtre : la zone se surligne, les points hors zone s'estompent | I.2 |
| Zones sur la carte | Absentes | Contours pointillés colorés avec leur nom | I.2 |
| Dessiner / retoucher une zone | Absent | Outil de tracé sur la carte ; « Modifier le tracé » sur la fiche | I.2, I.4 |
| Rues d'une zone | Liste tenue à la main (fiche zone) | « Rues traversées », calculées | I.4 |
| « Rangée dans » (secteur) | Fiche zone | « Dans : … » déduit des contours | I.4 |
| Tuiles de la fiche zone, biens par statut, biens connus, notes | Fiche zone | **Restent** | I.4 |
| Fiche d'une rue (biens par numéro) | `/zones/:id` d'une rue | **Reste**, atteinte depuis la fiche zone, le bien, la campagne | I.4 |
| Choix de la zone d'une campagne | Liste de zones déjà construites | Liste + « Dessiner une nouvelle zone sur la carte » ; compte des rues, biens, contacts, habitants estimés | I.5 |
| Rues d'une campagne de porte-à-porte | Rues de la zone rangées à la main | Rues dont un bien est dans le contour | I.5 |
| Mode terrain, pige, bilans de campagne, portes frappées | Prospection | **Restent** | I.5 |
| Découpages communes, quartiers, IRIS | Absents | Sélecteur de couches sur la carte, fond non interactif | I.6 |
| Habitants et part de propriétaires d'une zone | Absents | Tuile et bloc « Repères INSEE » sur la fiche zone ; estimation dans la fenêtre de campagne | I.6 |
| Zones existantes (secteurs, quartiers) | Table `zones` | Reprises en zones dessinées, une par une | I.3 |

## Plan par étapes

1. **I.0** Référence : documents, maquette copiée dans le dépôt, décisions, état des lieux des données. Aucun code.
2. **I.1** Base de données : contour, appartenance calculée, synthèses. Migration 0048.
3. **I.2** Carte : l'outil de tracé et les zones en contour. Logique géométrique pure et testée.
4. **I.3** Reprise des zones existantes : proposer un contour, le valider ou le retoucher, convertir en place.
5. **I.4** Zones et Fiche zone : liste unique, miniatures, fiche avec carte ; suppression des onglets et du regroupement.
6. **I.5** Campagnes : zone dessinable depuis la fenêtre, rues déduites.
7. **I.6** Couche des découpages officiels : données, sélecteur, libellés permanents, repères INSEE.
8. **I.7** Nettoyage de la base, recette, version 4.1.0. Ensuite seulement : l'étape 4.7.

I.1 et I.2 peuvent se faire dans un autre ordre ; I.3 suppose I.1 et I.2 ; I.4 et I.5 supposent I.3 fusionnée **et** la reprise faite sur le projet réel ; I.6 est indépendante de I.3 à I.5 (elle peut passer avant I.4 si les chiffres INSEE pressent).

## Les prompts, étape par étape

Même mode d'emploi que `docs/plan-developpement-design.md` : une nouvelle session Claude Code par étape, le prompt collé tel quel, les vérifications « À tester » faites, puis la pull request fusionnée avant l'étape suivante. Règles communes à toutes les étapes, reprises de `CLAUDE.md` :

- aucune donnée réelle dans le dépôt public (contours de zones réels compris : ils vivent dans la base, jamais dans un fichier du dépôt) ; données fictives pour les tests ;
- jamais de clé d'administration ; sur Supabase, la procédure de `.claude/skills/supabase/SKILL.md` : projet de test librement, **projet réel seulement après mon accord explicite, redonné à chaque fois**, sans lire le contenu des fiches ;
- logique dans des fonctions pures testées (`nom.test.ts` à côté du fichier), accès aux données par `src/lib/donnees.ts`, composants réutilisés de `docs/design.md`, couleurs par leur nom ;
- une migration appliquée ne se modifie pas : toute correction est un nouveau fichier numéroté.

### I.0 — Référence de la phase I

```text
Lis CLAUDE.md, docs/plan-developpement-zones.md (déposé par moi dans docs/, sinon arrête-toi et demande-le-moi), docs/nouvelle-interface.md, docs/plan-developpement-design.md (étape H.14), docs/donnees.md (section sur les zones) et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — I.0 Référence de la phase I (aucun code applicatif, aucune migration)
La prospection par zones dessinées est montrée dans l'artefact claude.ai « Prospection par zones dessinées » (https://claude.ai/artifact/KgzZ5xx3ue9tu6yLNj3Y1J). Sa source est le fichier docs/maquettes/zones-dessinees.html, que je dépose dans le dépôt avant cette session ; si le fichier est absent, arrête-toi et demande-le-moi.
- Écris docs/zones-dessinees.md, la référence de toute la phase I :
  - les règles (zone unique, contour propre à chaque zone, découpages officiels en fond non interactif, rues en coulisse) et les trois règles de non-régression de docs/plan-developpement-zones.md ;
  - l'inventaire complet (fonction actuelle → écran cible → étape), repris du plan et complété par ta lecture de src/pages (Zones, FicheZone, CarteProspection, Campagnes, FicheCampagne, Terrain, Pige, FicheAnnonce, ModifierBien), src/features/zones, src/features/carte, src/features/campagnes et supabase/migrations 0039 à 0042 : toute fonction ou tout lien vers une zone que tu trouves et qui manque y est ajouté avec sa place ;
  - le modèle de données cible : colonne contour (GeoJSON, longitude puis latitude), type zone, table zone_biens tenue par la base, fonctions SQL, ce qui devient de parent_id et des types secteur et quartier ; la règle de membership aux bords (un point exactement sur le contour) écrite une fois, pour le SQL et pour TypeScript ;
  - l'adaptation au téléphone et à la tablette du tracé et de la couche de découpages ;
  - ce qu'on ne construit pas : sélection ou survol des découpages, accrochage du tracé, zones multi-polygones, trous dans une zone.
- Copie la maquette telle quelle dans docs/maquettes/ et mentionne dans docs/maquettes/README.md que les écrans r02, r03 et r04 sont remplacés par elle pour la phase I (laisse r02 à r05 en place : ils décrivent l'état actuel jusqu'à I.7).
- État des lieux sur le projet de TEST uniquement, avec le connecteur Supabase : nombre de zones par type, de biens placés et non placés, de campagnes par type de zone, et pour chaque secteur ou quartier le nombre de biens placés. Pour le projet RÉEL, ne lis rien : écris-moi la requête SQL en lecture qui ne renvoie que des nombres, je la lancerai moi-même et te donnerai les résultats.
- Vérifie les sources des données de la couche I.6 : contours des IRIS et des communes (jeux de données IGN sur data.gouv.fr), chiffres de population et de logement par IRIS (base infracommunale de l'INSEE), et pour les quartiers les données ouvertes de ma commune ou de ma métropole. Pour chacune : adresse du jeu de données, millésime le plus récent, licence exacte lue sur la fiche du jeu de données (pas de mémoire), taille approximative, obligation de mention. Si une licence n'autorise pas la redistribution dans un dépôt public, dis-le. Écris le résultat dans docs/zones-dessinees.md, section « Données de la couche des découpages ».
- Crée docs/avancement-zones.md (tableau des étapes I.0 à I.7, même forme que docs/avancement-design.md) et ajoute docs/plan-developpement-zones.md, docs/zones-dessinees.md, docs/avancement-zones.md à la liste des documents de CLAUDE.md, avec une ligne dans la procédure de fin d'étape : pour la phase I, l'avancement est docs/avancement-zones.md.
- Termine par la liste des décisions du plan à confirmer par moi (celles du tableau « Décisions prises dans ce plan » et la décision ouverte sur un bien dans plusieurs zones), avec ta recommandation pour chacune.

À TESTER
- docs/zones-dessinees.md se lit seul : un lecteur sait quoi construire à chaque étape sans ouvrir la maquette.
- Chaque page et chaque fonction qui touche aux zones apparaît dans l'inventaire avec une étape.
- Les licences des sources de données sont citées d'après leur fiche, avec le lien.

ÉTAPE SUIVANTE
I.1 : la base de données (contour et appartenance calculée).

Applique la procédure de fin d'étape.
```

### I.1 — Base de données : contour et appartenance calculée

```text
Lis CLAUDE.md, docs/zones-dessinees.md, docs/plan-developpement-zones.md, docs/donnees.md, .claude/skills/supabase/SKILL.md, supabase/migrations/0039_zones.sql, 0040_campagnes.sql, 0041_carte_secteur.sql et docs/avancement-zones.md avant de commencer.

ÉTAPE EN COURS — I.1 Contour et appartenance calculée (migration 0048)
Objectif : une zone peut avoir un contour, et la base sait en permanence quels biens sont dedans. Rien ne change encore à l'écran : l'ancien fonctionnement (rues, quartiers, secteurs) continue de marcher pendant tout le temps de la reprise.
- Migration supabase/migrations/0048_zones_dessinees.sql, dans le style de 0039 (en-tête qui liste les points, commentaires en français, droits explicites) :
  1. Table zones : nouveau type « zone » (élargis la contrainte zones_type_connu à secteur, quartier, rue, zone) ; colonne contour (jsonb, GeoJSON Polygon, un seul anneau fermé de longitude puis latitude, au moins 4 positions dont la dernière égale la première, valeurs plausibles) ; colonne contour_a_valider (booléen, faux par défaut). Une zone de type « zone » n'a pas de zone parente. Le déclencheur zones_verifier autorise le passage d'un secteur ou d'un quartier au type « zone » (il détache alors ses rues enfants : leur parent_id devient vide) et refuse tout contour mal formé, avec un message en français.
  2. Fonction point_dans_contour(latitude, longitude, contour) : pure, immutable, en SQL ou plpgsql, sans extension. Règle des bords écrite dans docs/zones-dessinees.md.
  3. Table zone_biens (user_id, zone_id, bien_id) avec les règles d'accès par ligne de toutes les tables (lecture seule pour le compte, écrite uniquement par les fonctions de la base) ; clés étrangères composites comme les autres tables ; index.
  4. Fonctions recalculer_zone(p_zone) et recalculer_bien(p_bien) et leurs déclencheurs : à la création ou modification du contour d'une zone, à son archivage ; à la création d'un bien, au changement de sa position ou de son archivage. Un bien sans position n'est dans aucune zone.
  5. zones_synthese : pour une zone de type « zone », biens par statut, contacts liés, dernière action, mandats et ventes se lisent par zone_biens ; pour les types rue, secteur et quartier, comportement inchangé (mêmes colonnes en sortie).
  6. Fonction zone_rues(p_zone) : les rues dont au moins un bien placé est dans la zone, avec leur nombre de biens dans la zone.
  7. vider_donnees_test vide aussi zone_biens.
- Si tu penses qu'une extension (PostGIS) est nécessaire, vérifie avec list_extensions et arrête-toi pour me le dire : ce n'est pas le choix du plan.
- Applique sur le projet de TEST, vérifie (list_tables, get_advisors, supabase/tests/securite-acces.sql et securite-ecriture.sql mis à jour pour zone_biens), régénère les types dans src/lib/types-base.ts, déclare zone_biens dans TABLES de src/lib/donnees.ts (non écrite), mets à jour docs/donnees.md.
- Nouveau fichier supabase/tests/zones-contours.sql : des cas fixes avec leurs résultats attendus (point dedans, dehors, sur un sommet, sur une arête, polygone concave, deux zones qui se chevauchent, bien sans position, bien archivé, zone archivée). Ces cas serviront aussi aux tests TypeScript de l'étape I.2 : écris-les dans docs/zones-dessinees.md sous forme de tableau.
- N'applique rien sur le projet RÉEL : demande-moi mon accord quand l'étape est validée sur le test.
- Côté application : seulement les types et les valeurs de zones.ts qui connaissent le type « zone » sans le montrer encore ; aucun écran ne change ; l'interface actuelle fonctionne comme avant (tests existants verts).

À TESTER
- Sur le test : créer une zone avec un contour autour de biens fictifs : zone_biens se remplit ; déplacer un bien hors du contour : il en sort ; archiver la zone : zone_biens est vide pour elle.
- Deux contours qui se chevauchent : un bien est dans les deux.
- zones_synthese d'une zone dessinée donne les mêmes nombres que mon décompte à la main ; celle d'un quartier existant est inchangée.
- Les tests de sécurité et le test zones-contours.sql affichent « OK » partout.

ÉTAPE SUIVANTE
I.2 : l'outil de tracé sur la carte.

Applique la procédure de fin d'étape (migration : dis dans la réponse ce qui a été appliqué et sur quel projet).
```

### I.2 — Carte : l'outil de tracé et les zones en contour

```text
Lis CLAUDE.md, docs/zones-dessinees.md, docs/plan-developpement-zones.md, docs/maquettes/zones-dessinees.html (écran Carte, variante « Option 1 retenue »), docs/design.md, src/pages/CarteProspection.tsx, src/features/carte/ et src/features/zones/zones.ts, puis docs/avancement-zones.md avant de commencer.

ÉTAPE EN COURS — I.2 Carte : tracer une zone
Objectif : dessiner une zone directement sur la carte du secteur, voir le décompte en direct, l'enregistrer. Aucune migration.
- Logique pure dans src/features/zones/contour.ts, testée dans contour.test.ts avec les cas de docs/zones-dessinees.md (les mêmes que supabase/tests/zones-contours.sql, mêmes résultats) :
  - validerContour : au moins 3 sommets distincts, aucun croisement des côtés, surface non nulle, coordonnées plausibles ; messages en français ;
  - pointDansContour (même règle des bords que la fonction SQL) et contenuDuContour(contour, points de la carte) : biens, contacts, rues dedans, à partir des données déjà chargées par carte_biens ; le résultat doit rejoindre celui de zones_synthese ;
  - biensCommuns(contour, autres zones) : les chevauchements, pour l'avertissement ;
  - conversion entre la forme du tracé (liste de positions) et le GeoJSON de la colonne contour.
- Page Carte : bouton « Dessiner une zone » (action principale de la page, règle 4). Mode tracé : on pose les sommets au clic ou au toucher, on ferme en touchant le premier sommet ou par « Terminer », « Annuler un point », glisser un sommet pour retoucher, « Abandonner ». Décompte en direct (rues, biens, contacts) pendant le tracé. Avertissement non bloquant quand le tracé chevauche une zone (« Chevauche X : 12 biens en commun ») ; refus clair d'un tracé qui se croise. Nom de la zone obligatoire, puis « Enregistrer la zone » : création d'une zone de type « zone » par src/lib/donnees.ts. Retouche d'un tracé fermé : pastille au milieu de chaque côté, à glisser pour créer un sommet là où on la lâche ; double-clic ou double toucher sur un sommet pour le retirer (trois sommets au minimum, 500 au plus). Pas d'accrochage, pas de bibliothèque de dessin : le composant est maison, au-dessus de Leaflet déjà chargé en différé.
- Les zones existantes dessinées s'affichent en contour pointillé de couleur avec leur nom ; le filtre « Zone » surligne la surface et estompe les points hors zone. Les zones pas encore reprises (secteurs, quartiers sans contour) n'apparaissent pas sur la carte.
- Ouverture en mode retouche d'une zone existante : /carte?tracer=<id de la zone> (utilisée plus tard par « Modifier le tracé »).
- Téléphone et tablette : barre d'outils fixe en bas (Annuler un point, Terminer, Abandonner), boutons de 44 px, la carte se déplace au glisser et se trace au toucher ; un seul défilement.
- Biens sans position : le message actuel (« Placer les N biens ») reste ; il précise que ces biens ne peuvent entrer dans aucune zone.
- Mets à jour docs/zones-dessinees.md et docs/avancement-zones.md.

À TESTER
- Tracer un quadrilatère autour de six biens fictifs : le décompte affiche 6 biens avant l'enregistrement et la zone enregistrée en compte 6 (zones_synthese).
- Un tracé en « 8 » est refusé avec un message clair.
- Un tracé qui chevauche une zone existante l'affiche sans bloquer.
- Au téléphone : poser cinq points, annuler le dernier, terminer, enregistrer.

ÉTAPE SUIVANTE
I.3 : la reprise des zones existantes.

Applique la procédure de fin d'étape.
```

### I.3 — Reprise des zones existantes

```text
Lis CLAUDE.md, docs/zones-dessinees.md (décision « Reprise des zones existantes » et état des lieux de l'étape I.0), docs/plan-developpement-zones.md, src/features/zones/, src/pages/Zones.tsx et docs/avancement-zones.md avant de commencer.

ÉTAPE EN COURS — I.3 Reprendre les secteurs et quartiers existants
Objectif : transformer chaque secteur et chaque quartier actuel en zone dessinée, sans jamais rien appliquer sans ma validation, et sans casser les campagnes. Aucune migration.
- Logique pure dans src/features/zones/reprise.ts, testée dans reprise.test.ts :
  - enveloppeConvexe(points) puis elargir(contour, mètres) : contour proposé = enveloppe des biens placés de la zone (les biens de ses rues et, pour un secteur, de ses quartiers), élargie de 30 m ; moins de 3 biens placés, ou biens alignés : aucune proposition, la zone est « à tracer » ;
  - planDeReprise(zones, biens, campagnes) : pour chaque secteur et quartier sa proposition ; pour chaque campagne rattachée à une rue, la zone à créer à partir de cette rue (même méthode, « Rue X ») ; les campagnes d'une rue de moins de 3 biens placés restent sur la rue.
- Page « Zones à reprendre » sur /zones/reprise, annoncée par un bandeau sur la page Zones tant qu'il en reste (« 5 zones sur 7 à reprendre »). Pour chaque zone : sa proposition sur la carte avec le décompte ; trois actions : « Valider » (la zone passe au type « zone » avec son contour, en conservant son identifiant, son nom, ses notes : les campagnes la suivent ; ses rues enfants sont détachées), « Retoucher » (ouvre l'outil de tracé de l'étape I.2 sur la proposition), « Plus tard ». Les zones « à tracer » ouvrent l'outil de tracé vide, nom prérempli.
- Un secteur et ses quartiers se reprennent ensemble, le secteur en premier ; l'inclusion entre zones se déduira des contours, la hiérarchie d'avant n'est pas conservée.
- La conversion utilise une seule fonction de src/features/zones/zones.ts qui change le type et écrit le contour (la base vérifie, voir I.1) ; en cas d'erreur à mi-chemin, rien n'est à moitié converti et le message est en français.
- Compte dans docs/zones-dessinees.md combien de campagnes, de contacts et d'activités de porte-à-porte référencent des zones converties, et vérifie qu'aucune ne perd son lien (les portes frappées gardent leur rue).
- Tant que la reprise n'est pas terminée, l'ancien écran Zones fonctionne comme avant : tu ne retires rien dans cette étape.
- Sur le projet réel, je ferai la reprise moi-même dans l'application après fusion, avec mon accord pour la migration 0048 déjà donné ; tu ne lis aucune fiche réelle.

À TESTER
- Sur des zones fictives : un quartier de 6 biens fictifs reçoit une proposition qui les contient tous ; un quartier de 2 biens est « à tracer ».
- Valider un secteur et ses quartiers : la liste ne les propose plus, une campagne qui y était rattachée affiche toujours la même zone (même nom, mêmes chiffres à quelques biens près).
- « Retoucher » ouvre le tracé sur la proposition ; « Plus tard » ne change rien.

ÉTAPE SUIVANTE
I.4 : Zones et Fiche zone. Ne la lance qu'une fois toutes mes zones reprises sur le projet réel.

Applique la procédure de fin d'étape.
```

### I.4 — Zones et Fiche zone

```text
Lis CLAUDE.md, docs/zones-dessinees.md, docs/plan-developpement-zones.md, docs/maquettes/zones-dessinees.html (écrans Zones et Fiche zone, variante « Option 1 retenue »), docs/design.md, src/pages/Zones.tsx, src/pages/FicheZone.tsx, src/features/zones/ et docs/avancement-zones.md avant de commencer.

ÉTAPE EN COURS — I.4 Zones et Fiche zone
Objectif : une seule liste de zones, une fiche avec carte, et la fin du regroupement manuel. Aucune migration.
- Zones : « Nouvelle zone sur la carte » en action principale (ouvre le tracé de la carte) ; recherche par nom de zone ou de rue ; une liste unique, sans onglets : miniature du contour, nom, sous-titre (« Tracé à la main · 18 rues · dans Rennes centre »), Biens, Mandats, Ventes, Dernière action (« à reprendre » après 30 jours). L'imbrication est déduite : une zone dont tous les biens placés sont dans une autre, strictement plus grande, s'indente sous elle (fonction pure testée dans zones.ts ; l'inclusion se calcule à partir de zone_biens, pas des contours). La miniature est un dessin SVG du contour sur un fond simple, sans charger de fond de carte. Bandeau « N biens sans position ne sont dans aucune zone : Placer les biens ».
- Fiche zone : fil d'Ariane, nom, sous-titre ; actions « Nouvelle campagne ici » (principale), « Modifier le tracé » (ouvre /carte?tracer=<id>), menu « … » (Archiver). Tuiles (Biens connus, Mandats, Contacts, Depuis la dernière action) ; carte Leaflet chargée en différé avec le contour et les biens ; « Rues traversées » (zone_rues, paginées) qui renvoient vers la fiche de la rue ; Biens par situation ; Biens connus ; Notes. « Dans : … » déduit.
- Fiche d'une rue : elle garde sa page à /zones/:id (les liens des biens, des campagnes et du mode terrain l'utilisent) avec les mêmes informations qu'aujourd'hui, sans fil vers Zones comme liste de rues.
- Supprime FenetreRegrouper, FenetreChoixRegroupement, les onglets Secteurs / Quartiers / Rues seules, la création d'un quartier ou d'un secteur, « Rangée dans » et la liste de rues tenue à la main, ainsi que leurs tests devenus sans objet ; adapte zones.ts et liste-zones.ts (arbre construit à la main → déduction) et leurs tests. Rien d'autre ne disparaît : relis l'inventaire de docs/zones-dessinees.md ligne par ligne.
- Les anciennes adresses restent valides : /zones, /zones/:id ; les liens du mode terrain, de la pige, des biens, de la recherche ⌘K continuent d'ouvrir la bonne page. Vérifie par un test sur la fonction qui fabrique ces liens.
- Mets à jour docs/zones-dessinees.md, docs/nouvelle-interface.md (lignes de l'inventaire de la phase H qui concernent Zones), docs/avancement-zones.md.

À TESTER
- Zones montre une seule liste avec miniatures ; « Thabor » (fictif) est indenté sous « Rennes centre ».
- Ouvrir une fiche zone : les chiffres sont ceux de la carte ; « Modifier le tracé » ouvre la carte sur le contour.
- Ouvrir une rue depuis « Rues traversées » puis revenir.
- Au téléphone : la liste devient des lignes avec miniature, la fiche se lit sans défilement de côté.

ÉTAPE SUIVANTE
I.5 : Campagnes.

Applique la procédure de fin d'étape.
```

### I.5 — Campagnes

```text
Lis CLAUDE.md, docs/zones-dessinees.md, docs/plan-developpement-zones.md, docs/maquettes/zones-dessinees.html (écran Campagnes, variante « Option 1 retenue »), docs/design.md, src/pages/Campagnes.tsx, src/pages/FicheCampagne.tsx, src/pages/Terrain.tsx, src/features/campagnes/ et docs/avancement-zones.md avant de commencer.

ÉTAPE EN COURS — I.5 Campagnes sur zones dessinées
Objectif : une campagne reste liée à une seule zone ; la zone se choisit ou se dessine depuis la création, et les rues du porte-à-porte viennent du contour. Aucune migration.
- Liste des campagnes : la colonne Zone montre la miniature et le nom de la zone avec « 18 rues · 41 biens » ; le reste du tableau est inchangé (type, effort, contacts, retour, estimations · mandats ; onglets En cours et Terminées).
- Fenêtre « Nouvelle campagne » : la zone se choisit dans la liste, ou « Dessiner une nouvelle zone sur la carte… » qui ouvre le tracé de l'étape I.2 puis revient à cette fenêtre avec la zone enregistrée déjà choisie (réutilise le paramètre de zone initiale existant ; le brouillon de la fenêtre est gardé le temps du détour). Après le choix, un encadré dit ce que la campagne vise : « 18 rues à parcourir » pour un porte-à-porte, « 41 biens et 13 contacts » pour un boitage ou des appels. Le nom proposé suit le type et la zone, comme aujourd'hui. L'estimation des habitants viendra à l'étape I.6.
- Porte-à-porte : l'onglet Rues de la fiche campagne et le choix de la rue du mode terrain listent les rues de zone_rues (une rue dont au moins un bien placé est dans le contour). Si le contour change en cours de campagne, la liste suit ; les portes déjà frappées restent comptées dans la campagne (elles gardent leur rue), même si la rue sort du contour : écris cette règle dans docs/zones-dessinees.md et teste-la dans campagnes.test.ts.
- Une campagne dont la zone est archivée ou encore « à reprendre » s'affiche avec son nom de zone et un avertissement clair, sans bloquer la consultation du bilan.
- Reprise de l'étape I.3 : les campagnes encore rattachées à une rue (moins de 3 biens placés) affichent « Rue X » comme zone et restent utilisables.
- Aucune régression : la pige (liée à une campagne de type pige), le rattachement d'un contact à une campagne, le mode terrain « Annuler la porte N », le bilan de campagne restent identiques. Relis les usages de zone_id dans src/features/campagnes, src/pages/Terrain.tsx, FicheAnnonce.tsx et Pige.tsx.
- Mets à jour docs/zones-dessinees.md et docs/avancement-zones.md.

À TESTER
- Créer une campagne de porte-à-porte en dessinant la zone depuis la fenêtre : l'onglet Rues liste les rues dedans.
- Noter 5 portes en mode terrain, agrandir la zone : les 5 portes restent comptées.
- Une campagne de boitage sur une zone reprise affiche les mêmes chiffres qu'avant la reprise.

ÉTAPE SUIVANTE
I.6 : la couche des découpages officiels.

Applique la procédure de fin d'étape.
```

### I.6 — Couche des découpages officiels

```text
Lis CLAUDE.md, docs/zones-dessinees.md (section « Données de la couche des découpages », écrite à l'étape I.0), docs/plan-developpement-zones.md, docs/maquettes/zones-dessinees.html (écran Carte : sélecteur « Découpages INSEE », fiche zone : « Repères INSEE »), src/features/carte/, src/pages/CarteProspection.tsx, public/ et docs/avancement-zones.md avant de commencer.

ÉTAPE EN COURS — I.6 Couche des découpages officiels (aucune migration, aucune donnée en base)
Objectif : afficher en permanence, sur la carte, les limites des communes, quartiers et IRIS avec leurs chiffres, sans jamais gêner le tracé d'une zone.
- Données. Avant tout code, relis la licence de chaque jeu de données sur sa fiche (celle notée en I.0) : si l'une interdit la redistribution dans un dépôt public ou n'est pas claire, arrête-toi et dis-le-moi. Demande-moi pour quelles communes ou quels départements préparer les fichiers, et quelle source de quartiers utiliser (données ouvertes de ma commune ou de ma métropole) ; sans source de quartiers, la couche n'offre que Communes et IRIS et tu me le dis.
  - Un script documenté, scripts/donnees-territoire/, que je lance à la main (jamais en CI, jamais à l'exécution du site) : il lit les fichiers téléchargés (contours IGN des communes et des IRIS, base infracommunale INSEE population et logement, fichier de quartiers), simplifie les contours (tolérance de quelques mètres), joint les chiffres par code IRIS et écrit dans public/donnees-territoire/ : un fichier GeoJSON par couche et un fichier des chiffres (population, part des résidences principales occupées par leur propriétaire, millésime). Les noms exacts des colonnes se lisent dans la documentation de chaque fichier. Parties pures du script testées.
  - public/donnees-territoire/LISEZ-MOI.md : source, millésime, licence, date de téléchargement, transformations, mention à afficher. Aucune donnée personnelle, rien qui vienne de mes fiches. Budget : chaque fichier assez léger pour ne se charger qu'à l'affichage de la couche (donne leur taille dans la réponse ; si l'ensemble dépasse 5 Mo, propose un découpage par département).
- Carte : sélecteur « Aucune / Communes / Quartiers / IRIS », choix gardé sur l'appareil, couche des quartiers (ou des communes à défaut) affichée au premier lancement. Les unités sont **un fond de carte** : teinte légère, contour (pointillé pour les IRIS), et un libellé fixe dans l'angle haut-gauche de chaque unité : nom, habitants, part de propriétaires, nombre de biens et de contacts dedans (comptés sur les points de la carte par une fonction pure testée). **Aucune interaction** : ni survol, ni clic, ni toucher, ni info-bulle, ni sélection, ni accrochage du tracé ; les couches Leaflet sont non interactives (les événements passent au travers) pour que le tracé de zone, les points de biens et la carte se comportent exactement comme sans couche. Les libellés s'adaptent au niveau de zoom (jamais de texte qui se recouvre : au zoom faible seuls les noms, au zoom élevé tous les chiffres). Mention de la source dans l'attribution de la carte. Le fichier se charge à la demande, avec un message simple s'il échoue.
- Les noms de vos zones sont masqués quand une couche est affichée si cela les fait se recouvrir ; leurs contours pointillés restent visibles.
- Fiche zone : tuile « Habitants (estimés) » et bloc « Repères INSEE » : les IRIS touchés avec leur part dans la zone, leur code et leur part de propriétaires, le rappel « La zone ne dépend pas de ces découpages ». Part d'un IRIS dans la zone = part de sa surface dans le contour, estimée par échantillonnage (fonction pure testée, résultat arrondi à 10 habitants près, dit « estimé »). Bouton « Voir la zone sur les IRIS » : ouvre la carte, couche IRIS, filtre sur la zone.
- Fenêtre de campagne (I.5) : ajoute « ≈ 3 280 habitants » à l'encadré de la zone choisie.
- Rien de cette couche n'est écrit en base ; si un découpage officiel change, les zones ne bougent pas.
- Mets à jour docs/zones-dessinees.md, docs/design.md si un composant est ajouté, docs/avancement-zones.md.

À TESTER
- Choisir IRIS, puis Quartiers, puis Aucune : les limites, noms et chiffres apparaissent et disparaissent sans gêner la carte.
- Avec une couche affichée, dessiner une zone en posant des points sur les unités : chaque point se pose exactement où je touche, rien ne se sélectionne.
- Zoomer et dézoomer : les libellés ne se chevauchent jamais.
- La fiche d'une zone dessinée sur trois IRIS liste ces IRIS et donne un total d'habitants estimé raisonnable.
- La mention de la source est visible sur la carte ; le fichier public/donnees-territoire/LISEZ-MOI.md est complet.

ÉTAPE SUIVANTE
I.7 : nettoyage, recette et version 4.1.0.

Applique la procédure de fin d'étape.
```

### I.7 — Nettoyage, recette et version 4.1.0

```text
Lis CLAUDE.md, docs/zones-dessinees.md, docs/plan-developpement-zones.md, docs/recette-nouvelle-interface.md (pour la méthode), docs/guide-utilisateur.md, .claude/skills/supabase/SKILL.md et docs/avancement-zones.md avant de commencer.

ÉTAPE EN COURS — I.7 Nettoyage, recette de la phase I, version 4.1.0
1. Vérifie sur le projet de test, puis demande-moi de vérifier sur le réel avec une requête qui ne renvoie que des nombres, qu'il ne reste plus aucune zone de type secteur ni quartier. S'il en reste, arrête-toi et dis-moi lesquelles reprendre (étape I.3).
2. Migration de nettoyage supabase/migrations/0050_zones_nettoyage.sql : types autorisés réduits à « zone » et « rue », colonne parent_id retirée (avec ses contraintes, index et déclencheurs d'arbre) ; zones_synthese ne garde que les deux types ; mêmes règles que I.1 (test d'abord, types régénérés, tests de sécurité, docs/donnees.md). Applique sur le projet de test. N'applique sur le projet RÉEL qu'avec mon accord explicite, après la recette.
3. Code mort retiré : tout ce qui construisait ou lisait l'arbre secteur, quartier, rue, ses constantes, ses tests, les anciennes maquettes r02 à r04 devenues fausses (déplacées en docs/maquettes/archives/ avec une ligne dans le README) ; relis docs/design.md et la page Composants.
4. Écris docs/recette-zones-dessinees.md sur le modèle de docs/recette-nouvelle-interface.md :
   - l'inventaire de docs/zones-dessinees.md, ligne par ligne (fait, écart corrigé, ou écart accepté avec sa raison) ;
   - la non-régression : rues nées des adresses, mode terrain, pige, portes frappées, bilans de campagne, recherche ⌘K, liens d'agenda, anciennes adresses ;
   - la cohérence des chiffres : pour 10 zones fictives, les nombres de l'écran (carte, liste, fiche) sont identiques à ceux de zones_synthese et à un décompte indépendant ;
   - la couche des découpages : aucune interaction, aucun libellé qui se recouvre, aucun appel réseau vers un service tiers, taille des fichiers ;
   - les cinq règles de la phase H sur les écrans modifiés, aux trois tailles, clair et sombre ;
   - les mesures : chargement de la carte avec 30 000 biens dont beaucoup placés et 50 zones, temps de recalcul de zone_biens après modification d'un contour ou déplacement d'un bien, comparés à la recette de la phase H ;
   - le test de sécurité des nouvelles tables et le test zones-contours.sql.
5. Réécris la partie « zones » de docs/guide-utilisateur.md (dessiner une zone, lire la couche des découpages, créer une campagne depuis une zone) ; mets à jour docs/nouvelle-interface.md, docs/donnees.md, CLAUDE.md.
6. Version 4.1.0 dans package.json. Indique que l'étape 4.7 (recette finale et migration d'hébergement) peut commencer.

À TESTER
- Une séance de prospection au téléphone : tracer une zone autour d'une rue, créer une campagne de porte-à-porte, noter trois portes en mode terrain, ouvrir le bilan.
- Sur le site de test : la migration 0050 passe ; aucune page ne mentionne plus de quartier ni de secteur à ranger.
- Trois anciens favoris de zones ou de campagnes ouvrent la bonne page.

ÉTAPE SUIVANTE
4.7 : recette finale et migration d'hébergement.

Applique la procédure de fin d'étape.
```

## Recette finale et suites

La phase I est acquise quand I.7 est fusionnée et que ces vérifications, faites par vous sur le site publié, passent toutes :

- [ ] Chaque ligne de l'inventaire est cochée dans `docs/recette-zones-dessinees.md`.
- [ ] Une zone tracée sur le téléphone donne le même nombre de biens sur la carte, dans la liste et sur la fiche.
- [ ] Toutes les zones reprises du projet réel ont un contour validé par vos soins ; aucun secteur ni quartier ne subsiste.
- [ ] Une campagne de porte-à-porte créée en dessinant sa zone, trois portes notées en mode terrain, bilan juste.
- [ ] La couche des découpages s'affiche sans jamais gêner le tracé, avec la source visible.
- [ ] L'export complet des données (Réglages, Données) contient les contours des zones.

Idées vues dans la maquette et **non construites** dans cette phase, chacune à décider plus tard comme une étape à part : zone formée de plusieurs polygones, trous dans une zone, partir d'un découpage officiel comme tracé de départ (écarté à la demande de Pierre-Cyril car il demandait une sélection sur la couche), accrochage du tracé aux contours (écarté pour la même raison), « Découper » une unité officielle.

## La décision ouverte : un bien dans plusieurs zones ?

Avec des tracés libres, deux zones peuvent se chevaucher, ou l'une contenir l'autre. La question : un même bien peut-il compter dans plusieurs zones ?

**Valeur par défaut proposée : oui, c'est autorisé.** C'est la valeur sur laquelle le plan est écrit.

- **Pourquoi** : c'est ce qui permet « Thabor dans Rennes centre » sans hiérarchie fixe, et ce qui rend le tracé libre. Interdire le chevauchement obligerait à retoucher une zone voisine à chaque tracé.
- **Conséquences à connaître** : les totaux de deux zones qui se chevauchent ne s'additionnent pas (un bien est compté dans chacune) ; un bien lit « Zones : Thabor, Rennes centre » dans son résumé ; une campagne sur une grande zone et une autre sur une petite zone incluse visent en partie les mêmes biens. La carte avertit à l'enregistrement (« Chevauche X : 12 biens en commun ») sans bloquer, et la liste indente une zone incluse dans une autre.
- **Ce qui ne change pas** : la fiche d'un bien, le tableau de bord et les bilans de campagne comptent des **biens** et des **portes**, jamais des zones, donc aucun double comptage ne fausse ces chiffres.

**Variante « non »** (chevauchement interdit) : l'enregistrement refuse un tracé qui recoupe une zone, avec le message « Ce tracé chevauche X : retouchez-le ou retouchez X ». Cela impose un seul niveau de zone (plus d'imbrication), simplifie les totaux, mais rend difficile la reprise de vos secteurs et quartiers actuels, qui s'emboîtent. À choisir avant I.1, car la contrainte se vérifierait dans la migration.

À vous de trancher ; sans réponse de votre part, l'étape I.0 appliquera « oui ».
