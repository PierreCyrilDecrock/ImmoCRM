# Zones dessinées : la référence de la phase I

Version du 20/12/2026 (étape I.0). Ce document est la référence de toutes les étapes I.1 à I.7 : chacune le lit avant de commencer. Il se lit seul : il dit **quoi construire à chaque étape** (règles, inventaire, modèle de données, écrans, adresses, téléphone, ce qu'on ne construit pas) sans qu'il faille ouvrir la maquette.

Sources : le [plan de la phase I](plan-developpement-zones.md) ; la maquette « Prospection par zones dessinées » ([artefact claude.ai](https://claude.ai/artifact/KgzZ5xx3ue9tu6yLNj3Y1J), source copiée dans [maquettes/zones-dessinees.html](maquettes/zones-dessinees.html), option « Option 1 retenue ») ; la lecture de `src/pages` (Zones, FicheZone, CarteProspection, Campagnes, FicheCampagne, Terrain, Pige, FicheAnnonce, ModifierBien), `src/features/zones`, `src/features/carte`, `src/features/campagnes` et des migrations `0039` à `0042`. Avancement : [avancement-zones.md](avancement-zones.md).

## Les règles

### Les quatre règles de la phase I

1. **Une seule notion de « zone ».** Plus de secteur, de quartier ni de rue rangés à la main. Une zone est une partie de la carte que l'on suit, avec un nom, des notes et un contour. Une zone contenue dans une autre s'indente toute seule dans la liste ; il n'y a pas de hiérarchie enregistrée.
2. **Chaque zone garde son propre contour.** Un contour est un polygone enregistré avec la zone. Si un découpage officiel change, aucune zone ne bouge. Le nom d'une unité de départ n'est pas mémorisé (voir « Ce qu'on ne construit pas »).
3. **Les découpages officiels (communes, quartiers, IRIS) sont un fond de carte non interactif.** Limites, noms, habitants, part de propriétaires, biens et contacts dedans, affichés en permanence si l'utilisateur le demande. Ni survol, ni clic, ni toucher, ni info-bulle, ni sélection, ni accrochage : ils ne gênent jamais le tracé.
4. **Les rues restent en coulisse.** Une rue naît toujours de l'adresse d'un bien (déclencheur `biens_rattacher_rue`, inchangé). Le mode terrain, la pige, les portes frappées et la fiche d'une rue s'en servent ; on ne les range plus nulle part. Une rue est « dans » une zone si **au moins un de ses biens placés est dans le contour**.

### Les trois règles de non-régression

Reprises de [plan-developpement-zones.md](plan-developpement-zones.md).

- **Rien ne disparaît de ce qui sert.** Les rues naissent des adresses des biens ; le mode terrain, la pige, les portes frappées et les fiches de rues continuent de fonctionner.
- **Les anciennes adresses restent valides.** `/zones`, `/zones/:id`, `/campagnes/:id` (et les redirections `/plus/prospection/zones…`) : aucune adresse enregistrée dans un favori ou un rendez-vous d'agenda ne casse.
- **Le téléphone reste le premier écran.** Le tracé se pose au toucher sur téléphone et tablette (cibles de 44 px, barre d'outils fixe en bas), la couche de découpages reste lisible.

Les cinq règles de la phase H ([nouvelle-interface.md](nouvelle-interface.md) : un seul défilement, des onglets, l'action principale à droite du titre…), les règles d'interface 1 à 17 et les quatre règles du cadrage valent toujours.

### Règle de vie privée du dépôt public

Les contours des zones de l'utilisateur sont des **données réelles** (ils dessinent son secteur de prospection) : ils vivent dans la base, **jamais dans un fichier du dépôt**. Les fichiers de `public/donnees-territoire/` (étape I.6) ne contiennent que des découpages officiels publics, rien qui vienne des fiches. Les tests utilisent des contours fictifs (Fauxville).

## Vocabulaire

| Mot | Sens dans la phase I |
| --- | --- |
| Zone | Ligne de `zones` de type `zone` : un nom, un contour, des notes, une commune facultative. |
| Rue | Ligne de `zones` de type `rue` : née d'une adresse, cachée de la liste Zones, jamais dessinée. |
| Contour | Polygone GeoJSON d'une zone, longitude puis latitude (voir « Modèle de données »). |
| Bien placé | Bien actif avec latitude et longitude (`biens.latitude is not null`). |
| Appartenance | Le fait qu'un bien placé soit dans le contour d'une zone ; tenue dans `zone_biens`. |
| Zone « à reprendre » (action) | Pas d'action depuis 30 jours : repère de la liste, inchangé. |
| Zone « à reprendre » (reprise) | Secteur ou quartier d'avant pas encore converti (étape I.3). Les deux sens sont distincts : l'écran dit « à reprendre » pour l'action et « à convertir » pour la reprise (voir « Écarts »). |
| Découpage officiel | Commune, quartier ou IRIS : fond de carte en lecture seule. |

## Inventaire : de la fonction actuelle à l'écran cible

Repris du plan, puis complété par la lecture du code. Les lignes ajoutées à l'étape I.0 portent **(ajout I.0)**. Chaque fonction ou lien vers une zone a une ligne et une étape. Les écrans cités sont décrits dans « Les écrans cibles ».

### Zones et fiche zone

| Fonction actuelle | Où aujourd'hui | Après la phase I | Étape |
| --- | --- | --- | --- |
| Créer un quartier ou un secteur (type, nom, « dans le secteur ») | Zones → « Nouvelle zone » (`FenetreZone`) | « Nouvelle zone sur la carte » ouvre la carte en mode tracé | I.2, I.4 |
| Regrouper des rues / des quartiers | Zones et fiche zone → « Regrouper des rues » (`FenetreChoixRegroupement`, `FenetreRegrouper`) | **Supprimé** : l'appartenance est calculée | I.4 |
| Onglets Secteurs, Quartiers, Rues seules | Zones | **Supprimés** : une liste unique avec miniatures ; l'imbrication se déduit des biens | I.4 |
| Rues « sans zone » | Onglet Rues seules | **Disparaît** (une rue n'est plus rangée) ; les biens sans position sont signalés | I.4 |
| Liste : nom, sous-titre, Biens, Mandats, Ventes, Dernière action (« à reprendre » après 30 jours) | Zones (`liste-zones.ts`, `detailZone`, `derniereActionCourte`) | **Reste**, avec miniature du contour et sous-titre « Tracé à la main · 18 rues · dans Rennes centre » | I.4 |
| Recherche par nom ou commune | Zones | **Reste** (nom de zone ou de rue) | I.4 |
| Sous-zones comprises dans les chiffres (un secteur compte ses quartiers) | `zones_synthese` récursive | **Disparaît** : les chiffres d'une zone viennent de `zone_biens` ; ils ne s'additionnent pas entre zones qui se chevauchent | I.1, I.4 |
| Dessiner / retoucher une zone | Absent | Outil de tracé sur la carte ; « Modifier le tracé » sur la fiche | I.2, I.4 |
| Zones sur la carte | Absentes | Contours pointillés colorés avec leur nom | I.2 |
| Filtre « Zone » de la carte (liste indentée par l'arbre, rues comprises) | Carte, liste déroulante, `zonesContenues` | Même filtre, sur les **zones dessinées** : la zone se surligne, les points hors zone s'estompent. Les zones d'avant la reprise gardent l'ancien calcul (par l'arbre) jusqu'à I.7. **Écart accepté** : on ne filtre plus la carte sur une seule rue (ajout I.0) | I.2 |
| Filtre de zone gardé sur l'appareil | `filtresGardes` | **Reste** ; une zone gardée devenue inconnue est oubliée comme aujourd'hui (l'identifiant d'une zone reprise ne change pas) (ajout I.0) | I.2 |
| Résumé du point touché sur la carte | `ResumePoint` | **Reste**, avec une ligne « Zones : Thabor, Rennes centre » ou « hors de toute zone » (ajout I.0, maquette) | I.2 |
| Message « Placer les N biens » | `MessagePlacement` | **Reste** ; il précise que ces biens ne peuvent entrer dans aucune zone | I.2 |
| Rues d'une zone | Liste tenue à la main (fiche zone) | « Rues traversées », calculées (`zone_rues`), paginées | I.1, I.4 |
| « Rangée dans » (secteur) et ancêtres dans le surtitre | Fiche zone | « Dans : … » déduit des biens | I.4 |
| Tuiles (Biens connus, Mandats, Ventes, Depuis la dernière action), biens par statut, biens connus, notes | Fiche zone | **Restent** ; la tuile « Contacts » s'ajoute (maquette) | I.4 |
| Modifier une zone : nom, commune, notes | Fiche zone → « … » → Modifier (`FenetreZone`) | **Reste** (nom, commune, notes ; plus de type ni de zone parente) (ajout I.0) | I.4 |
| Retirer (archiver) une zone ; refus si elle contient des zones ou des biens | Fiche zone → « … » → Retirer | Une zone dessinée s'archive toujours (ses campagnes gardent son nom avec un avertissement, voir I.5) ; une rue avec biens ne se retire pas, comme aujourd'hui (ajout I.0) | I.4 |
| Onglets de la fiche (La zone en chiffres, Rues, Notes) | Fiche zone, `?onglet=` | **Restent** (règle 2 de la phase H) : Vue d'ensemble (carte, tuiles, biens par situation, repères INSEE), Rues, Notes. Écart accepté avec la maquette, qui n'a pas d'onglets (ajout I.0) | I.4 |
| Fiche d'une rue (biens par numéro) | `/zones/:id` d'une rue | **Reste**, atteinte depuis la fiche zone, le bien, la campagne, le mode terrain ; son surtitre dit « Rue · commune » et les zones qui la contiennent | I.4 |
| Créer une rue à la main | Mode terrain → « Nouvelle rue » (`FenetreZone`, `typeInitial="rue"`) | **Reste** : la fenêtre ne sert plus qu'aux rues (nom, commune) (ajout I.0) | I.4, I.5 |
| Rue du bien, lien sur la fiche et dans Modifier le bien | `LienRueBien` (« Rue X, quartier Y ») | La rue en lien, puis « Zones : A, B » (liens vers les fiches) calculées par `zone_biens` (ajout I.0) | I.4 |
| Entrée « Zones » de la navigation, favoris, « Consultés récemment », ⌘K « Aller à » | `src/lib/navigation.ts`, `etatAvecTitre` | **Restent** ; description de l'entrée mise à jour (« Vos zones dessinées sur la carte ») (ajout I.0) | I.4 |
| Redirections `/plus/prospection/zones…` | `src/lib/redirections.ts` | **Restent** (testées) (ajout I.0) | I.4 |

### Campagnes, terrain, pige

| Fonction actuelle | Où aujourd'hui | Après la phase I | Étape |
| --- | --- | --- | --- |
| Choix de la zone d'une campagne | `FenetreCampagne`, liste de zones déjà construites | Liste de zones dessinées + « Dessiner une nouvelle zone sur la carte… » ; encadré « 18 rues à parcourir » ou « 41 biens et 13 contacts » | I.5 |
| Nom de campagne proposé (type + zone) | `nomPropose` | **Reste** | I.5 |
| Colonne Zone de la liste des campagnes | Campagnes | Miniature, nom, « 18 rues · 41 biens » ; reste du tableau inchangé | I.5 |
| Lien « zone X » dans le surtitre de la fiche campagne | `FicheCampagne` | **Reste** (vers `/zones/:id`) ; avertissement si la zone est archivée ou « à reprendre » (ajout I.0) | I.5 |
| Rues d'une campagne de porte-à-porte | `ruesDeLaZone` (arbre `parent_id`), onglet Rues de la fiche | Rues de `zone_rues` (au moins un bien placé dans le contour). **La fonction pure `ruesDeLaZone` est réécrite** (ajout I.0) | I.5 (avec le minimum en I.3, voir « Écarts ») |
| Portes hors de la zone de la campagne (« Hors de la zone de la campagne ») | `ruesDeLaCampagne`, `horsZone` | **Reste** : les portes déjà frappées restent comptées si la rue sort du contour (règle écrite plus bas) (ajout I.0) | I.5 |
| Mode terrain : rue de la campagne, « autres rues » (toutes les rues), numéro, côté, « Annuler la porte N » | `Terrain.tsx` | **Reste** ; seule la liste des rues de la campagne change | I.5 |
| Contact créé depuis une porte | `ContactExpress` depuis le terrain | **Reste** | I.5 |
| Pige : champ « Secteur » de la fenêtre d'annonce (liste de toutes les zones avec leur type), titre de l'annonce (adresse, sinon nom de zone), lien de zone sur la fiche annonce | `FenetreAnnonce`, `Pige`, `FicheAnnonce`, `LigneAnnonce`, `annonces_pige.zone_id` | **Reste** : le champ propose les zones dessinées (libellé « Zone ») et garde la rue ou l'ancienne zone déjà choisie ; l'adresse ou la zone reste obligatoire (ajout I.0) | I.5 |
| Annonce de pige déjà rattachée à un secteur, un quartier ou une rue | `annonces_pige.zone_id` | Suit la conversion (même identifiant) ; aucune annonce ne perd son lien (ajout I.0) | I.3 |
| Bilans de campagne (`campagnes_bilan`), rattachement d'un contact à une campagne, « campagne d'origine » d'un contact | Fiche campagne, fiche contact | **Restent**, sans lien avec une zone (vérifié : aucune de ces fonctions ne lit `zones`) (ajout I.0) | — |
| Portes frappées (`activites.zone_id` = la rue de la porte, `porte_numero`, `porte_resultat`) | Journal, tableau de bord (Effort) | **Restent** : la porte garde sa rue ; le tableau de bord compte des portes, jamais des zones | I.5 |

### Base de données, outils et documents

| Fonction actuelle | Où aujourd'hui | Après la phase I | Étape |
| --- | --- | --- | --- |
| Types `secteur`, `quartier`, `rue` ; colonne `parent_id` ; arbre vérifié par `zones_verifier` | Migration 0039 | Type `zone` ajouté par la migration 0048 ; types `secteur` et `quartier` et `parent_id` retirés par la migration 0050 | I.1, I.7 |
| `zones_synthese()` récursive | Migration 0039 | Même sortie ; `zone` lue par `zone_biens` | I.1, I.7 |
| `zone_rue_biens(p_zone)` | Migration 0039 | **Reste** | — |
| `biens.zone_id` (la rue), `rue_de_l_adresse`, `biens_rattacher_rue` | Migration 0039 | **Restent** | — |
| `carte_biens()` | Migrations 0041, 0042 | **Reste** (même forme) ; un neuvième élément « position approximative » (D11, migration 0049) | I.1 |
| Aperçu en direct d'un tracé (biens, rues, contacts, chevauchements) | Absent | Fonction `zone_apercu(contour)` (**ajout I.0**, voir « Modèle de données ») | I.1, I.2 |
| `vider_donnees_test()` | Migrations 0039, 0040, 0043, 0044 | Vide aussi `zone_biens` (avant `zones` et `biens`) | I.1 |
| Table `zone_biens` dans l'application | `src/lib/donnees.ts` (`TABLES`) | Déclarée **non écrite** ; **hors de l'export** (table dérivée, `TABLES_NON_EXPORTEES` dans `export-complet.ts`) (ajout I.0) | I.1 |
| Export complet (Réglages, Données) | `export-complet.ts` (`LIBELLES_TABLES`) | La table `zones` exportée porte la colonne `contour` | I.1, I.7 |
| Sauvegarde et restauration chiffrées | `supabase/sauvegarde/*`, workflows | `zone_biens` est dans la sauvegarde (toutes les tables) ; la restauration suspend les déclencheurs et recharge les lignes, donc rien à recalculer ; à vérifier à la recette (ajout I.0) | I.7 |
| Tests de sécurité | `supabase/tests/securite-acces.sql`, `securite-ecriture.sql` | Mis à jour pour `zone_biens` | I.1 |
| Tests de cas fixes | Absents | `supabase/tests/zones-contours.sql` + tests TypeScript, mêmes cas | I.1, I.2 |
| Tests qui créent secteurs et quartiers | `supabase/tests/indicateurs-v3.sql`, `src/features/tableau-de-bord/recette-v3.test.ts` | Réécrits sans `parent_id` à la migration de nettoyage (ajout I.0) | I.7 |
| Mesures de volume | `supabase/tests/mesures-v3.sql`, `biens-fictifs-volume.sql` | Complétés (50 zones, 30 000 biens) (ajout I.0) | I.7 |
| Documents : `donnees.md` (section zones), `nouvelle-interface.md` (lignes Prospection), `design.md`, `guide-utilisateur.md` | `docs/` | Mis à jour à chaque étape concernée | I.1 à I.7 |
| Maquettes r02, r03, r04 (r05 reste valable pour la fiche campagne) | `docs/maquettes/` | Remplacées par `zones-dessinees.html` pour la phase I ; déplacées dans `archives/` | I.0 (mention), I.7 (déplacement) |

### Fonctions nouvelles de la phase I

| Fonction | Écran | Étape |
| --- | --- | --- |
| Tracer, fermer, retoucher, abandonner un contour | Carte | I.2 |
| Décompte en direct (rues, biens, contacts) et chevauchements | Carte, pendant le tracé | I.2 |
| Nommer et enregistrer la zone | Carte | I.2 |
| Reprise des secteurs et quartiers : proposer, valider, retoucher, plus tard, « à tracer » | `/zones/reprise` | I.3 |
| Bandeau « N zones sur M à convertir » | Zones | I.3 |
| Bandeau « N biens sans position ne sont dans aucune zone » | Zones | I.4 |
| Sélecteur « Aucune / Communes / Quartiers / IRIS » | Carte | I.6 |
| Libellés fixes des unités (nom, habitants, part de propriétaires, biens, contacts) | Carte | I.6 |
| Tuile « Habitants (estimés) » et bloc « Repères INSEE » | Fiche zone | I.6 |
| « Voir la zone sur les IRIS » | Fiche zone → Carte | I.6 |
| « ≈ 3 280 habitants » dans la fenêtre de campagne | Nouvelle campagne | I.6 |

## Modèle de données cible

### Table `zones`

- `type` : `secteur`, `quartier`, `rue`, **`zone`** après la migration 0048 ; `zone` et `rue` seuls après la migration 0050 (I.7).
- `contour jsonb` : **GeoJSON `Polygon`**, un seul anneau extérieur, **sans trou**, de positions `[longitude, latitude]` (**longitude d'abord**, comme GeoJSON ; Leaflet attend l'inverse : la conversion est faite en un seul endroit, `contour.ts`). L'anneau est fermé (dernière position égale à la première), au moins 4 positions (3 sommets distincts), au plus 501 (500 sommets), coordonnées à 6 décimales au plus (environ 0,1 m). Forme : `{"type":"Polygon","coordinates":[[[lon,lat],…]]}`. Vide (`null`) pour une rue et pour une zone d'avant la reprise.
- `contour_a_valider boolean not null default false` : vrai quand le contour est une proposition de la reprise pas encore validée (I.3) ; une zone dans cet état n'a **pas** de lignes dans `zone_biens` et n'est pas dessinée sur la carte.
- Une zone de type `zone` n'a **pas** de zone parente (`parent_id` vide) et un contour obligatoire (sauf `contour_a_valider`, où le contour peut exister sans compter).
- `cle` : calculée comme aujourd'hui pour tout type ; l'unicité (`zones_rue_unique`) ne vaut que pour les rues. Deux zones peuvent avoir le même nom (l'écran les distingue par la commune et la miniature).
- `commune` : reste, facultative, proposée au tracé (commune de la majorité des biens dedans).
- `zones_verifier` : accepte le passage d'un secteur ou d'un quartier au type `zone` ; ce passage **détache tous ses enfants directs** (`parent_id` des rues **et des quartiers** de ce parent devient vide : un secteur a des quartiers pour enfants, que le plan ne nomme pas) ; refuse tout contour mal formé avec un message en français (voir « Validité d'un contour »). La règle « une zone qui contient des biens ne change pas de type » ne vise que les rues et reste.
- Couleur d'une zone sur la carte : **non stockée**, tirée de l'identifiant dans une palette de six couleurs (stable quand une autre zone est archivée) (décision D12).

### Table `zone_biens`

`zone_biens (user_id, zone_id, bien_id)`, clé primaire `(zone_id, bien_id)`, clés étrangères composites `(user_id, zone_id)` et `(user_id, bien_id)` comme les autres tables, suppression en cascade, index `(user_id, bien_id)`. Règles d'accès par ligne de toutes les tables : **lecture seule** pour le compte, écriture uniquement par les fonctions de la base (`security definer`, `search_path` vide). Contient une ligne par couple (zone **de type `zone`, active, avec contour validé**) × (bien actif, placé, dans le contour). Jamais écrite par l'application.

### Fonctions SQL

| Fonction | Rôle |
| --- | --- |
| `point_dans_contour(latitude, longitude, contour)` | Pure, `immutable`, sans extension. La règle des bords est écrite plus bas. Renvoie faux si la latitude, la longitude ou le contour est vide. |
| `contour_valide(contour)` | Vérifie la forme et la validité d'un contour (message d'erreur ou rien). Sert au déclencheur. |
| `recalculer_zone(p_zone)` | Efface les lignes de la zone et les recrée. Pré-filtre les biens par le rectangle englobant du contour avant le test exact. |
| `recalculer_bien(p_bien)` | Efface les lignes du bien et les recrée contre toutes les zones actives dessinées du compte (rectangle englobant d'abord). |
| Déclencheurs | `zones` : création ou modification de `contour`, `type`, `contour_a_valider`, archivage ou rétablissement → `recalculer_zone`. `biens` : création, changement de `latitude`, `longitude`, archivage → `recalculer_bien`. Un bien sans position, archivé, ou une zone archivée n'a aucune ligne. |
| `zones_synthese()` | Mêmes colonnes en sortie. Pour une zone de type `zone` : biens par statut, contacts liés, dernière action, mandats, ventes, lus par `zone_biens`. Pour `rue`, `secteur`, `quartier` : inchangé jusqu'à I.7. |
| `zone_rues(p_zone)` | Les rues dont au moins un bien actif placé est dans la zone : id, nom, commune, **biens dans la zone**, biens de la rue. |
| `zone_apercu(p_contour jsonb)` | **Ajout I.0.** Pour un contour pas encore enregistré : biens, rues, contacts et mandats dedans, et les zones qui se chevauchent avec leur nombre de biens en commun. Utilise la même `point_dans_contour` et le même calcul de contacts que `zones_synthese`. |
| `vider_donnees_test()` | Vide aussi `zone_biens`. |

**Pourquoi `zone_apercu`.** `carte_biens()` donne à l'écran les points, les rues et les situations, **mais aucun contact** : l'écran sait compter biens et rues en direct, pas les contacts (propriétaires, vendeurs d'un projet, personnes d'un échange noté, comme `zones_synthese`). Le décompte en direct de la carte affiche donc biens et rues tout de suite (calcul local) et les contacts après une courte pause (appel de `zone_apercu`, au plus un toutes les 300 ms). Une fois enregistrée, la zone doit donner les mêmes nombres dans `zones_synthese`.

**Recalcul et volume.** Une zone modifiée relit seulement les biens du rectangle englobant (index sur `biens (user_id, latitude, longitude)` où placé) ; un bien déplacé est testé contre les zones actives (une cinquantaine au plus). Objectif mesuré en I.7 : moins d'une seconde pour 30 000 biens.

### Règle d'appartenance aux bords (écrite une fois)

Le contour est traité comme un polygone **plan** en coordonnées (longitude, latitude), sans projection : à l'échelle d'une zone de prospection l'appartenance ne dépend pas de l'échelle des axes. Soit `P = (x, y)` le point (x = longitude, y = latitude) et `(xi, yi) → (xj, yj)` chaque côté de l'anneau, `n` côtés (anneau fermé).

1. **Le contour compte comme dedans.** Un point **sur un sommet ou sur un côté** est **dans** la zone.
2. Sur un côté : `|(xj-xi)·(y-yi) − (yj-yi)·(x-xi)| ≤ 1e-12` **et** `min(xi,xj) ≤ x ≤ max(xi,xj)` **et** `min(yi,yj) ≤ y ≤ max(yi,yj)`. (La tolérance de `1e-12` degré² est la même en SQL et en TypeScript ; elle ne sert qu'à rattraper l'arrondi sur un côté non aligné aux axes.)
3. Sinon, tir de rayon vers la droite : on compte les côtés pour lesquels `(yi > y) ≠ (yj > y)` **et** `x < (xj-xi)·(y-yi)/(yj-yi) + xi` ; le point est dedans si ce nombre est **impair**. La comparaison `yi > y` (strict) traite de la même façon un rayon qui passe exactement par un sommet.
4. Un point sans latitude ou longitude, ou un contour vide ou invalide, n'est dans aucune zone.
5. L'ordre des opérations est celui ci-dessus, en `double precision` partout : le SQL (`point_dans_contour`) et TypeScript (`pointDansContour` dans `contour.ts`) donnent le même résultat. Les deux sont testés par les mêmes cas.

### Validité d'un contour

Refusé, avec un message en français (même fonction de contrôle dans la base, `contour_valide`, et dans `validerContour`) :

| Cas | Message |
| --- | --- |
| Pas un polygone GeoJSON à un seul anneau | « Le tracé n'est pas un contour valide. » |
| Moins de 3 sommets distincts, ou anneau non fermé | « Posez au moins trois points. » |
| Plus de 500 sommets | « Le tracé a trop de points (500 au plus). » |
| Longitude hors de −180 à 180, latitude hors de −90 à 90, ou valeur non numérique | « Un point du tracé est hors de la carte. » |
| Deux côtés non voisins qui se touchent ou se croisent (tracé en « 8 ») | « Le tracé se croise : retouchez-le pour que les côtés ne se coupent pas. » |
| Surface nulle (points alignés) | « Le tracé n'entoure aucune surface. » |

Deux sommets consécutifs égaux sont fusionnés par l'application avant l'envoi. Le sens de l'anneau (horaire ou non) n'a pas d'importance.

### Cas fixes (SQL et TypeScript)

Mêmes entrées, mêmes résultats attendus dans `supabase/tests/zones-contours.sql` (I.1) et `contour.test.ts` (I.2). Les coordonnées sont fictives (points `(x, y)` = longitude, latitude).

**Carré A** : anneau `(0,0) (10,0) (10,10) (0,10) (0,0)`.

| N° | Point | Résultat | Cas |
| --- | --- | --- | --- |
| 1 | (5, 5) | dedans | intérieur |
| 2 | (15, 5) | dehors | extérieur |
| 3 | (0, 0) | dedans | sommet |
| 4 | (10, 10) | dedans | sommet |
| 5 | (5, 0) | dedans | arête horizontale |
| 6 | (10, 5) | dedans | arête verticale |
| 7 | (−0,0000001, 5) | dehors | juste hors de l'arête |
| 8 | (5, 10,0000001) | dehors | juste hors de l'arête |
| 9 | (−5, 10) | dehors | rayon aligné sur un côté, point en dehors |

**Zone en U** : anneau `(0,0) (9,0) (9,9) (6,9) (6,3) (3,3) (3,9) (0,9) (0,0)` (l'encoche `x ∈ ]3 ; 6[`, `y ∈ ]3 ; 9[` est dehors).

| N° | Point | Résultat | Cas |
| --- | --- | --- | --- |
| 10 | (1, 5) | dedans | bras gauche |
| 11 | (7, 5) | dedans | bras droit |
| 12 | (4, 1) | dedans | fond du U |
| 13 | (4, 5) | dehors | dans l'encoche (concave) |
| 14 | (4, 3) | dedans | arête du fond de l'encoche |
| 15 | (3, 6) | dedans | arête verticale de l'encoche |
| 16 | (4, 9) | dehors | rayon passant par des sommets, ouverture de l'encoche |
| 17 | (1, 9) | dedans | arête haute |
| 18 | (4, 9,5) | dehors | au-dessus de l'encoche |

**Validité** : `(0,0) (10,10) (10,0) (0,10) (0,0)` (nœud papillon) refusé ; `(0,0) (5,5) (10,10) (0,0)` (points alignés) refusé ; deux sommets seulement refusé ; sommets valides mais hors de la terre (latitude 95) refusé ; anneau non fermé refusé.

**Deux zones qui se chevauchent** : A = carré ci-dessus ; B = carré `(5,5) (15,5) (15,15) (5,15) (5,5)`.

| Bien | Position | Dans A | Dans B |
| --- | --- | --- | --- |
| b1 | (2, 2) | oui | non |
| b2 | (7, 7) | oui | oui |
| b3 | (12, 12) | non | oui |
| b4 | (20, 20) | non | non |
| b5 | (5, 5) (sommet de B, intérieur de A) | oui | oui |
| b6 | (10, 10) (sommet de A, intérieur de B) | oui | oui |

Totaux attendus : A = 4 biens (b1, b2, b5, b6) ; B = 4 biens (b2, b3, b5, b6) ; biens dans au moins une zone = 5 ; **A + B = 8, mais seulement 5 biens distincts** (les totaux ne s'additionnent pas).

**Cas d'état** (SQL, base de test) : un bien **sans position** n'a aucune ligne ; un bien **archivé** n'en a plus ; un bien **déplacé hors du contour** perd la ligne ; un bien **déplacé dans le contour** la gagne ; une zone **archivée** n'a plus de lignes ; une zone **rétablie** les retrouve ; une zone en `contour_a_valider` n'en a pas ; une zone dont le contour est **retouché** est recalculée.

**Cas d'état en tableau** (écrits en SQL dans `supabase/tests/zones-contours.sql`, étape I.1). Zones A et B ci-dessus, biens b1 à b6 aux positions du tableau précédent (b1 posé avant les zones, les autres après), b7 sans position, b8 archivé à la création.

| Action | Résultat attendu |
| --- | --- |
| Zones A et B créées | A : b1, b2, b5, b6 (4) ; B : b2, b3, b5, b6 (4) ; b4, b7, b8 : aucune ligne ; 5 biens distincts |
| b2 déplacé en (20, 20) | b2 sort des deux zones (0 ligne) |
| b2 replacé en (7, 7) | b2 entre dans les deux (2 lignes) |
| Position de b2 effacée (« à placer ») | b2 sort de toutes les zones |
| b6 archivé, puis rétabli | 0 ligne, puis 2 lignes |
| Contour de B retouché en carré (0, 0)-(3, 3) | B : b1 seulement ; remis : 4 biens |
| B en `contour_a_valider`, puis validée | 0 bien, puis 4 biens |
| A archivée, puis rétablie | A : 0 bien (B garde ses 4), puis 4 biens |
| Zone en U, un bien en (4, 5) puis en (1, 5) | encoche : dehors (0 ligne) ; bras : dedans (1 ligne) |
| Zone supprimée | plus aucune ligne pour elle |
| `zones_synthese` de A et de B | 4 biens chacune, `{"repere": 4}` ; un quartier ancien sans bien reste à 0 |
| `zone_rues(A)` | une rue, 4 biens dans la zone, 7 biens actifs dans la rue |
| `zone_apercu(carré A)` | 4 biens, 1 rue, chevauche B avec 3 biens en commun (b2, b5, b6) |
| Création sans contour, contour croisé, zone dans une autre zone, rue devenue zone, zone qui change de type, contour retouché sans surface | Refusés, avec le message en français de « Validité d'un contour » |
| Un quartier d'un secteur, puis un secteur, passent au type `zone` | Plus de parent ; la rue du quartier et le quartier du secteur sont détachés ; les biens sont calculés |

**Décision D11 (confirmée le 20/12/2026, migration `0049_zones_position_approximative`).** Un bien dont la position est de source `commune` (« au centre de la commune », faute d'adresse précise) est en position approximative : il n'est dans aucune zone, comme un bien sans position. `recalculer_zone`, `recalculer_bien` et `zone_apercu` l'écartent ; les déclencheurs suivent aussi `position_source` ; `carte_biens` ajoute un neuvième élément à chaque point (vrai si la position est approximative), que l'écran lira à l'étape I.2. La migration de nettoyage de l'étape I.7 devient la migration **0050**.

### Ce que deviennent `parent_id`, `secteur` et `quartier`

| Moment | Effet |
| --- | --- |
| Migration 0048 (I.1) | `parent_id`, `secteur` et `quartier` restent : l'ancien écran fonctionne. Un secteur ou un quartier peut passer au type `zone` (ses enfants directs sont détachés). |
| Reprise (I.3) | Chaque secteur et quartier est converti **en place** (même identifiant) : campagnes, annonces de pige et portes gardent leur lien. Les propositions de contour sont toutes calculées **avant** la première conversion (sinon un secteur converti n'aurait plus ses quartiers). |
| Après la reprise réelle | Plus aucune ligne `secteur` ni `quartier` ; les rues sont sans parent. |
| Migration 0050 (I.7) | Types réduits à `zone` et `rue` ; `parent_id` retirée avec ses contraintes, index et déclencheurs d'arbre ; `zones_synthese` ne garde que ces deux types. Précondition vérifiée avant : aucune zone `secteur` ni `quartier` (sinon on s'arrête). |

### Côté application (TypeScript)

- `src/features/zones/contour.ts` (**I.2, faite**), pur, testé (`contour.test.ts`, mêmes 18 cas et mêmes cas de validité et de chevauchement que `supabase/tests/zones-contours.sql`) : `validerContour` (mêmes messages, même ordre de contrôle que `contour_valide`), `validerTrace`, `pointDansContour` (règle des bords ci-dessus), `contenuDuContour(contour, points)` (biens et rues ; un bien en position approximative est écarté, D11), `biensCommuns(contour, autresZones, points)` (zones qui partagent des biens, du plus grand au plus petit), `zonesDessinees` (les zones actives, de type `zone`, au contour validé et lisible), `traceVersContour` et `contourVersTrace` (conversions entre le tracé, positions `[latitude, longitude]` de Leaflet, et le GeoJSON `[longitude, latitude]` ; six décimales, sommets consécutifs égaux fusionnés, anneau fermé), `rangCouleurZone` (D12 : six couleurs `--zone-1` à `--zone-6` de `src/index.css`).
- `src/features/zones/trace.ts` (I.2, pur, testé) : l'état du tracé en cours (poser, annuler un point, déplacer, fermer avec refus d'un tracé qui se croise), les consignes affichées sur la carte et la phrase « Rues touchées ».
- `src/features/carte/tracer-zone.ts` (I.2) : le crochet qui relie le tout à la page (décompte en direct, appel de `zone_apercu` au plus toutes les 300 ms pour les contacts, enregistrement par `creerZoneDessinee` ou, en retouche, `modifierZone`) ; `PanneauTrace.tsx` (colonne de gauche sur ordinateur), `BarreTrace.tsx` (barre d'outils et feuille du bas au téléphone et à la tablette) ; le dessin est dans `CarteSecteur.tsx`, au-dessus de Leaflet, sans bibliothèque de dessin.
- `src/features/zones/reprise.ts` (I.3), pur, testé : `enveloppeConvexe`, `elargir(contour, mètres)` (30 m ; 1° de latitude ≈ 111 320 m, 1° de longitude ≈ 111 320 · cos(latitude) m), `planDeReprise`.
- `src/features/zones/zones.ts` : `TypeZone` gagne `zone`, `libelleTypeZone('zone')` = « Zone », l'arbre traite une zone comme une racine, `deduireImbrication` (I.4, pur, testé).
- `lecture-zones.ts` (`useZones`) lit toujours les zones et leurs synthèses ; le contour est lu avec la zone (au plus une vingtaine de Ko par zone).
- **Imbrication déduite (I.4)** : la zone A s'indente sous B quand les biens de A sont **tous** dans B et que B a **strictement plus** de biens que A ; le parent affiché est la plus petite zone qui convient (à égalité, la première par nom). Calculée à partir de `zone_biens`, pas des contours. Une zone sans bien n'est indentée sous aucune autre.

## Les écrans cibles

Ces descriptions remplacent la lecture de la maquette. Libellés entre guillemets : à reprendre tels quels.

### Carte du secteur (I.2, I.6)

- En-tête : titre « Carte du secteur », sous-titre « Les biens et les contacts connus. Dessinez une zone directement sur la carte ; les découpages INSEE peuvent s'afficher pour se repérer. » ; action principale à droite du titre : **« Dessiner une zone »** (les actions existantes « Placer les N biens » et « Autour de moi » restent).
- Colonne de gauche (ordinateur) : carte « Zone » (« Tracez le contour d'un secteur : l'application retrouve seule les rues, biens et contacts qui sont dedans »), carte « Découpages INSEE » (I.6), « Filtres » (situation à toucher pour isoler avec son compte ; type ; **Zone** ; dernier échange), résumé du point touché.
- **Mode tracé.** On pose les sommets au clic ou au toucher ; le titre de la carte devient « Nouvelle zone » (ou « Modifier le tracé ») ; l'indication sur la carte dit « Cliquez sur la carte pour poser les sommets de la zone » (moins de 3 points), puis « Cliquez sur le premier point (ou « Terminer ») pour fermer », puis « Tracé fermé. Retouchez-le (« Annuler un point ») ou nommez la zone puis enregistrez. » Boutons : **Terminer** (dès 3 points), **Annuler un point**, **Abandonner**, **Enregistrer la zone** (actif quand le tracé est fermé et le nom renseigné). Un sommet se retouche en le glissant. Champ « Nom de la zone » obligatoire.
- **Décompte en direct** : trois chiffres « rues », « biens », « contacts » (« – » avant 3 points) et « Rues touchées : … » (huit premières, puis « … »). Avertissement non bloquant **« Chevauche X (12 biens en commun) »** pour chaque zone concernée. Un tracé qui se croise est refusé avec le message de « Validité d'un contour », au moment de fermer.
- **Zones sur la carte** : contour **pointillé** de la couleur de la zone et nom au centre ; le filtre Zone surligne la surface (fond translucide) et estompe les points hors zone. Les zones pas encore reprises (secteurs, quartiers sans contour validé) n'apparaissent pas.
- Ouverture en retouche d'une zone : `/carte?tracer=<id>` (le tracé existant, déjà fermé, nom prérempli, bouton « Enregistrer »).
- En mode tracé, toucher un bien **pose un sommet** : le résumé d'un point ne s'ouvre pas.

### Zones (I.4)

- En-tête : « Zones », sous-titre « Une zone est une partie de la carte que vous suivez. Une zone sans action depuis 30 jours est à reprendre. », action principale **« Nouvelle zone sur la carte »** (ouvre la carte en mode tracé). Plus de « Regrouper des rues ».
- Recherche « Chercher une zone ou une rue ». **Une liste, sans onglets** : miniature du contour (dessin SVG sur fond simple, sans fond de carte), nom, sous-titre « Tracé à la main · 18 rues · dans Rennes centre » ; colonnes Biens, Mandats, Ventes, Dernière action (« Il y a 41 j · boitage » et « à reprendre » après 30 jours). Une zone incluse dans une autre est indentée sous elle.
- Bandeau « N biens sans position ne sont dans aucune zone : Placer les biens » (vers la carte). Pendant la reprise : bandeau « 5 zones sur 7 à convertir » (I.3), vers la page « Zones à convertir ».
- Vide : « Aucune zone pour l'instant » avec « Dessiner une zone » (plus de « Voir les biens »).

### Fiche zone (I.4, I.6)

- Fil « Zones › Thabor » ; titre ; sous-titre (« Tracé à la main · dans Rennes centre ») ; actions **« Nouvelle campagne ici »** (principale), **« Modifier le tracé »**, menu « … » : Modifier (nom, commune, notes), Archiver.
- Onglets : **Vue d'ensemble**, **Rues** (compteur), **Notes**.
- Vue d'ensemble : tuiles « Biens connus », « Mandats signés », « Contacts », « Depuis la dernière action » (+ « Habitants (estimés) » en I.6) ; carte Leaflet chargée en différé avec le contour et les biens (hors zone estompés) ; « Biens par situation » (barres par situation : Jamais contacté, Déjà contacté, Propriétaire en veille, En estimation, En mandat, Vendus) ; « Biens connus » (six premiers) ; bloc **« Repères INSEE »** (I.6) : les IRIS touchés avec leur part dans la zone (« 40 % dans la zone »), leur code, leur part de propriétaires, le rappel « La zone ne dépend pas de ces découpages : si l'INSEE les redessine, rien ne bouge. » et le bouton « Voir la zone sur les IRIS ».
- Rues : « Rues traversées » (calculées par `zone_rues`, paginées, avec « 8 biens · dernière action il y a 2 j »), chaque ligne ouvre la fiche de la rue ; la note « Rien à tenir à jour : une nouvelle rue ou un nouveau bien entre tout seul dans la zone dès qu'il est dans le contour. »
- Notes : texte libre existant.

### Campagnes (I.5)

- Liste : onglets En cours et Terminées inchangés ; colonne **Zone** = miniature, nom, « 18 rues · 41 biens ».
- Fenêtre « Nouvelle campagne » : type (Boitage, Porte-à-porte, Appels, Pige) ; **Zone travaillée** : « Aucune zone », les zones, puis **« Dessiner une nouvelle zone sur la carte… »** ; après le choix, un encadré dit ce que la campagne vise : « **18 rues** à parcourir, déduites du contour » (porte-à-porte) ou « **41 biens** et **13 contacts** dans la zone » (autres types), plus (I.6) « ≈ 3 280 habitants » ; Nom proposé suivant type et zone ; « Créer la campagne ».
- Détour par la carte : la fenêtre garde son brouillon, ouvre `/carte` en mode tracé, puis revient avec la zone enregistrée déjà choisie.

## Règles de campagne à écrire dans le code et les tests (I.5)

- **Les portes déjà frappées restent comptées.** Une porte est une activité qui porte sa campagne et **sa rue** ; si le contour change et que la rue sort de la zone, les portes de cette rue restent dans le bilan et l'onglet Rues les garde, marquées « Hors de la zone de la campagne » (comportement déjà en place : `ruesDeLaCampagne`, `horsZone`). Test dans `campagnes.test.ts`.
- La liste des rues à parcourir suit le contour en direct : l'onglet Rues de la fiche campagne et le choix de la rue du mode terrain lisent `zone_rues` à chaque ouverture.
- **Règle écrite et testée à l'étape I.5 (`campagnes.test.ts`, « portes déjà frappées et contour qui change »)** : une porte garde sa campagne et sa rue. Agrandir la zone n'enlève aucune porte et ajoute les nouvelles rues ; la réduire fait sortir une rue de la liste *à parcourir*, mais si des portes y ont été frappées, la rue reste dans l'onglet Rues (« Hors de la zone de la campagne ») et ses portes restent dans le bilan. Une rue sans porte qui sort du contour disparaît de la liste. Dans le mode terrain, une telle rue reste atteignable par « Autres rues ».
- Une campagne dont la zone est archivée ou « à reprendre » s'affiche avec son nom de zone et un avertissement, sans bloquer le bilan.
- Une campagne encore rattachée à une rue (moins de 3 biens placés à la reprise) affiche « Rue X » et reste utilisable.

### Ce que l'étape I.5 a construit

Aucune migration. Le code pur est dans `src/features/campagnes/zone-campagne.ts` (11 tests dans `zone-campagne.test.ts`).

- **Liste des campagnes** : nouvelle colonne **Zone** (masquée au téléphone, où le nom reste sous celui de la campagne) : miniature du contour, nom, « 18 rues · 41 biens » (biens de `zones_synthese`, rues de `zone_rues`, une lecture par zone dessinée utilisée). Une rue affiche « Rue » ; une zone archivée ou à reprendre une pastille « Archivée » ou « À reprendre », avec son nom. Le reste du tableau et les onglets En cours et Terminées sont inchangés.
- **Fenêtre « Nouvelle campagne »** : la liste ne propose que les zones dessinées (à la modification, la zone actuelle de la campagne reste proposée, même une rue), puis « Dessiner une nouvelle zone sur la carte… ». Sous la zone choisie, un encadré : « 18 rues à parcourir, déduites du contour » (porte-à-porte) ou « 41 biens et 13 contacts dans la zone » (boitage, appels) ; rien pour une pige. Le nom proposé suit toujours le type et la zone, tant qu'il n'a pas été touché.
- **Détour par la carte** : le brouillon est gardé dans l'appareil (`sessionStorage`, clé `immocrm.campagne-brouillon`), la carte s'ouvre en mode tracé par l'état de navigation `ETAT_NOUVELLE_ZONE_CAMPAGNE` (aucun nouveau paramètre d'adresse). Zone enregistrée ou tracé abandonné, la carte revient à `/campagnes` avec l'état `{ nouvelleCampagne, zoneInitiale }` ; la fenêtre se rouvre sur son brouillon, la zone enregistrée déjà choisie (le paramètre `zoneInitiale` déjà utilisé par « Nouvelle campagne ici » de la fiche zone). Le brouillon n'est repris que sur ce retour : il n'est jamais rouvert ailleurs.
- **Zone archivée ou à reprendre** : la fiche campagne et le mode terrain lisent aussi les zones archivées (`useZonesAvecArchivees`) ; le nom de la zone reste affiché (lien vers la fiche zone) et un encadré orange d'avertissement s'ajoute sous l'en-tête, sans bloquer le bilan, les rues déjà parcourues ni les contacts. « À reprendre » = secteur ou quartier d'avant la reprise, ou zone dont le contour reste à valider.
- **Reprise (I.3)** : une campagne encore sur une rue affiche le nom de la rue (« Rue » en dessous), sans avertissement, et reste utilisable.
- **Inchangés** : la pige (annonces liées à la campagne de type pige), le rattachement d'un contact à une campagne, le mode terrain (« Annuler la porte N »), le bilan. Les usages de `zone_id` des annonces et des portes n'ont pas été touchés.

## Plan des adresses

Aucune adresse existante ne change ; deux paramètres s'ajoutent.

| Adresse | Page | Étape |
| --- | --- | --- |
| `/zones` | Zones (liste unique) | I.4 |
| `/zones/:id` | Fiche zone (zone dessinée) **ou** fiche d'une rue (même adresse, selon le type) | I.4 |
| `/zones/reprise` | Zones à convertir (nouvelle) | I.3 |
| `/carte` | Carte du secteur | I.2 |
| `/carte?tracer=<id>` | Carte en mode retouche du tracé d'une zone (nouvelle) | I.2 |
| `/carte` (sans paramètre) + bouton « Dessiner une zone » | Carte en mode tracé ; « Nouvelle zone sur la carte » et « Dessiner une nouvelle zone… » de la campagne ouvrent la carte en mode tracé par état de navigation, sans nouveau paramètre | I.2, I.5 |
| `/carte?zone=<id>&couche=iris` | Carte, couche IRIS, filtre sur la zone (« Voir la zone sur les IRIS ») (nouvelle) | I.6 |
| `/campagnes`, `/campagnes/:id`, `/campagnes/:id/terrain`, `/pige`, `/pige/:id` | Inchangées | I.5 |
| `/plus/prospection/zones`, `/plus/prospection/zones/:id` | Redirigent comme aujourd'hui | I.4 |

Les liens des biens, des campagnes, du mode terrain et de la recherche ⌘K (« Aller à Zones ») continuent d'ouvrir la bonne page ; un test porte sur la fonction qui fabrique ces liens (I.4). Les rendez-vous de l'agenda ne contiennent aucune adresse de zone (vérifié : `biens/<id>`, `contacts/<id>`, `taches`).

## Téléphone et tablette

Le téléphone est le premier écran (règle de non-régression). Largeurs : téléphone moins de 768 px, tablette en hauteur 768 à 1023 px, ordinateur dès 1024 px (tablette en largeur comprise).

### Tracer une zone

| Point | Téléphone et tablette | Ordinateur |
| --- | --- | --- |
| Poser un sommet | **Un toucher** sans déplacement ; faire glisser le doigt déplace la carte, jamais un sommet (seuil de mouvement de 10 px comme `glisser.ts`) | Un clic |
| Fermer | Toucher le premier sommet (zone de 44 px) ou **Terminer** | Idem |
| Annuler un point, Terminer, Abandonner | **Barre d'outils fixe en bas**, boutons de **44 px** au moins, au-dessus de la barre de navigation | Dans la colonne de gauche |
| Décompte (rues, biens, contacts) | Bandeau au-dessus de la barre d'outils, une ligne ; « Rues touchées » et chevauchements en feuille qui monte du bas au toucher | Dans la colonne de gauche |
| Nom de la zone et « Enregistrer la zone » | Feuille du bas après **Terminer** ; le bouton reste visible au-dessus du clavier | Dans la colonne |
| Retoucher un sommet | Une fois le tracé fermé, les sommets deviennent des poignées de 44 px ; on **glisse la poignée** (en dehors des poignées, le doigt déplace la carte) | Glisser le sommet |
| Ajouter un sommet | Tracé fermé : une **pastille** (zone de 32 px, plus petite et translucide que les poignées) au milieu de chaque côté, y compris celui qui rejoint le dernier sommet au premier ; on la **glisse** et le sommet naît là où on la lâche, entre les deux sommets du côté | Idem à la souris |
| Supprimer un sommet | Tracé fermé : **double toucher** sur la poignée ; refusé s'il ne reste que trois sommets | Double-clic |
| Zoom | Pincer ; pas de boutons + et − (comme la carte actuelle) | Boutons et molette |
| Un seul défilement | La page ne défile pas pendant le tracé : la carte occupe l'écran (règle 1 de la phase H) | Idem |
| Biens sous le doigt | Toucher un point de bien **pose un sommet** (aucun résumé) | Idem |
| Annuler la dernière erreur | « Annuler un point » défait le dernier sommet posé, jusqu'à zéro | Idem |
| Clavier | — | Entrée = Terminer, Échap = Abandonner, Retour arrière = Annuler un point (un équivalent visible à chaque geste, règle du cadrage) |

### Couche des découpages

- Le sélecteur « Aucune / Communes / Quartiers / IRIS » est un **groupe de boutons de 44 px** : dans la colonne sur ordinateur ; dans la feuille « Filtres » sur téléphone et tablette en hauteur, avec un petit rappel de la couche en cours sur la carte (légende).
- Libellés **lisibles et jamais superposés** : au zoom faible, seulement les noms ; au zoom moyen, nom + habitants ; au zoom élevé, tous les chiffres (nom, habitants, part de propriétaires, biens, contacts). Un libellé qui ne tient pas dans son unité est omis plutôt que de recouvrir un voisin. Taille de texte minimale 12 px au téléphone, avec un contour blanc pour rester lisible sur le fond de carte. Les noms de vos zones sont masqués quand ils recouvriraient un libellé de couche (leurs contours pointillés restent).
- **Aucune interaction** : les couches Leaflet sont non interactives (`interactive: false`, pas de `pointer-events`, libellés en `divIcon` non interactifs). Un toucher sur une unité passe au travers : il pose un sommet pendant un tracé, ouvre un bien s'il est sur un point, sinon ne fait rien.
- Le chargement est **à la demande** (aucun fichier lu tant que la couche est « Aucune »), avec un message simple si le fichier ne se charge pas. Par économie de données au téléphone, un fichier déjà lu reste en mémoire pour la session.
- Un choix de couche est gardé **sur l'appareil**, pas dans le compte.

## Ce qu'on ne construit pas

Chacune de ces idées peut devenir une étape à part, plus tard.

- **Sélection, survol, clic ou info-bulle sur les découpages.** Aucune interaction avec la couche (règle 3). La maquette « Option 2 » (composer une zone en cliquant des unités, « Découper » une unité, « Modifier la composition », bulle d'une unité avec « Partir de cette unité ») n'est **pas** construite.
- **Accrochage du tracé** aux sommets ou aux côtés des découpages.
- **Partir d'un découpage officiel comme tracé de départ**, et mémoriser le nom de l'unité de départ.
- **Zones multi-polygones** (une zone en plusieurs morceaux).
- **Trous dans une zone** (anneaux intérieurs).
- Fusionner ou découper des zones, dupliquer une zone.
- Filtrer la carte sur une seule rue (écart accepté, voir l'inventaire).
- Données d'une couche en base ou appel d'un service tiers à l'exécution : tout est dans des fichiers statiques.
- PostGIS : le plan l'écarte ; s'il devenait nécessaire, s'arrêter et demander (il est disponible sur Supabase mais non installé sur le projet de test).

## Données de la couche des découpages

Étape I.6. Vérifié le 20/12/2026 sur les fiches des jeux de données (liens ci-dessous). **Les pages ont été lues par un outil de lecture qui a parfois rendu des copies partielles : les tailles et les millésimes marqués « non lu » ou « à reconfirmer » doivent être relus sur la fiche au début de l'étape I.6**, avec la licence, avant toute copie dans `public/`.

### Contours des IRIS (IGN, coédition INSEE)

| Rubrique | Ce qui a été lu |
| --- | --- |
| Adresse | <https://www.data.gouv.fr/datasets/contours-iris/> (produit « Contours... IRIS® », IGN ; la source d'origine indiquée est cartes.gouv.fr) |
| Producteur | Institut national de l'information géographique et forestière (IGN), coédition INSEE et IGN |
| Millésime | **Non lu** sur la fiche (mise à jour de la fiche le 10/11/2026, ressource du 19/11/2026). Il doit correspondre à la géographie IRIS de la base INSEE (voir plus bas : géographie au 1er janvier 2025) : choisir l'édition 2025 |
| Licence | « **Licence Ouverte / Open Licence version 2.0** » (texte de la fiche) |
| Taille | La fiche n'affiche qu'un fichier de 112,8 Ko de type HTML (la page annonce cinq fichiers) : **taille réelle non lue**. Estimation pour I.6 : un département simplifié ne dépasse pas quelques Mo |
| Mention obligatoire | Licence Ouverte 2.0 : citer la source (IGN) et la date de dernière mise à jour des données ([licence](https://www.data.gouv.fr/pages/legal/licences/etalab-2.0)) |
| Redistribution dans un dépôt public | **Autorisée** par la Licence Ouverte 2.0 (reproduction, diffusion, adaptation, usage commercial) à condition de la mention |

Un autre jeu, [Contours IRIS - géographie 2024](https://www.data.gouv.fr/datasets/contours-iris-geographie-2024) (Bordeaux Métropole, « Licence Ouverte / Open Licence », version non précisée, **Gironde seulement**), n'est **pas** retenu : il ne couvre qu'un département et change de géographie.

### Contours des communes (IGN, Admin Express)

| Rubrique | Ce qui a été lu |
| --- | --- |
| Adresse | <https://data.gouv.fr/en/datasets/admin-express-admin-express-cog-admin-express-cog-carto-admin-express-cog-carto-pe> (ADMIN EXPRESS COG CARTO : version généralisée, la plus légère) |
| Producteur | IGN |
| Millésime | **Non lu** (fiche mise à jour le 23/11/2026, ressource du 14/12/2026). Les produits COG suivent le Code officiel géographique de l'INSEE au 1er janvier de l'année en cours |
| Licence | « **Licence Ouverte / Open Licence version 2.0** » |
| Taille | **Non lue** (la fiche annonce 255 fichiers) ; l'extraction des communes d'un département, simplifiée, pèse nettement moins de 1 Mo (estimation) |
| Mention obligatoire | Comme ci-dessus : source (IGN) et date de dernière mise à jour |
| Redistribution dans un dépôt public | **Autorisée** (Licence Ouverte 2.0) |

### Population et logement par IRIS (INSEE, recensement)

| Rubrique | Ce qui a été lu |
| --- | --- |
| Adresses | [Population en 2023](https://www.insee.fr/fr/statistiques/9054332) (mis en ligne le 15/10/2026 ; la page 9054349 ne contient que les collectivités d'outre-mer) ; [Logement en 2023](https://www.insee.fr/fr/statistiques/9061333) (mise en ligne le 26/10/2026) ; recensement de la population, base infracommunale (Iris) |
| Millésime | **2023**, diffusé selon la **géographie en vigueur au 1er janvier 2025**. Les contours IGN doivent être de la même géographie |
| Licence | **Aucune licence n'est indiquée sur ces deux fiches.** Les [conditions générales de mise à disposition](https://www.insee.fr/fr/information/2381855) (page lue) accordent un droit de réutilisation, « y compris à des fins commerciales », « sans licence et sans paiement de redevances », à deux conditions : **citer la source et la date de dernière mise à jour**, et **ne pas altérer les données ni en dénaturer le sens** ; toute estimation ou projection faite par le réutilisateur doit être **identifiée comme la sienne**. Elles ne disent **rien de la redistribution** des données (ni pour, ni contre) et ne nomment pas la Licence Ouverte |
| Taille | Logement 2023 : classeur xlsx de 32 Mo (France hors Mayotte) ; jeux CSV et Parquet sans taille lue ; Population 2023 : fichiers de quelques dizaines de Ko lus sur la fiche (à reconfirmer : ce sont des notices, pas des tables nationales). Une fois réduits aux IRIS des communes voulues et à deux chiffres par IRIS (population, part de propriétaires), quelques dizaines de Ko |
| Variables | Les fiches ne nomment pas les variables utiles (résidences principales, propriétaires). La population totale et le statut d'occupation sont dans les jeux `DS_RP_POPULATION_PRINC_IRIS` et `DS_RP_LOGEMENT_PRINC_IRIS` ; leurs noms de colonnes se lisent dans la documentation du jeu à l'étape I.6 |
| Mention obligatoire | « Source : Insee, recensement de la population 2023, base infracommunale, mise à jour du jj/mm/aaaa » (source et date de mise à jour) |
| Redistribution dans un dépôt public | **Non confirmée.** Les chiffres sont des données statistiques publiques, mais la fiche ne nomme aucune licence et ne parle pas de redistribution. **À I.6, relire la licence sur la fiche du jeu de données ; si elle reste muette, s'arrêter et le dire** (c'est la consigne de l'étape). Solution de repli à proposer alors : ne pas copier le fichier brut, publier seulement deux chiffres calculés par IRIS, avec la mention et les estimations signalées comme les nôtres. |

### Quartiers (données ouvertes de la commune ou de la métropole)

**Commune principale (indiquée par l'utilisateur le 20/12/2026) : Oullins (69600), Métropole de Lyon ; le secteur pourra s'étendre aux communes limitrophes et à d'autres.** Les fichiers de l'étape I.6 sont donc à préparer pour la **Métropole de Lyon** (ou le département du Rhône), pas commune par commune. Le nom de la commune n'est pas un secret : il peut figurer dans ce document, mais **aucune donnée de zone réelle** n'entre dans le dépôt.

Points propres à ce territoire, lus sur les fiches :

- **Oullins et Pierre-Bénite ont fusionné au 1er janvier 2024** (la fiche des communes de la Métropole dit 58 communes à cette date) : la commune officielle est « Oullins-Pierre-Bénite ». Le code postal 69600 reste celui d'Oullins. La couche « Communes » montrera donc la commune nouvelle, et l'IGN, l'INSEE et la Métropole doivent être pris dans la même géographie.
- Contours des IRIS plus précis que le produit national : [Contours IRIS Grande Echelle de la Métropole de Lyon](https://www.data.gouv.fr/datasets/contours-iris-grande-echelle-de-la-metropole-de-lyon) (Métropole de Lyon, **Licence Ouverte / Open Licence version 2.0**, fiche mise à jour le 15/12/2026 ; formats, tailles et millésime non lus). Alternative au produit IGN pour la Métropole ; à comparer à I.6 (même géographie que l'INSEE 2023 / 1er janvier 2025 exigée).
- Contours des communes : [Communes de la Métropole de Lyon (à partir de 2024)](https://www.data.gouv.fr/en/datasets/communes-de-la-metropole-de-lyon-a-partir-de-2024/) (Métropole de Lyon, **Licence Ouverte / Open Licence version 2.0**, mise à jour le 25/11/2026 ; formats et tailles non lus). L'Admin Express de l'IGN (ci-dessus) couvre aussi les communes limitrophes hors Métropole.
- **Quartiers : aucun jeu « quartiers d'Oullins » n'a été trouvé** (la recherche ne remonte que les quartiers prioritaires de la politique de la ville, [QPV et QPM 2024 de la Métropole](https://www.data.gouv.fr/datasets/669ae2b1439fc88b566116c4), qui ne sont pas un découpage en quartiers de la commune). Sans source, la couche n'offre que Communes et IRIS (le plan le prévoit). **À I.6, demander à l'utilisateur s'il a un découpage de quartiers à utiliser** (ville d'Oullins-Pierre-Bénite, Métropole) ; sinon, on s'en passe.

À titre d'exemple, pour Rennes (utilisée par la maquette), deux jeux avaient été lus :

| Jeu | Adresse | Licence lue | Dernière mise à jour | Tailles |
| --- | --- | --- | --- | --- |
| Quartiers sur Rennes Métropole (« Périmètres des 12 quartiers de Rennes ») | <https://www.data.gouv.fr/datasets/perimetres-des-12-quartiers-de-rennes> | **Open Data Commons Open Database License (ODbL)** | 04/02/2025 (millésime non indiqué ; en février 2025 seuls **Rennes et Saint-Grégoire** y figurent, pas Cesson-Sévigné) | GeoJSON 416,9 Ko ; CSV 432,5 Ko ; ZIP 129,5 Ko |
| Périmètres des 45 sous-quartiers de Rennes | <https://www.data.gouv.fr/datasets/perimetres-des-45-sous-quartiers-de-rennes> | **ODbL** | 02/06/2022 | GeoJSON 394,5 Ko ; ZIP 121,0 Ko |

- **Mention obligatoire (ODbL)** : citer le producteur (Rennes Métropole) et la licence ODbL, et garder la mention sur la carte.
- **Redistribution dans un dépôt public** : permise par l'ODbL, mais avec un **partage à l'identique** : toute base de données **dérivée** (un fichier simplifié du fichier source) doit elle-même être publiée sous ODbL. Le dépôt public peut donc contenir ce fichier, **accompagné de sa licence ODbL** (dans `public/donnees-territoire/LISEZ-MOI.md`) ; le code de l'application n'est pas concerné. Si l'utilisateur préfère éviter cette obligation, la couche « Quartiers » se retire (Communes et IRIS suffisent) ou on utilise les sous-quartiers… sous la même licence.
- **Autres communes, dont Oullins** : sans source de quartiers, la couche n'offre que Communes et IRIS (le plan le dit).

### Décisions prises à l'étape I.6 (20/12/2026)

- **Territoire** : Métropole de Lyon entière ; contours IRIS « Grande Échelle » de la Métropole ; **pas de quartiers** (aucune source) : le sélecteur ne propose que Aucune, Communes et IRIS, et la couche des communes s'affiche au premier lancement.
- **Chiffres INSEE** : la fiche « Population en 2023 » ne nomme aucune licence (relue le 20/12/2026). Décision de l'utilisateur : ne publier que **deux chiffres calculés par IRIS** (habitants, part de propriétaires) et leur somme par commune, avec la mention INSEE ; le fichier brut n'est jamais copié. Les estimations (habitants d'une zone) sont dites « estimées » et sont celles d'ImmoCRM.
- **Sources réellement utilisées** (téléchargées le 20/12/2026) : contours par le service WFS de data.grandlyon.com (`ter_territoire.teriris_ge_latest`, 512 IRIS ; `adr_voie_lieu.adrcommunes_2024`, 66 communes de la Métropole, Lyon écartée au profit de ses arrondissements) ; chiffres par les classeurs xlsx de l'Insee « Population en 2023 » et « Logement en 2023 » (onglets IRIS et communes non irisées). Contrôle : 1 436 354 habitants pour la Métropole, 38 168 pour Oullins-Pierre-Bénite. data.gouv.fr coupait la connexion de l'environnement : les licences sont celles lues sur les fiches data.gouv.fr le 20/12/2026, non relues depuis.
- **Fichiers** : `public/donnees-territoire/` (`communes.geojson`, `iris.geojson`, `chiffres.json`, `index.json`, `LISEZ-MOI.md`), produits à la main par `scripts/donnees-territoire/preparer.ts`. Chaque fichier ne se charge qu'à l'affichage de la couche ; le fichier des IRIS se charge aussi à l'ouverture de la fiche d'une zone dessinée et de la fenêtre « Nouvelle campagne » avec une telle zone.
- **Contacts** : les points de la carte (`carte_biens`) ne portent pas de contacts ; les libellés donnent les biens. Ajouter les contacts demanderait de changer cette fonction de la base (une migration), hors de cette étape.
- **Biens comptés** : seulement ceux placés avec précision ; les biens « au centre de la commune » (D11) ne comptent dans aucune unité.
- **Estimation des habitants** : pour chaque IRIS touché, une grille de 36 × 36 points sur son rectangle donne la part de sa surface dans le contour ; habitants = somme (habitants de l'IRIS × part), arrondie à 10 près. Un IRIS touché à moins de 2 % est ignoré ; si un chiffre d'IRIS manque, aucun total n'est donné.

### Synthèse

| Source | Licence lue | Redistribuable dans le dépôt public ? |
| --- | --- | --- |
| IRIS (IGN) | Licence Ouverte 2.0 | Oui, avec mention |
| Communes (IGN, Admin Express) | Licence Ouverte 2.0 | Oui, avec mention |
| Population et logement (INSEE) | Aucune licence nommée sur les fiches ; conditions générales : source et date, pas d'altération | **À confirmer** avant copie |
| Contours IRIS et communes de la Métropole de Lyon | Licence Ouverte 2.0 | Oui, avec mention |
| Quartiers de Rennes (exemple) | ODbL | Oui, sous ODbL (partage à l'identique) avec mention |

Budget de la couche : chaque fichier assez léger pour ne se charger qu'à l'affichage de la couche ; au-delà de 5 Mo pour l'ensemble, découpage par département (I.6).

## État des lieux des données

### Projet de test (lu le 20/12/2026, projet « Immo CRM - test »)

| Rubrique | Valeur |
| --- | --- |
| Zones actives par type | 1 quartier, 10 rues, 0 secteur |
| Zones archivées | 0 |
| Biens actifs placés | 20 (tous « manuelle ») |
| Biens actifs non placés | 0 |
| Campagnes par type de zone | 1 sur un quartier ; 0 sur secteur, rue ou sans zone |
| Annonces de pige par type de zone | 1 sur une rue |
| Portes frappées | 0 |
| Rues par parent | 2 dans le quartier, 8 sans parent |
| Le quartier | 4 biens (dont 4 placés), 1 campagne |

Le jeu est très petit : la reprise (I.3) se testera sur peu de données ; l'étape I.1 crée ses propres zones fictives de test. Aucun secteur n'existe sur le test : le cas « un secteur et ses quartiers » se testera avec des données créées pour l'occasion. PostGIS est disponible sur le projet mais non installé.

### Projet réel : résultat (20/12/2026)

Requête lancée par l'utilisateur sur le projet réel : **le résultat est « 0 »** (rapporté tel quel, sans le détail ligne par ligne). Lecture : aucune zone n'est à reprendre sur le projet réel (ni secteur, ni quartier), donc **l'étape I.3 aura peu ou rien à convertir**, et la précondition de la migration 0049 (« aucun secteur ni quartier ») est déjà remplie. Si un jour le détail montrait des rues ou des campagnes, c'est la requête ci-dessous qui les compte. À reconfirmer en I.3 et en I.7.

### Projet réel : la requête lancée

À coller dans l'éditeur SQL du **projet réel**. Elle est en **lecture seule** et ne renvoie que des nombres et des noms de types (aucun nom de zone, de rue, de bien ni de personne). Renvoyez-moi le résultat tel quel.

```sql
-- Étape I.0 : état des lieux des zones (projet réel), nombres seulement.
select 'zones_actives' as rubrique, z.type as detail, count(*)::int as n
from public.zones z where z.archived_at is null group by z.type
union all
select 'zones_archivees', z.type, count(*)::int
from public.zones z where z.archived_at is not null group by z.type
union all
select 'biens_actifs', case when b.latitude is null then 'non_places' else 'places' end, count(*)::int
from public.biens b where b.archived_at is null group by 2
union all
select 'biens_places_par_source', coalesce(b.position_source, '-'), count(*)::int
from public.biens b where b.archived_at is null and b.latitude is not null group by 2
union all
select 'campagnes_par_type_de_zone', coalesce(z.type, 'sans_zone'), count(*)::int
from public.campagnes c
left join public.zones z on z.id = c.zone_id and z.user_id = c.user_id
where c.archived_at is null group by 2
union all
select 'annonces_pige_par_type_de_zone', coalesce(z.type, 'sans_zone'), count(*)::int
from public.annonces_pige a
left join public.zones z on z.id = a.zone_id and z.user_id = a.user_id
where a.archived_at is null group by 2
union all
select 'portes_frappees', 'total', count(*)::int
from public.activites a where a.type = 'porte_a_porte' and a.zone_id is not null
union all
select 'rues_par_type_de_parent', coalesce(p.type, 'sans_parent'), count(*)::int
from public.zones r
left join public.zones p on p.id = r.parent_id
where r.type = 'rue' and r.archived_at is null group by 2
order by 1, 2;

-- Pour chaque secteur ou quartier (rang d'ancienneté, sans nom) : biens, biens placés, campagnes.
with recursive arbre (ancetre, zone) as (
  select z.id, z.id from public.zones z
  where z.archived_at is null and z.type in ('secteur', 'quartier')
  union all
  select a.ancetre, z.id from arbre a
  join public.zones z on z.parent_id = a.zone and z.archived_at is null
)
select z.type,
       row_number() over (partition by z.type order by z.created_at) as rang,
       (select count(*) from public.biens b join arbre a on a.zone = b.zone_id
         where a.ancetre = z.id and b.archived_at is null)::int as biens,
       (select count(*) from public.biens b join arbre a on a.zone = b.zone_id
         where a.ancetre = z.id and b.archived_at is null and b.latitude is not null)::int as biens_places,
       (select count(*) from public.campagnes c
         where c.zone_id = z.id and c.archived_at is null)::int as campagnes
from public.zones z
where z.archived_at is null and z.type in ('secteur', 'quartier')
order by 1, 2;
```

La **seconde requête** donne, pour chaque secteur et quartier, le nombre de biens placés (sous-zones comprises) : c'est elle qui dit quelles zones auront « moins de 3 biens placés » et seront « à tracer » à l'étape I.3. Les résultats seront reportés ici.

## Écarts et points de vigilance relevés dans le plan

Relevés à la lecture du code. Chacun a une place dans l'étape indiquée.

1. **L'ordre I.1 / I.2.** Le plan dit qu'ils peuvent se faire dans un autre ordre, mais I.2 enregistre une zone de type `zone` avec un contour : cela suppose la migration 0048 de I.1. **I.1 d'abord.**
2. **Les contacts du décompte en direct.** `carte_biens()` ne porte aucun contact ; I.2 ne peut pas les compter à partir de ses seules données. Ajout de `zone_apercu` à I.1 (voir « Fonctions SQL »).
3. **Rues comptées par géométrie dans la maquette.** La maquette décide qu'une rue est dans une zone si deux points de son segment y sont ; l'application n'a pas de géométrie de rue. La règle de l'application est celle du plan : au moins un bien placé de la rue dans le contour. Les nombres de rues de la maquette (« 18 rues ») sont donc illustratifs.
4. **Entre I.3 et I.4, les zones converties disparaîtraient de l'ancien écran.** L'ancien écran Zones classe par type (`zoneDansOnglet`) : une zone de type `zone` n'apparaît dans aucun des trois onglets. Et `ruesDeLaZone` (arbre `parent_id`) ne trouve plus aucune rue sous une zone convertie : le mode terrain et l'onglet Rues d'une campagne seraient vides entre la reprise réelle et I.5. **I.3 doit donc inclure le minimum** : lister les zones déjà converties (section « Zones reprises » de `/zones/reprise`), faire lire à `ruesDeLaZone` les rues de `zone_rues` pour le type `zone`, et faire ouvrir une fiche zone (`/zones/:id`) pour ce type sans erreur. Le filtre de la carte pour une zone convertie est couvert par I.2.
5. **Conversion d'un secteur.** `zones_verifier` refuse aujourd'hui qu'une zone qui contient des zones change de type ; le plan ne parle que des rues enfants. La migration doit détacher aussi les **quartiers** enfants d'un secteur converti (voir « Table `zones` »).
6. **Deux sens de « à reprendre ».** L'écran Zones dit « à reprendre » pour une action vieille de 30 jours ; la reprise dit aussi « à reprendre » pour un secteur pas converti. Pour éviter la confusion, l'écran de reprise dit « **à convertir** » (« 5 zones sur 7 à convertir ») ; « à reprendre » reste réservé à l'action.
7. **Fiche zone et onglets.** La maquette montre une page sans onglets ; la règle 2 de la phase H les demande : trois onglets, contenu de la maquette (voir « Fiche zone »).
8. **Les autres écrans qui lisent une zone.** `FenetreAnnonce` (champ « Secteur » de la pige), `FicheAnnonce`, `LienRueBien` (fiche et modification d'un bien), `Terrain` (« Nouvelle rue ») ne figuraient pas dans le plan : ils sont dans l'inventaire.
9. **Test de sécurité d'écriture et export.** `zone_biens` entre dans `TABLES` (obligatoire), donc dans l'export sauf si elle est listée dans `TABLES_NON_EXPORTEES` : elle y est ajoutée (table dérivée).
10. **Biens placés « au centre de la commune ».** Une position de source `commune` (voie non reconnue) est un point arbitraire au centre de la commune : il entrerait dans une zone par hasard. Voir la décision D11.

## Décisions à confirmer

**Toutes les décisions D1 à D12 ont été confirmées par l'utilisateur le 20/12/2026** (voir [avancement-zones.md](avancement-zones.md)).

| N° | Sujet | Décision appliquée par défaut |
| --- | --- | --- |
| D1 | Stockage d'une zone | Colonne `contour`, un polygone, type `zone` |
| D2 | Calcul de l'appartenance | `point_dans_contour` sans PostGIS, `zone_biens` par déclencheurs |
| D3 | Les rues | Restent, cachées ; « dans » une zone si un bien placé y est |
| D4 | Biens sans position | Dans aucune zone ; page Zones renvoie vers « Placer les biens » |
| D5 | Un bien dans plusieurs zones | **Autorisé** |
| D6 | Reprise des zones existantes | En place, contour proposé = enveloppe + 30 m, validé à l'œil ; moins de 3 biens : « à tracer » |
| D7 | Campagne rattachée à une rue | Zone créée depuis la rue ; sinon la campagne reste sur la rue |
| D8 | Données des découpages | Fichiers statiques dans `public/donnees-territoire/`, aucune donnée INSEE en base ; la licence des chiffres INSEE reste à confirmer |
| D9 | Quartiers | Données ouvertes de la commune ou de la métropole ; sinon Communes et IRIS seulement |
| D10 | Numérotation | Phase I, étapes I.0 à I.7 |
| D11 | **(ajout I.0)** Biens placés « au centre de la commune » | Hors de toute zone (comme les biens sans position) ; `carte_biens` porte un neuvième élément « position approximative » |
| D12 | **(ajout I.0)** Couleur d'une zone | Tirée de l'identifiant, non stockée |

## Réalisation de l'étape I.2 (carte : tracer une zone)

Aucune migration. Ce qui a été construit, et les points où la réalisation précise le texte ci-dessus :

- **Bouton « Dessiner une zone »** : l'action principale de la page (règle 4) ; « Autour de moi » et « Placer les N biens » deviennent des boutons secondaires. En mode tracé, le bouton disparaît et la colonne de gauche (ordinateur) montre le panneau « Nouvelle zone » à la place des filtres.
- **Décompte en direct** : rues et biens sont calculés dans le navigateur d'après les points de `carte_biens` (donc le même résultat que `zone_apercu`, puis `zones_synthese` une fois la zone enregistrée) ; les contacts viennent de `zone_apercu` après 300 ms (« … » pendant l'attente, « – » avant trois points ou en cas d'échec).
- **Refus d'un tracé qui se croise** : au moment de fermer (Terminer ou toucher le premier sommet), le message de « Validité d'un contour » s'affiche et le tracé reste ouvert, à retoucher (« Annuler un point »). Un sommet glissé qui rend un tracé fermé invalide affiche aussi le message et désactive l'enregistrement. Le message est affiché sans bloquer le reste de l'écran.
- **Chevauchement** : « Chevauche X (12 biens en commun) », une ligne par zone, sans bloquer l'enregistrement.
- **Annuler un point sur un tracé fermé** : le tracé se rouvre et perd son dernier sommet (la consigne de la maquette dit « Retouchez-le (« Annuler un point ») »).
- **Commune de la zone** : non proposée à l'enregistrement, car `carte_biens` ne donne pas la commune des biens ; la zone est créée avec une commune vide. À reprendre en I.4 si besoin.
- **Filtre « Zone »** : pour une zone dessinée, la surface est surlignée et les biens hors de son contour sont estompés (au lieu d'être retirés) ; la légende ne compte que les biens dedans. Pour un secteur, un quartier ou une rue, le filtre garde son comportement d'avant.
- **Retouche** : `/carte?tracer=<id>` ouvre la zone en mode retouche (tracé fermé, cadré, nom prérempli, bouton « Enregistrer »). Un identifiant inconnu, ou une zone sans contour validé, affiche un message et retire le paramètre.
- **Téléphone et tablette** : consigne en haut de la carte, bandeau du décompte et barre de trois boutons de 44 px dans le cadre de la carte, au-dessus de la barre de navigation ; « Terminer » ouvre la feuille du nom (« Enregistrer la zone » reste au-dessus du clavier, « Retoucher le tracé » la referme). Sommets de 44 px, glissables une fois le tracé fermé ; seuil de 10 px entre un toucher et un glissé de la carte ; pas de zoom au double toucher pendant le tracé.
- **Clavier (ordinateur)** : Entrée termine, Retour arrière annule un point, Échap abandonne (sans effet quand le curseur est dans un champ ou une fenêtre).
- **Biens sans position** : le message « Placer les N biens » reste ; une ligne précise qu'ils ne peuvent entrer dans aucune zone (les biens placés « au centre de la commune » non plus, D11).
- **Pas fait volontairement** : accrochage, bibliothèque de dessin, tracé en trou, dessin à main levée.


## Réalisation de l'étape I.3 (reprise des secteurs et quartiers)

Aucune migration. L'ancien écran Zones fonctionne comme avant : rien n'est retiré. Ce qui a été construit :

- **`reprise.ts`** (pur, 34 tests dans `reprise.test.ts`) : `enveloppeConvexe` (chaîne monotone ; points en double, points posés sur un côté, moins de trois sommets ou points alignés : aucune surface), `elargir(contour, mètres)` (30 m ; chaque côté est repoussé et chaque coin arrondi par paliers de 30°, donc un contour convexe reste convexe et valide, même pour un triangle très pointu, sans pointe), `propositionPourBiens`, `planDeReprise(zones, biens, campagnes)`, `dessinerVignette` (le dessin de la proposition, sans fond de carte) et les phrases. Les biens « au centre de la commune » (D11) ne comptent pas.
- **Le plan** : un secteur puis ses quartiers, les quartiers sans secteur, puis les rues qui portent une campagne active et comptent trois biens placés au moins (zone « Rue X » à créer, au nom de la rue). Les rues de moins de trois biens placés restent sur la rue : listées à part, leurs campagnes affichent « Rue X ». Toutes les propositions sont calculées d'un coup, avant la première conversion.
- **Une seule fonction de conversion**, `convertirEnZone` (`zones.ts`) : une seule écriture change le type, écrit le contour et met `contour_a_valider` à faux ; l'identifiant, le nom et les notes sont conservés. Le contour est vérifié avant l'envoi (même message en français que la base), la base le contrôle à son tour et détache elle-même les sous-zones. Une seule écriture : tout réussit ou rien ne change. `creerZoneDepuisRue` (rue qui porte des campagnes) fait deux étapes, créer la zone puis reporter chaque campagne ; si l'une échoue, les campagnes déjà reportées retrouvent la rue et la zone est retirée, et le message dit si ce retour en arrière a réussi. Les deux sont testées (`conversion.test.ts`).
- **Page « Zones à convertir »** (`/zones/reprise`) : une carte par zone avec sa vignette (contour pointillé, biens de la zone en plein), le décompte (biens, rues, contacts dans la proposition, biens d'avant, campagnes qui suivent) et trois gestes : **Valider**, **Retoucher** (ouvre la carte sur `/carte?reprendre=<clé>`, tracé de l'étape I.2 sur la proposition, l'enregistrement convertit ; l'abandon revient à la liste), **Plus tard** (ne change rien dans les données : la zone reste dans la liste, repliée pour la visite). Une zone « à tracer » (moins de trois biens placés, ou biens alignés, avec la raison dite en clair) ouvre le tracé vide, nom prérempli. Un quartier dont le secteur reste à convertir attend son secteur (boutons désactivés, avec l'explication). Sous la liste : les campagnes qui restent sur une rue, puis « Zones reprises ».
- **« Ne pas reprendre »** (correctif de l'étape I.3, 20/12/2026, sans migration) : un quatrième geste sur chaque carte, avec confirmation qui dit ce qu'il adviendra des campagnes. Un **secteur ou quartier** est **archivé** (réversible, rien n'est supprimé) ; la base refusant d'archiver une zone qui contient encore des zones, ses sous-zones directes en sont détachées d'abord (remises en place si l'archivage échoue) ; ses campagnes restent rattachées à la zone archivée. Une **rue** n'a aucune zone à archiver : le refus est gardé sur l'appareil (`immocrm.zones-reprise-rues-ecartees`) et sa campagne reste sur la rue. La section **« Zones écartées »** de `/zones/reprise` liste les unes et les autres avec « Réintégrer » (désarchive ; les sous-zones détachées ne sont pas rattachées de nouveau). **Conséquence pour I.7** : la migration 0050 ne doit pas seulement vérifier l'absence de secteur et de quartier *actifs* : elle devra traiter les secteurs et quartiers *archivés* (écartés), car le changement de types les concerne aussi.
- **Bandeau** sur Zones : « 5 zones sur 7 à convertir » (7 = ce qui reste à convertir + les zones dessinées) tant qu'il en reste. Le texte dit « à convertir », comme décidé à l'étape I.0 (écart 6) : « à reprendre » reste réservé à l'action vieille de 30 jours.
- **Le minimum pour les zones déjà converties** (écart 4) : `ruesDeLaZone` lit les rues de `zone_rues` pour une zone dessinée (mode terrain, onglet Rues et nombre de rues d'une campagne ; chargement tant qu'elles ne sont pas lues) ; la fiche `/zones/:id` s'ouvre sans erreur pour une zone dessinée (rues calculées, « Modifier le tracé », retrait possible, plus de « Regrouper des rues »).
- **Vignette plutôt que carte** : la proposition est dessinée en SVG (contour et biens), pas sur des tuiles ; le vrai fond de carte est celui de « Retoucher ».

### Ce que la reprise ne fait pas

- Aucune zone n'est convertie sans « Valider » ou un enregistrement après « Retoucher ».
- La hiérarchie d'avant n'est pas conservée : les rues sont détachées, les quartiers d'un secteur converti aussi ; l'inclusion se déduira des contours (I.4).
- Les annonces de pige rattachées à une rue restent sur la rue (même identifiant) ; seule la campagne est reportée sur la zone créée.
- Une zone convertie n'apparaît plus dans les trois onglets de l'ancien écran Zones (elle n'est ni secteur ni quartier) : elle se retrouve sur la carte, dans « Zones reprises » et par son adresse, jusqu'à I.4.

### Références vers les zones converties (projet de TEST, 20/12/2026)

Les liens vers une zone sont tous des colonnes `zone_id` (`campagnes`, `annonces_pige`, `activites`, `biens`) ; **un contact ne référence jamais une zone directement** : il y est rattaché par ses biens (`biens_proprietaires`). Comme la conversion garde l'identifiant, aucune de ces lignes n'est modifiée par la conversion d'un secteur ou d'un quartier.

Le projet de test n'a aucun secteur, quartier ni campagne (0 ligne). Le décompte a donc été fait sur un jeu fictif créé dans **une transaction annulée** (rien n'a été conservé : zones 2, biens 0, campagnes 0, contacts 0, activités 0 après) : un secteur, deux quartiers (6 et 2 biens), quatre rues, une rue seule de 4 biens, 3 campagnes (une sur le secteur, une sur un quartier, une sur la rue seule), 3 portes frappées, un contact propriétaire de deux biens. Conversion dans l'ordre de l'application : le secteur, ses deux quartiers, puis la création d'une zone depuis la rue seule et le report de sa campagne.

| Ce qui référence | Avant | Après | Lien perdu |
| --- | --- | --- | --- |
| Campagnes rattachées au secteur ou à un quartier | 2 | 2 (même `zone_id`) | 0 |
| Campagne de la rue seule | 1 sur la rue | 1 sur la zone créée | 0 |
| Activités de porte-à-porte des campagnes | 3 | 3 | 0 |
| Portes frappées qui gardent leur rue (`activites.zone_id`) | 3 | 3 | 0 |
| Contacts de la zone (via les biens) : quartier Gare / quartier Parc | 1 / 0 | 1 / 0 | 0 |
| Biens du quartier Gare / quartier Parc | 6 / 2 | 6 / 2 | 0 |
| Quartiers et rues détachés | — | 2 quartiers et 3 rues sans parent | — |

Le secteur passe de 8 à 6 biens : ce n'est pas un lien perdu, c'est le contour de test (un rectangle tracé à la main qui n'entourait pas le quartier Parc). Un contour proposé par la reprise contient tous les biens de la zone (test unitaire), et peut en contenir de plus, ceux d'autres rues : c'est le « à quelques biens près » ; la page l'affiche (« N biens d'autres rues en plus »).

**Pour le projet réel**, requête en lecture qui ne renvoie que des nombres, à lancer avant la reprise puis après, dans l'éditeur SQL de Supabase (les deux lignes doivent être identiques, sauf `zones_secteur_quartier`, qui doit tomber à 0) :

```sql
select
  (select count(*) from public.zones where type in ('secteur', 'quartier') and archived_at is null) as zones_secteur_quartier,
  (select count(*) from public.campagnes where zone_id in (select id from public.zones where type <> 'rue')) as campagnes_sur_secteur_quartier_zone,
  (select count(*) from public.annonces_pige where zone_id in (select id from public.zones where type <> 'rue')) as annonces_sur_secteur_quartier_zone,
  (select count(*) from public.activites where type = 'porte_a_porte' and campagne_id is not null) as portes_de_campagne,
  (select count(*) from public.activites where type = 'porte_a_porte' and zone_id in (select id from public.zones where type = 'rue')) as portes_avec_leur_rue,
  (select count(*) from public.campagnes where zone_id in (select id from public.zones where type = 'rue') and archived_at is null) as campagnes_sur_rue;
```

`portes_de_campagne` et `portes_avec_leur_rue` ne doivent pas bouger ; `campagnes_sur_rue` baisse du nombre de campagnes reportées sur une zone créée (celles des rues de moins de trois biens placés restent).


## Réalisation de l'étape I.4 (Zones et Fiche zone)

Aucune migration. Ce qui a été construit, et les points où la réalisation précise le texte ci-dessus :

- **Zones** : une seule liste, sans onglets (`liste-zones.ts`, `Zones.tsx`). « Nouvelle zone sur la carte » est l'action principale : elle ouvre `/carte` en mode tracé par l'état de navigation (`ETAT_NOUVELLE_ZONE`, retiré de l'historique dès que le tracé s'ouvre ; aucun nouveau paramètre d'adresse). Chaque ligne : miniature SVG du contour (`MiniatureZone`, sans fond de carte ni appel réseau, couleur de la zone), nom, sous-titre « Tracé à la main · 18 rues · dans Rennes centre », Biens, Mandats, Ventes, Dernière action (« à reprendre » après 30 jours). Au téléphone, la liste devient des lignes avec miniature. Seules les zones **dessinées** y figurent : un secteur ou un quartier pas encore converti se traite sur « Zones à convertir » (bandeau conservé) ; les rues restent en coulisse.
- **Imbrication déduite** (`deduireImbrication`, pur, testé) : A s'indente sous B si tous les biens placés de A sont dans B et que B en a strictement plus ; parent = la plus petite zone qui convient (à égalité, la première par nom). Calculée à partir de `zone_biens` (lue page par page, `lireBiensDesZones`), jamais des contours. Deux zones qui ont exactement les mêmes biens ne s'indentent pas ; une zone sans bien n'est sous aucune autre. Le nombre de rues d'une zone est celui des rues de ses biens (carte `carte_biens`), le même que `zone_rues`.
- **Recherche** : par nom de zone, commune ou **nom d'une rue traversée** ; une recherche remet la liste à plat.
- **Bandeau** « N biens sans position ne sont dans aucune zone : Placer les biens » (vers `/carte`, où se lance le placement). Il compte les biens sans position ; les biens « au centre de la commune » (D11) restent signalés par la carte (écart accepté).
- **Fiche zone** (`FicheZone.tsx`) : fil « Zones › Thabor », sous-titre, « Nouvelle campagne ici » (principale), « Modifier le tracé » (`/carte?tracer=<id>`), menu « … » (Modifier : nom, commune, notes ; Archiver). Onglets Vue d'ensemble, Rues, Notes (`?onglet=`). Vue d'ensemble : tuiles Biens connus, Mandats signés, Contacts, Depuis la dernière action (les chiffres de `zones_synthese`, donc ceux de la carte) ; carte Leaflet chargée en différé (`CarteZone`, contour pointillé, biens de la zone en plein, biens autour estompés, sans interaction) ; Biens par situation (les situations de la légende de la carte) ; Biens connus (les six en tête : mandat, estimation, veille, contactés…). Onglet Rues : « Rues traversées » (`zone_rues`, dix par dix), chaque ligne ouvre la fiche de la rue. « Dans : … » est déduit (surtitre).
- **Fiche d'une rue** : même adresse `/zones/:id`, mêmes informations (tuiles, biens par statut, biens connus, onglet Biens par numéro). Plus de « Rangée dans » ; le surtitre dit « Rue · commune · dans » suivi des zones qui la contiennent ; **plus de fil d'Ariane vers Zones** (la liste ne contient plus de rues) : on revient par le retour du navigateur.
- **Secteur ou quartier pas encore converti** : sa fiche reste ouverte (tuiles, biens par statut, notes) avec un bandeau vers la conversion ; elle n'a plus d'onglet Rues ni de regroupement. Archiver reste soumis au refus de la base s'il contient encore des zones.
- **Liens** : `cheminZone(id)` fabrique `/zones/:id` pour tous (liste, fiche, campagne, rue du bien, rues traversées), testée ; les redirections `/plus/prospection/zones…` et l'entrée « Zones » de la navigation et de ⌘K sont inchangées (description : « Vos zones dessinées sur la carte »).
- **Le bien** : `LienRueBien` montre la rue puis « Zones : A, B » (lien vers chaque fiche), d'après `zone_biens`, sur la fiche et dans Modifier le bien.
- **Supprimé** : `FenetreRegrouper`, `FenetreChoixRegroupement`, les onglets Secteurs / Quartiers / Rues seules, la création d'un quartier ou d'un secteur, « Rangée dans », `zonesARegrouper`, `rangerZones`, `parentsPossibles`, `ancetresZone`, `filtrerArbre`, `zoneDansOnglet`, `detailZone`, `ruesDeLaFiche`, et leurs tests. `FenetreZone` ne sert plus qu'à modifier une zone (nom, commune, notes) et à créer une **rue** (mode terrain, « Nouvelle rue »). Gardés jusqu'à I.7 : `construireArbre` et `enfantsZone` (filtre de la carte, reprise, campagnes sur d'anciennes zones) ; `parent_id` reste en base.

## Réalisation de l'étape I.7 (nettoyage, recette, version 4.1.0)

Migration `0050_zones_nettoyage` (projet de test le 21/12/2026, projet réel le 22/12/2026) : types `rue` et `zone` seulement, `parent_id` et son arbre retirés, `zones_verifier` et `zones_synthese` réécrits (voir [donnees.md](donnees.md), « Nettoyage »). Les secteurs et quartiers archivés par « Ne pas reprendre » sont supprimés s'ils ne sont référencés par rien, sinon gardés en zone archivée « à valider ». Un secteur ou un quartier encore actif arrête la migration.

Le code de la reprise (étape I.3 : propositions de contour, page « Zones à convertir », conversion, `?reprendre=`) et du filtre « par l'arbre » (`zonesContenues`) est retiré ; la miniature d'une zone garde son dessin dans `vignette.ts`. `/zones/reprise` renvoie à `/zones`. Les écarts et mesures sont dans [recette-zones-dessinees.md](recette-zones-dessinees.md).
