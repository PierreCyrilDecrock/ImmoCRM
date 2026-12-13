# ImmoCRM — Recette de la version 3

Faite le 13 décembre 2026 (étape 3.8). La version 3 porte le numéro **3.0.0**.

Ce document confronte le [cadrage](cadrage.md) à ce qui a été construit pour la version 3, détaille le jeu fictif qui vérifie chaque indicateur et ses résultats calculés à la main, rend compte des mesures de performance et des vérifications de sécurité, liste les écarts corrigés, et se termine par le scénario manuel d'une revue du vendredi.

États : **fait** (conforme au cadrage), **fait, choix** (conforme, avec un choix à confirmer), **prévu V4** (le cadrage le range lui-même dans une version suivante).

## 1. Ce que la version 3 devait contenir

Le cadrage (section Priorisation) fixe la V3 : tableau de bord, objectifs, suivi des sources, zones et campagnes de prospection, carte du secteur. Objectif : décider avec des chiffres. Critère de réussite : **la revue du vendredi se fait entièrement dans le CRM**.

### Tableau de bord

Plus → Tableau de bord. Chaque chiffre ouvre la liste des dossiers qui le composent.

| Volet | État | Où, ou pourquoi |
| --- | --- | --- |
| Effort : appels, portes, contacts, estimations par semaine, face à l'objectif | fait | Étape 3.2 ; semaine en cours, 12 semaines, répartition du temps ; ligne compacte en tête d'Aujourd'hui |
| Transformation : estimations → mandats → ventes, exclusifs, visites par offre, délai de vente, étape où l'on perd | fait | Étape 3.3 ; « 2 sur 3 » au lieu d'un pourcentage sous cinq dossiers tranchés, motifs de perte |
| Revenu : attente d'acte, portefeuille, encaissé de l'année, trésorerie à 3 et 6 mois | fait | Étape 3.3 ; portefeuille pondéré par le taux de transformation (réel, ou celui des objectifs) |
| Sources : mandats et ventes par origine | fait | Étape 3.4 ; avec les honoraires, le délai de réponse aux demandes entrantes, les prescripteurs |
| Hygiène : contacts sans action, tâches en retard, vendeurs sans compte rendu | fait | Étape 3.4 ; trois compteurs menant à leur liste, repris à l'étape 4 de la revue |

### Objectifs

| Point du cadrage | État | Où, ou pourquoi |
| --- | --- | --- |
| L'objectif annuel remonte le pipeline : euros → ventes → mandats → estimations → contacts par semaine | fait | Étape 3.1 ; Plus → Objectifs, calcul écrit pas à pas, arrondi au-dessus |
| Recalcul avec les taux réels dès quelques mois de données | fait, choix | Après trois mois de données, taux des 12 derniers mois proposés un par un ; jamais appliqués sans vous |

### Suivi des sources, zones, campagnes, carte

| Point du cadrage | État | Où, ou pourquoi |
| --- | --- | --- |
| Zones de prospection (rue, quartier, secteur) | fait | Étape 3.5 ; chaque bien rangé seul dans sa rue, compteurs cumulés vers le haut |
| Campagnes : porte-à-porte, boitage, pige, avec leur bilan | fait | Étape 3.6 ; mode terrain, une porte en un geste |
| Carte du secteur : en mandat, vendu, propriétaire en veille, jamais contacté | fait | Étape 3.7 ; « propriétaire en veille » complété par cette recette (section 5) |
| Compteur d'effort hebdomadaire à côté des résultats | fait | Étape 3.2 ; Aujourd'hui et tableau de bord |
| Revue du vendredi dans le CRM | fait | Étape 3.4 ; cinq étapes, revues passées relisibles |

## 2. Les tableaux du cadrage, ligne par ligne

### « Tableaux de bord et indicateurs »

| Question | Indicateurs | État | Vérifié par le jeu fictif (section 3) |
| --- | --- | --- | --- |
| Effort | Appels de prospection, portes frappées, nouveaux contacts, estimations réalisées, par semaine, comparés à l'objectif | fait | 3 appels, 4 portes, 7 contacts, 1 estimation la semaine dernière ; objectif 5, 4, 7, 1 |
| Transformation | Estimations → mandats, part d'exclusifs, mandats → ventes, visites par offre, délai moyen de vente | fait | 2 sur 3, 1 exclusif sur 2, 1 sur 1 tranché, 3 visites pour 1 offre, 11 jours |
| Revenu | Honoraires signés en attente d'acte, potentiels du portefeuille, encaissé de l'année | fait | 10 500 € en attente, 7 000 € de portefeuille (4 200 € pondéré), 0 € encaissé |
| Sources | Mandats et ventes par origine de contact | fait, choix | Pige 1 mandat ; recommandation 1 mandat, 1 vente, 10 500 € ; rapportés à l'origine du vendeur |
| Hygiène | Contacts sans prochaine action, tâches en retard, vendeurs sans compte rendu récent | fait | 6, 1, 1 (Anne Fauxpige, sans compte rendu depuis 40 jours) |
| — | Calcul qui part de l'objectif annuel et remonte le pipeline, recalculé avec les taux réels | fait | 60 000 € → 10 ventes → 17 mandats → 34 estimations → 340 contacts ; taux réels 12,5 %, 100 %, 50 % |

