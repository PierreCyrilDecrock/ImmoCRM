# ImmoCRM — Recette de l'historique (étape J.12, version 4.3.0)

Recette du 01/01/2027. Elle vérifie toute la phase J, étapes J.0 à J.11, d'après [historique.md](historique.md) et les choix d'affichage de l'étape J.7.

## 1. En bref

- **Les 57 lignes et les 3 listes sont enregistrées** comme prévu. 19 lignes s'affichent sur une page et 8 en graphique ; les autres sont gardées sans être montrées, selon vos choix.
- **Un vrai défaut de vie privée, corrigé.** Après une suppression définitive, des textes de la personne restaient dans 12 tables ; après une anonymisation, dans 5. La migration `0066_effacement_complet` les efface. Appliquée le 01/01/2027 sur le projet de test, puis sur le projet réel avec votre accord.
- **Deux défauts d'affichage, corrigés** : la durée d'une étape reprise après une perte, et deux points de suite en fin de phrase.
- **Aucune migration ne manque sur le projet réel** : sa structure est celle des 65 migrations `0001` à `0065`. Aucune fiche n'a été lue.
- **Sauvegarde puis restauration du projet de test** : 36 lignes d'historique avant, 36 après, identiques, aucune en double.
- **Rien n'a bougé ailleurs** : tableau de bord, relances, effort et finances donnent les mêmes chiffres avec et sans l'historique.
- **Place** : environ 26 Mo après trois ans très chargés, soit 5 % de l'offre gratuite de Supabase.

## 2. Comment la recette a été faite

| Repère | Moyen |
| --- | --- |
| **N** | Au navigateur, avec le vrai site construit et une base locale montée avec toutes les migrations |
| **B** | Par un test de la base (`supabase/tests/`) |
| **T** | Par un test automatique (Vitest) |
| **C** | Par lecture du code |