### « Suivi de prospection »

| Source | Enregistré | Mesuré | État |
| --- | --- | --- | --- |
| Pige | Annonce, prix, date du premier appel, réponse obtenue (Plus → Prospection → Pige) | Appels passés, rendez-vous obtenus (bilan de la campagne) | fait |
| Porte-à-porte | Rue, numéro, résultat de la porte ; personne rencontrée par « Contact créé » ; intérêt par le résultat | Portes frappées, contacts créés (bilan, effort de la semaine) | fait |
| Boitage | Zone, date, support, nombre d'exemplaires | Retours par campagne : contacts rattachés ÷ exemplaires | fait, choix |
| Recommandation | Qui a recommandé qui (champ « Recommandé par ») | Meilleurs prescripteurs, remerciements à faire (volet Sources) | fait, choix |
| Demandes entrantes | Portail d'origine, bien concerné | Délai de première réponse, moyenne et détail | fait |
| Réseaux sociaux et site | Canal d'origine ; publication ou formulaire dans le détail de la source | Contacts par canal (volet Sources) | fait, choix |
| Sphère personnelle | Lien (famille, amis, anciens clients) | Proches sans nouvelles depuis 90 jours | fait |

| Température et travail de secteur | État | Où |
| --- | --- | --- |
| Chaud, tiède, froid, veille et leur rythme de relance | fait | Version 1 (étape 1.8), modifiable au cas par cas |
| Carte du secteur, couleur de chaque bien connu | fait | Étape 3.7 et migration 0042 |
| Compteur d'effort hebdomadaire | fait | Étape 3.2 |
| « Un contact n'a aucune prochaine action : le signaler dans la revue du vendredi » (tableau des automatisations) | fait | Étape 4 de la revue (Hygiène), compteur du tableau de bord |

Hors V3, comme le prévoit le cadrage : notes vocales, envois groupés, lettre de secteur (version 4).

## 3. Chaque indicateur, vérifié contre un jeu fictif

Deux tests, sur le même jeu, aux résultats calculés à la main **avant** de lancer les fonctions :

- `supabase/tests/indicateurs-v3.sql` interroge les **fonctions de la base** (25 vérifications). Il crée un compte temporaire vide, s'y place (les règles d'accès ne lui montrent que ses fiches), saisit le jeu, lit chaque fonction, puis **annule tout**. À lancer sur le projet de test seulement. Résultat le 13/12/2026 : **25 OK** sur le projet de test (et sur une base locale montée avec les 42 migrations) ; le compte temporaire n'a laissé aucune trace (toujours un seul compte).
- `src/features/tableau-de-bord/recette-v3.test.ts` part des lignes que renvoient ces fonctions et vérifie **ce que l'écran affiche** (22 tests) : pourcentages, objectifs, trésorerie, taux de retour, couleurs de la carte.

### Le jeu

Dates relatives au jour du test : **J** aujourd'hui, **L** le lundi de la semaine en cours. Ville inventée « Fauxville » (99999), deux rues : R1 rue des Faux-Essais et R2 avenue des Fictions, dans un quartier Q1, dans un secteur S1.

| Contact | Origine | Rôle dans le jeu |
| --- | --- | --- |
| C1 Anne Fauxpige | Pige, créée L-7 | Vendeuse de B1, mandat simple M1 signé J-40 (10 000 €), aucun compte rendu ; tâche à J-2 |
| C2 Bruno Fauxporte | Porte-à-porte, L-6 | Contact créé à la porte « 5 » ; projet PV3 sur B8 perdu (vente entre particuliers) |
| C3 Chloé Fauxboitage | Boitage K2, L-5 | Température veille, propriétaire de B6 |
| C4 Denis Fauxboitage | Boitage K2, cette semaine | Appelé lundi |
| C5 Emma Fauxsphere | Sphère, J-400 | Propriétaire de B5, a recommandé C6, jamais remerciée |
| C6 Fabien Fauxreco | Recommandation (C5), L-4 | Vendeur de B2, mandat exclusif M2 signé L-20 (300 000 € à 5 %), compte rendu J-3 ; tâche à J+3 |
| C7 Gaëlle Fauxdemande | Demande entrante, L-3 à 9 h | Rappelée à 9 h 45 |
| C8 Hugo Fauxacheteur | Réseaux sociaux et site | Demande reçue J-30 à 10 h, rappelé à 14 h ; B2 proposé L-13, visité L-12, offre L-10 acceptée L-9 (vente V1 : 15 000 €, part 10 500 €, acte J+60) ; tâche à J+1 |
| C9 Inès Fauxnotaire | Sans origine (notaire), L-2 | Appel de suivi |

Biens : B1 5, B2 7 bis, B3 3, B4 1 rue des Faux-Essais ; B5 2, B6 4, B7 6, B8 8 avenue des Fictions. Six sont placés sur la carte (B7 et B8 ne le sont pas). Campagnes : K1 porte-à-porte sur R1 (portes 1 absent, 3 pas intéressé, 5 contact créé, 7 bis à revoir la semaine dernière ; 9 absent lundi), K2 boitage 200 exemplaires, K3 pige (deux annonces, celle d'Anne rappelée aujourd'hui : rendez-vous).

### Le calcul à la main

**Effort de la semaine dernière (L-7 à L-1).** Appels de prospection : Anne L-7 et L-6 (pas encore de projet ces jours-là), Gaëlle L-3 = **3** ; l'appel à Inès (notaire) et celui à Hugo (projet d'achat) sont du suivi. Portes : **4**. Nouveaux contacts : C1, C2, C3, C6, C7, C8, C9 = **7**. Estimation : Fabien L-4 = **1**. Temps : prospection 10 + 5 + 4 × 5 = **35 min** ; rendez-vous (estimation) **60** ; visites 2 × 30 = **60** ; suivi 15 + 5 = **20** ; administratif **10** ; l'appel à Gaëlle n'a pas de durée (**1** sans durée). Total 185 min : 19 %, 32 %, 32 %, 11 %, 5 %.

**Semaine en cours.** Denis : 1 appel, 1 contact ; porte « 9 » : 1 porte ; temps de prospection 5 + 2 = **7 min**. Sur 12 semaines, 9 sont vides et restent affichées à zéro.

**Objectifs.** Objectif saisi : 60 000 €, honoraires moyens 6 000 €, taux 10 % (contact → estimation), 50 % (estimation → mandat), 60 % (mandat → vente). 60 000 ÷ 6 000 = **10 ventes** ; ÷ 0,6 = 16,7 → **17 mandats** ; ÷ 0,5 = **34 estimations** ; ÷ 0,1 = **340 contacts**. Par semaine : 340 ÷ 52 = 6,5 → **7 contacts**, 34 ÷ 52 → **1 estimation**, avec l'effort fixé à **5 appels** et **4 portes**. Taux réels sur 12 mois : 8 contacts (Emma, J-400, est hors période), 1 estimation notée au journal, 2 mandats, 1 vente : 1 ÷ 8 = **12,5 %** ; 2 ÷ 1 = 200 %, **plafonné à 100 %** ; 1 ÷ 2 = **50 %**. Ils sont proposés : la première fiche date de plus de trois mois.

**Transformation (12 mois).** Trois projets estimés, deux mandats, un perdu : estimations → mandats **2 sur 3** (motif : vente entre particuliers) ; mandats → ventes **1 sur 1 tranché** (M1 est en cours) ; ventes → actes : rien de tranché, « — ». Moins de cinq dossiers tranchés : pas d'étape « faible » désignée. Exclusifs **1 sur 2**. Visites : deux sur B1, une sur B2, pour une offre : **3 visites par offre**. Délai de vente : M2 signé L-20, offre acceptée L-9 = **11 jours**.

**Revenu.** En attente d'acte : la part de V1, **10 500 €**. Portefeuille : M1 seul (M2 a sa vente), 10 000 € × part moyenne 70 % (10 500 ÷ 15 000) = **7 000 €** ; pondéré par le taux des objectifs (60 %) : **4 200 €**. Trésorerie : V1 à l'acte (J+60) entre dans les 3 mois ; M1 signé J-40, + 90 jours de commercialisation + 90 jours jusqu'à l'acte, tombe entre 3 et 6 mois : **10 500 €** à 3 mois, **10 500 € + 4 200 €** à 6 mois. Encaissé : 0 €.