**Un écart avec la demande.** Le dossier fictif n'a pas été déroulé sur le projet de test mais sur une base locale à la structure identique : la recette fait « passer le temps » en reculant les dates de l'historique, ce que le projet de test interdit (l'historique y est en lecture seule). Le projet de test a servi aux tests de sécurité, à la sauvegarde et à la restauration.

**Ce que la recette n'a pas vu** : votre téléphone, le fond de carte réel, et le contenu du projet réel.

## 3. Le dossier fictif

| Saisi | Relu à l'écran | Verdict |
| --- | --- | --- |
| Contact venu de la pige, accord d'appel noté | Accord daté, puis la suite des accords dans « Détail » | conforme |
| Estimation 280 à 295 k€, puis 285 à 300 k€ ; prix espéré 320, puis 305 k€ | « L'écart est passé de 25 000 € à 5 000 € » | conforme |
| Projet perdu après 9 jours en Suivi, repris 20 jours plus tard | 20 jours « perdu puis repris », mis à part des étapes | conforme, après correction de la durée en cours |
| Mandat simple à 299 000 €, puis avenant à 285 000 €, motif « Retours des visites » | Deux prix, le motif, « par avenant », − 4,7 % | conforme |
| Tâche reportée deux fois | « Reportée 2 fois, prévue au départ le 8 janvier » | conforme |
| Visite, puis refus avec deux points négatifs | Compte rendu et raisons repris, avec la précision | conforme |
| Offre à 265, 280, 272 puis 276 k€ | « 4 tours en 8 jours » | conforme |
| Acte repoussé deux fois, prêt repoussé une fois | « Repoussée 2 fois », « Repoussée une fois », dates de départ justes | conforme |
| Acte, puis 7 000 € encaissés | Vente « Vendue » ; 7 000 € dans Revenu et dans Commissions et frais | conforme |

La fiche du bien résume : « Vendu 106 jours après le repérage · mis en vente en 40 jours, sous offre 24 jours après ». Aucune erreur dans la console du navigateur.

## 4. L'inventaire, ligne par ligne

« Enregistré » a été contrôlé de deux façons : les colonnes suivies par la base sont celles de la référence, table par table, et `supabase/tests/historique.sql` donne 81 vérifications sur 81.

| N° | Page et élément | Enregistré | État | Preuve et remarque |
| --- | --- | --- | --- | --- |
| 1 | Fiche contact, température | oui | écarté de l’écran (J.7), en réserve pour un graphique | B |
| 2 | Fiche contact, consentement aux appels | oui | **affiché**, vérifié | Suite des accords et refus, datée, dans « Détail ». N, B |
| 3 | Fiche contact, prochaine action, et liste « Sans prochaine action » | oui | écarté de l’écran (J.7), en réserve pour un graphique | B |
| 4 | Fiche contact, rôles et étiquettes | oui | écarté de l’écran (J.7), sans graphique prévu | B |
| 5 | Fiches archivées puis restaurées (contacts, biens, projets) | oui | écarté de l’écran (J.7), sans graphique prévu | B |
| 6 | Fiche bien, statut | oui | **affiché**, vérifié | « Vendu 106 jours après le repérage · mis en vente en 40 jours, sous offre 24 jours après ». N, B, T |
| 7 | Fiche bien, Vue d’ensemble, historique des prix | oui | **affiché**, vérifié | Mandat 299 000 €, puis avenant 285 000 € « Retours des visites », − 4,7 %. N, B |
| 8 | Carte du secteur, onglet Prospection, couleur des biens | Rien à noter (lit la ligne 6) | **affiché en graphique**, vérifié | Curseur au 31 décembre 2026 : le bien ajouté depuis disparaît, aucune création possible. N, T |
| 9 | Fiche bien, Détails et photos, DPE et GES | oui | écarté de l’écran (J.7), sans graphique prévu | B |
| 10 | Projets, onglet Vendeurs, et fiche projet, frise des étapes | oui | **affiché**, vérifié, corrigé en recette | 5 j, 6 j, puis 9 j en Suivi, et la période perdue à part. **Corrigé en recette** : la durée de l’étape en cours après une reprise (section 9). N, B, T |
| 11 | Fiche projet, « Perdu… », « À recontacter… » et « Remettre dans le pipeline » | oui | **affiché**, vérifié | « Perdu le…, à l’étape Suivi », motif gardé après la reprise. N, B ; « Déjà repris une fois » : T |
| 12 | Fiche projet, estimation basse et haute, prix espéré | oui | **affiché**, vérifié | « L’écart est passé de 25 000 € à 5 000 € ». N, B, T |
| 13 | Fiche projet, motif de la vente et échéance souhaitée | oui | **affiché**, vérifié | « Repoussée une fois ». N, B, T |
| 14 | Fiche projet, autres agences et mandat ailleurs | oui | écarté de l’écran (J.7), sans graphique prévu | B |
| 15 | Projets, onglet Acquéreurs, et fiche projet, frise des étapes | oui | **affiché**, vérifié, corrigé en recette | Durées dans la frise et détail. Même correction que la ligne 10. N, B, T |
| 16 | Fiche projet, « Perdu… », « À recontacter… » et reprise | oui | **affiché**, vérifié | Même écran que la ligne 11. B, T |
| 17 | Fiche projet, onglet Sa recherche | oui | **affiché**, vérifié | « Assouplie… budget + 15 000 €, 10 m² de moins ». N, B, T |
| 18 | Fiche projet, financement, accord de principe et apport | oui | écarté de l’écran (J.7), en réserve pour un graphique | B |
| 19 | Fiche projet, Biens proposés, réaction | oui | écarté de l’écran (J.7), en réserve pour un graphique | B |
| 20 | Offres (fiche projet d’achat et fiche bien), réponse du vendeur | oui | **affiché**, vérifié | « 4 tours en 8 jours » : 265, 280, 272 puis 276 k€. N, B |
| 21 | Fiche mandat, Le contrat, honoraires | oui | écarté de l’écran (J.7), en réserve pour un graphique | B |
| 22 | Fiche mandat, « Modifier le mandat… » (type, dates, reconduction) | oui | écarté de l’écran (J.7), sans graphique prévu | B |
| 23 | Fiche mandat, Mise en vente, étapes cochées | oui | écarté de l’écran (J.7), en réserve pour un graphique | B |
| 24 | Fiche vente, Échéancier (prêt, conditions, acte) | oui | **affiché**, vérifié | Acte « Repoussée 2 fois », prêt « Repoussée une fois », dates de départ justes. N, B, T |
| 25 | Fiche vente, Honoraires, et « Modifier » | oui | écarté de l’écran (J.7), en réserve pour un graphique | B |
| 26 | Fiche vente, Pièces du dossier | oui | écarté de l’écran (J.7), sans graphique prévu | B |
| 27 | Page Ventes, colonnes, et fiche vente, étapes | oui | écarté de l’écran (J.7), en réserve pour un graphique | B |
| 28 | Reports de tâches (Aujourd’hui, Tâches et agenda, onglet Tâches des fiches) | oui | **affiché**, vérifié | « Reportée 2 fois, prévue au départ le 8 janvier ». N, B, T |
| 29 | Tâches et agenda, onglet Terminées, « Rouvrir » | oui | écarté de l’écran (J.7), sans graphique prévu | B |
| 30 | Aujourd’hui, onglet Alertes (traitée ou reportée) | oui | écarté de l’écran (J.7), en réserve pour un graphique | B |
| 31 | Pige, fiche annonce, prix | oui | **affiché**, vérifié | « Prix baissé 3 fois : − 21 000 € », les quatre prix au toucher. N, B, T |
| 32 | Pige, fiche annonce, réponse obtenue et date de rappel | oui | écarté de l’écran (J.7), en réserve pour un graphique | B |
| 33 | Fiche zone, contour sur la carte | oui | **affiché en graphique**, vérifié | Repère sur la courbe de la zone quand le contour change. B, T |
| 34 | Zones et fiche zone, compteurs (biens, contacts, mandats, ventes) | oui | **affiché en graphique**, vérifié | Décembre : 13 biens, janvier : 14, comme les photos en base. N, B, T |
| 35 | Fiche campagne, « Modifier » (dates, exemplaires, objectif) | oui | écarté de l’écran (J.7), en réserve pour un graphique | B |
| 36 | Tableau de bord, Effort, graphique des dernières semaines | Rien à noter (lit la ligne 37) | **affiché en graphique**, vérifié | Chaque semaine face à l’objectif d’alors. N, T |
| 37 | Objectifs (honoraires, taux, effort) | oui | **affiché en graphique**, vérifié, corrigé en recette | « Il est passé de 30 à 40 appels la semaine du 23 nov. » **Corrigé en recette** : deux points de suite en fin de phrase. N, B, T |
| 38 | Tableau de bord, Transformation | Rien à noter (lit les lignes 10, 11, 15 et 16) | **affiché en graphique**, vérifié | Durée de chaque étape et projets perdus : mêmes jours que la fiche du projet. N, T |
| 39 | Tableau de bord, Revenu, encaissements attendus | oui | **affiché en graphique**, vérifié | Prévision gardée chaque semaine ; premier mois comparable : février 2027. N, B, T |
| 40 | Tableau de bord, Hygiène (sans prochaine action, retards, vendeurs sans compte rendu) | oui | **affiché en graphique**, vérifié, corrigé en recette | Trois courbes, égales aux photos en base. Même correction de ponctuation que la ligne 37. N, B, T |
| 41 | Revue du vendredi et Revues passées | oui | **affiché**, vérifié | Chiffres figés relus dans Revues passées. N, B, T |
| 42 | Journal et onglet Activité des fiches | Rien à noter (lit tout le reste) | **affiché**, vérifié | Étapes, perte, reprise, statuts, prix et températures, sans doublon avec les échanges ; pastille éteinte, le Journal est identique. N, T |
| 43 | Commissions et frais, colonnes Prévu et Écart | Rien à noter (lit la ligne 25) | écarté de l’écran (J.7), en réserve pour un graphique | T |
| 44 | Formation et échéances, « Reporter la date de fin » (assurance, habilitation) | oui | écarté de l’écran (J.7), sans graphique prévu | B |
| 45 | Réglages, délais de relance et automatisations | oui | écarté de l’écran (J.7), sans graphique prévu | B |
| 46 | Fiches inactives, « J’ai fait le tri » | oui | écarté de l’écran (J.7), sans graphique prévu | B |
| 47 | Fiche contact, source, détail, campagne d’origine et « recommandé par » | oui | écarté de l’écran (J.7), en réserve pour un graphique | B |
| 48 | Fiche contact, « client existant » | oui | **affiché**, vérifié | « Devient client », daté, dans « Détail ». N, B |
| 49 | Campagnes, annonces de pige et zones retirées puis remises | oui | écarté de l’écran (J.7), sans graphique prévu | B |
| 50 | Fiche projet de vente, date de l’estimation et date de remise de l’avis de valeur | oui | **affiché**, vérifié | Dates de l’avis dans le détail de l’estimation. N, B |
| 51 | Fiche projet d’achat, « doit vendre avant d’acheter » | oui | écarté de l’écran (J.7), en réserve pour un graphique | B |
| 52 | Fiche projet d’achat, Biens proposés, date et prix de la proposition | oui | écarté de l’écran (J.7), en réserve pour un graphique | B |
| 53 | Fiche vente, dates du compromis et de sa notification, case « sans prêt » | oui | écarté de l’écran (J.7), sans graphique prévu | B |
| 54 | Fiche vente, vigilance sur l’origine des fonds | oui | écarté de l’écran (J.7), sans graphique prévu | B |
| 55 | Fiche mandat, date de signature, « signé hors établissement » et demande expresse | oui | écarté de l’écran (J.7), sans graphique prévu | B |
| 56 | Fiche bien, prix effacé | oui | **affiché**, vérifié | « Prix effacé », daté, dans l’historique des prix. N, B |
| 57 | Réglages, durée d’inactivité, et Formation et échéances, objectif annuel d’heures | oui | écarté de l’écran (J.7), sans graphique prévu | B |

| Liste ajoutée | Enregistré | État | Preuve |
| --- | --- | --- | --- |
| Motif de la vente | oui | écarté de l'écran d'historique (J.7), en réserve | N pour le choix, B |
| Points négatifs d'une visite | oui | écarté de l'écran d'historique (J.7), en réserve | N pour le choix, B |
| Raison d'un refus | oui | écarté de l'écran d'historique (J.7), en réserve | N pour le choix, B |

Le motif d'un changement de prix est compté à la ligne 7.

## 5. Vie privée

Un contact fictif reçoit un dossier complet, vendeur et acquéreur, où chaque texte porte un mot repère. On cherche ensuite ce mot, son téléphone et son identifiant dans **toutes les colonnes de toutes les tables**.

| Geste | Avant la correction | Après la migration 0066 |
| --- | --- | --- |
| Suppression définitive | Textes restés dans 12 tables (mandats, avenants, comptes rendus, tâches, échanges, échéances, pièces, prix, pige…) | aucune trace |
| Anonymisation | Textes restés dans 5 tables (tâches et échanges reliés au seul projet, conditions suspensives, lignes ajoutées aux listes de mise en vente et de pièces) | aucune trace |
| Fusion, puis suppression ou anonymisation | Mêmes restes | aucune trace |

Le téléphone et les identifiants ne laissaient aucune trace. Nouveau test permanent : `supabase/tests/vie-privee.sql`, 18 vérifications sur 18. Les mêmes gestes, faits au navigateur, ne laissent rien non plus dans l'export complet.

**Ce qui n'est pas effacé** : un nom que vous auriez écrit ailleurs que dans le dossier de la personne, c'est-à-dire dans la note d'une autre fiche, dans une note de revue, ou dans un échange ou une tâche reliés **au bien seul**. Les sauvegardes chiffrées gardent aussi l'ancienne version 90 jours.

## 6. Sécurité, export, sauvegarde

| Contrôle | Résultat |
| --- | --- |
| Lecture sans session ou par un autre compte, projet de test | « OK » sur les 38 tables et les 2 espaces de fichiers |
| Écriture, même contrôle | « OK » sur les 40 ; l'historique refuse aussi l'écriture à votre propre compte |
| Alertes Supabase, test et réel | Les trois déjà connues, aucune nouvelle |
| Export complet | 35 tables, même nombre de lignes que la base ; historique, tours d'offre et photos des chiffres compris |
| Sauvegarde puis restauration du projet de test | 36 lignes d'historique, empreinte identique, aucune en double ; un changement fait entre les deux a bien disparu |

L'export n'inclut pas, comme avant, le lien secret de l'agenda, les alertes reportées et le rattachement des biens aux zones, que la base recalcule.

## 7. Non-régression

**Dans la base.** Un même scénario de 40 dossiers a été joué sur une base arrêtée à la migration `0059` (avant la phase J) et sur une base à jour. 21 calculs (effort, tableau de bord, sources, relances, alertes, échéances, carte, zones, rapprochements…) et 35 tables ont été comparés : **identiques**, à une différence voulue près, le motif de vente devenu un choix de liste (étape J.4).

**À l'écran.** 17 pages ont été relevées avec l'historique, puis après l'avoir vidé. Seuls changent les blocs faits pour lui : les changements du Journal et la durée des étapes dans Transformation.

**Anciennes adresses.** 23 anciennes adresses ouvertes au navigateur mènent à la bonne page ; les 44 lignes du plan des adresses sont aussi testées (`redirections-plan.test.ts`).

## 8. Rapidité et place

Temps d'un enregistrement dans la base locale, médiane de trois séries de 400 :

| Geste | Sans l'historique | Avec |
| --- | --- | --- |
| Créer un contact | 0,4 ms | 0,8 ms |
| Changer une température | 0,3 ms | 0,6 ms |
| Créer un bien | 0,3 ms | 0,5 ms |
| Changer un prix | 0,3 ms | 0,3 ms |
| Créer un projet | 0,1 ms | 0,5 ms |
| Changer d'étape | 0,1 ms | 0,3 ms |

Avec 31 000 lignes d'historique, lire la vie d'une fiche prend 1 à 3 ms, et le fil du Journal 11 ms. À l'usage, rien de tout cela ne se sent.

**La place.** 600 dossiers complets, du premier contact à la vente, ont produit 31 322 lignes et 17 Mo : 52 lignes par dossier, 556 octets par ligne, index compris.

| Hypothèse sur trois ans | Lignes | Place | Part des 500 Mo |
| --- | --- | --- | --- |
| 300 dossiers complets par an | 47 000 | 26 Mo | 5 % |
| Le double | 94 000 | 52 Mo | 10 % |

L'offre gratuite de Supabase permet 500 Mo de base par projet, d'après [sa page de tarifs](https://supabase.com/pricing), relue le 01/01/2027. Réglages → Données et sauvegarde montre la place prise et prévient à 80 %.

## 9. Défauts trouvés et corrigés

| Défaut | Correction | Test |
| --- | --- | --- |
| Textes d'une personne restés après suppression ou anonymisation | Migration `0066_effacement_complet` | `supabase/tests/vie-privee.sql` |
| Projet perdu puis repris : l'étape en cours affichait 29 jours au lieu de 9, pause comprise, contre la règle de la référence | La frise de la fiche compte le temps réellement passé dans l'étape | `vie.test.ts`, `pipeline-vendeur.test.ts`, `etapes.test.ts` |
| « … la semaine du 23 nov.. » et « du 28 déc.. » dans le tableau de bord | Un seul point | `courbes-hygiene.test.ts`, `objectifs-en-vigueur.test.ts` |

## 10. Ce qui reste

**Migration `0066` : rien à faire.** Elle est en place depuis le 01/01/2027 sur le projet de test, puis sur le projet réel : fonctions et droits identiques à ceux de la base locale, aucune alerte nouvelle. Sur le test, un essai de suppression puis d'anonymisation d'un contact fictif, annulé, n'a laissé aucune trace. Une fiche supprimée ou anonymisée **avant** cette date peut avoir laissé des textes : la migration ne reprend pas le passé.

**Décidé le 01/01/2027**, après la recette :

1. Échanges et tâches reliés au bien seul : ils restent quand le propriétaire est supprimé. Ils peuvent parler d'autres personnes ; à vous de les relire.
2. L'alerte « l'étape traîne » et l'ancienneté ne comptent plus la pause d'un projet repris : la même durée sur la fiche, le pipeline, les fiches Contact et Bien et le mandat (`lireJoursEtape`, testé). Une étape quittée puis reprise additionne ses passages.
3. Une tâche « Proposer ce bien » est annulée quand le bien passe « Vendu » (migration `0067_tache_proposer_apres_vente`, test `supabase/tests/tache-proposer.sql`). Une tâche écrite à la main reste à faire. **À appliquer** sur le projet de test, puis sur le projet réel avec votre accord.

**Bon à savoir.** Les migrations `0013`, `0014`, `0015`, `0060`, `0063`, `0064`, `0065` et `0066` ont été passées à la main sur le projet réel : elles y sont, mais pas dans la liste des migrations de Supabase. N'y lancez jamais de mise à jour automatique.

## 11. À vérifier par vous, au téléphone

Sur le projet de test, avec des noms inventés.

1. Créez un contact, son bien et un projet de vente ; notez une estimation et un prix espéré, puis changez le prix espéré **le lendemain**. Un changement corrigé le jour même ne laisse pas de trace : c'est voulu.
2. Passez le projet à Estimation, marquez-le « Perdu… », puis regardez Projets → Perdus : la date et l'étape. Remettez-le dans le pipeline.
3. Signez un mandat, puis faites un avenant de baisse de prix avec un motif : la fiche du bien montre les deux prix et le motif.
4. Notez une visite avec un refus, puis une offre et deux contre-propositions : « 3 tours ».
5. Acceptez, passez au compromis, repoussez la date de l'acte : « Repoussée une fois ».
6. Dans le Journal, allumez la pastille **Changements** : tout ce qui précède y est.
7. Carte du secteur → **À une date** : glissez le curseur au doigt.
8. Réglages → Données et sauvegarde → **Exporter toutes mes données**, ouvrez le fichier et cherchez « historique » : vos changements y sont.