**Sources (60 jours).** Contacts : boitage 2, pige 1, porte-à-porte 1, recommandation 1, demande entrante 1, réseaux et site 1, non renseignée 1 (Inès) ; sphère 0 (Emma est plus ancienne). Mandats : pige 1 (Anne), recommandation 1 (Fabien). Ventes : recommandation 1, **10 500 €**. Meilleure source : la recommandation. Délais de réponse : Gaëlle **45 min**, Hugo **4 h**, moyenne (45 + 240) ÷ 2 = **2 h 23**. Prescripteurs : Emma → Fabien, 1 mandat, 1 vente, **à remercier**.

**Hygiène.** Contacts sans prochaine action : tous sauf Anne, Fabien et Hugo = **6**. Tâche en retard : celle d'Anne = **1**. Vendeurs sans compte rendu depuis 15 jours : **Anne, depuis le début du mandat (J-40)** ; Fabien en a reçu un J-3.

**Revue.** Seul dossier en cours à passer en revue : la vente de Fabien (les projets sont gagnés ou perdus).

**Zones.** Rue des Faux-Essais : 4 biens (2 repérés, 1 en mandat, 1 sous offre), 3 contacts (Anne, Fabien, Hugo par sa visite), 2 mandats, 1 vente, dernière action aujourd'hui (l'appel de pige d'Anne). Avenue des Fictions : 4 biens (2 repérés, 1 en veille, 1 retiré), 3 contacts (Chloé, Emma, Bruno), aucune action. Quartier et secteur cumulent : 8 biens, 6 contacts, 2 mandats, 1 vente. Numéros dans l'ordre : 1, 3, 5, 7 bis.

**Campagnes.** Porte-à-porte : 5 portes (2 absent, 1 pas intéressé, 1 à revoir, 1 contact créé), 1 contact. Boitage : 2 contacts pour 200 exemplaires = **1 %** de retour. Pige : 2 annonces, 1 appel, 1 rendez-vous, 0 contact créé.

**Carte.** B4 (porte « 1 », absent) : jamais contacté ; B3 (porte « 3 », pas intéressé) : déjà contacté ; B5 (statut veille) et B6 (propriétaire en veille) : propriétaire en veille ; B1 et B2 : en mandat ; 2 biens à placer (B7, B8).

## 4. Performances

Mesurées le 13 décembre 2026 (`supabase/tests/mesures-v3.sql` : chaque fonction appelée cinq fois, médiane, au nom du compte de test).

| Fonction (écran) | Projet de test chargé (1 compte, 5 021 biens, 50 contacts, 2 896 activités) | Base locale volumineuse (30 000 contacts, 32 700 activités, 5 200 biens, 200 mandats, 1 600 tâches) |
| --- | --- | --- |
| `effort_hebdomadaire` (tableau de bord, Aujourd'hui) | 4 ms | 114 ms |
| `objectifs_donnees_reelles` (Objectifs) | 1 ms | 21 ms |
| `pilotage_dossiers` (Transformation, Revenu) | 9 ms | 22 ms |
| `sources_prospection` | 2 ms | 22 ms |
| `demandes_entrantes_delais` | 1 ms | 24 ms |
| `recommandations` | 1 ms | 24 ms |
| `vendeurs_sans_compte_rendu` (Hygiène) | 1 ms | 2 ms |
| `revue_dossiers` (Revue, étape 2) | 8 ms | 24 ms |
| `zones_synthese` (Zones, 213 zones) | 17 ms | 15 ms |
| `campagnes_bilan` (Campagnes) | 2 ms | 1 ms |
| `carte_biens` (Carte, 5 000 points) | 48 ms | 35 ms |

Les fonctions du tableau de bord partent ensemble : la page attend la plus lente, une dizaine de millisecondes sur le projet de test, un dixième de seconde sur un fichier dix fois plus gros que celui d'un mandataire. La carte reçoit 5 000 points en 50 ms ; leur affichage, regroupé en bulles, est resté fluide au navigateur (étape 3.7). Le temps réseau (aller et retour jusqu'au serveur européen) s'ajoute à chaque appel.

## 5. Sécurité

Vérifiée le 13 décembre 2026 sur le projet de test, après la migration 0042.

| Vérification | Résultat |
| --- | --- |
| Lecture (`securite-acces.sql`) : un visiteur sans session et un autre compte connecté | OK sur les **30 tables** (dont les 5 tables de la V3 : `objectifs`, `revues`, `zones`, `campagnes`, `annonces_pige`, toutes avec des lignes) et l'espace des photos |
| Écriture (`securite-ecriture.sql`) : ajout, modification, suppression | OK sur les 31 (30 tables et les photos) |
| Fonctions de la V3 | Les 13 fonctions (`effort_hebdomadaire` … `carte_biens`) s'exécutent avec les droits de l'appelant (les règles d'accès s'appliquent), chemin de recherche vide, fermées aux visiteurs sans session |
| Alertes de sécurité de Supabase | Aucune nouvelle. Restent les trois connues : la table de marque du projet de test sans règle (voulu), `vider_donnees_test` (voulu, refuse hors du projet de test), protection contre les mots de passe compromis désactivée (réglage d'Auth) |
| Tests de recette | Le compte temporaire et le jeu fictif annulés : toujours un seul compte sur le projet de test |
| Dépôt public | Aucune clé ni donnée réelle ajoutée ; les noms du jeu sont inventés |

## 6. Écarts corrigés

| Écart constaté | Correction |
| --- | --- |
| La carte ne montrait « propriétaire en veille » que pour un bien au statut « En veille ». Un bien repéré dont le propriétaire est en température Veille (le cas du cadrage : « propriétaire du secteur sans projet déclaré ») apparaissait « jamais contacté » ou « déjà contacté » | Migration `0042_recette_v3` : `carte_biens` dit, pour chaque bien, si l'un de ses propriétaires est en veille ; la carte le colore « Propriétaire en veille » (sauf s'il est en estimation, en mandat, vendu ou retiré). Test ajouté. Appliquée sur le projet de test, puis sur le projet réel le 13/12/2026 avec votre accord (aucune alerte de sécurité nouvelle) |

## 7. Points à confirmer

- **Appels de prospection** : déduits du journal (personne sans projet ce jour-là, pas un notaire). Un appel à un ancien client pour une recommandation compte comme du suivi.
- **Sources** : mandats et ventes rapportés à l'origine du vendeur ; un remerciement est présumé dès qu'un échange avec le prescripteur est noté après la recommandation.
- **Boitage** : seuls les contacts rattachés à la campagne comptent dans le taux de retour.
- **Taux réels** : un taux qui dépasse 100 % (plus de mandats que d'estimations notées, comme dans le jeu) est ramené à 100 %. Noter chaque estimation au journal donne des taux justes.
- **Objectifs** : par semaine = par an ÷ 52, sans les congés.
- **Revue du vendredi** : la revue en cours est gardée sur l'appareil où elle a commencé.
- **Zones** : la dernière action d'une zone ne compte pas encore les portes frappées (la carte, elle, en tient compte).

## 8. Scénario manuel : une revue du vendredi entièrement dans le CRM

C'est le critère de réussite de la version 3. À faire **un vendredi, sur le projet réel**, avec vos vraies fiches, en 20 minutes, sans carnet ni tableur à côté. Notez tout ce qui vous oblige à sortir du CRM.

**Avant (une fois)**

1. Plus → **Objectifs** : l'objectif d'honoraires de l'année, les honoraires moyens, les taux (ou les taux réels proposés). **Attendu** : l'effort par semaine (appels, portes, contacts, estimations).

**La revue** (Plus → Revue du vendredi, ou la tâche « Revue de la semaine »)

2. **Chiffres** : la semaine face aux objectifs, et la note de la semaine dernière. **Attendu** : les appels, portes et rendez-vous de la semaine y sont, sans rien recompter.
3. **Pipelines** : chaque dossier vendeur, acquéreur, vente. Pour chacun : prévoir une action, ouvrir la fiche, ou « Rien à faire ». **Attendu** : la barre arrive au bout, aucun dossier sans geste.
4. **Retards** : chaque tâche en retard faite, reportée ou annulée. **Attendu** : zéro retard à la fin.
5. **Hygiène** : ouvrir chaque compteur non nul, donner une prochaine action à chaque contact, préparer les comptes rendus vendeurs en attente. **Attendu** : les compteurs baissent.
6. **Prospection** : ouvrir, à côté, Plus → Prospection → **Campagnes** (quel bilan a rendu ?) et la **Carte** (filtrer « Jamais contacté » dans votre zone) ; choisir où aller. Revenir, écrire le plan, ajouter et **bloquer** deux ou trois créneaux. **Attendu** : les créneaux apparaissent dans les tâches et l'agenda du téléphone.
7. Écrire la note de la semaine, **Terminer la revue**. **Attendu** : elle figure dans « Revues passées ».

**Après, pour le pilotage**

8. Plus → **Tableau de bord** : Transformation (où les dossiers se perdent), Revenu (ce qui tombera dans 3 et 6 mois), Sources (où investir le temps). **Attendu** : chaque chiffre ouvre ses dossiers ; aucun ne vous semble faux.

**Réussi si** la revue s'est faite sans autre outil. Sinon, notez ce qui manquait : ce sera une correction avant la version 4.
