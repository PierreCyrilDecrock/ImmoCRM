# ImmoCRM — Recette de la version 2

Faite le 11 décembre 2026 (étape 2.11). La version 2 porte le numéro **2.0.0**.

Ce document confronte le [cadrage](cadrage.md) à ce qui a été construit pour la version 2, rend compte du dossier complet déroulé de bout en bout et des vérifications de sécurité, liste les écarts corrigés, et se termine par le scénario manuel du dossier complet.

États : **fait** (conforme au cadrage), **fait, choix** (conforme, avec un choix à confirmer), **prévu V3/V4** (le cadrage le range lui-même dans une version suivante).

## 1. Ce que la version 2 devait contenir

Le cadrage (section Priorisation) fixe la V2 : mandats et échéances, pipeline transaction, checklists, automatisations de tâches, rapprochement acquéreurs-biens, modèles de messages, synchronisation de l'agenda. Objectif : sécuriser mandats et ventes. Critère de réussite : **aucune échéance manquée sur un trimestre**.

### Mandats et échéances

| Point du cadrage | État | Où, ou pourquoi |
| --- | --- | --- |
| Suivre la vie du mandat sans le rédiger : type, numéro, dates, prix, honoraires | fait | Étape 2.1 ; Plus → Mandats, fiche du mandat |
| Avenants (prix, prolongation) | fait | Fiche du mandat, « Ajouter un avenant » ; le prix du bien suit |
| Loi Hoguet : numéro, type et dates obligatoires avant toute visite | fait | Vérifié par la base, message qui dit ce qui manque ; à faire valider par un juriste |
| Mandat hors établissement : fin de rétractation calculée, diffusion bloquée avant, sauf demande expresse | fait | Bandeau orange sur le bien, le projet et le mandat ; vérifié au dossier (fin le 28/12, Noël et week-end reportent) |
| Alertes à 30 et 15 jours : renouveler, renégocier, clôturer | fait | Étape 2.2 ; bloc Alertes. Depuis cette recette, plus d'alerte une fois le compromis signé |
| Compte rendu au vendeur tous les 15 jours, visites et retours | fait | Étape 2.2 ; page de préparation, texte tiré du modèle, rien n'est envoyé sans vous |
| Vendeurs sans nouvelles depuis 15 jours | fait | Bloc Alertes, vérifié au dossier (17 jours le 28/12) |

### Pipeline transaction

| Point du cadrage | État | Où, ou pourquoi |
| --- | --- | --- |
| Offre acceptée → Compromis → Financement → Acte → Honoraires, critère de sortie à chaque étape | fait | Étape 2.3 ; Pipelines → Transactions, fiche de la vente |
| Offres : montant, conditions, contre-proposition, refus, acceptation | fait | Projet d'achat (onglet Biens proposés) ou fiche du bien |
| Délai de rétractation de l'acquéreur (10 jours) | fait | Calculé, prorogé au jour ouvrable ; le financement est refusé avant sa fin (vérifié). À faire valider par un juriste |
| Échéancier : rétractation, dépôt du prêt, accord de prêt, acte, conditions suspensives | fait | Étape 2.4 ; une tâche par échéance, qui suit |
| Notaires, honoraires prévus (d'après le mandat) et part, honoraires encaissés | fait | Fenêtre d'acceptation (14 756 € calculés au dossier), « Passer à Honoraires encaissés » |
| Annulation (motif gardé), bien remis en mandat, projet d'achat rouvert | fait | « Annuler la vente » (vérifié aux étapes 2.3 et 2.4) |
| Passages de relais : mandat signé → bien visitable ; offre acceptée → transaction | fait | Vérifiés au dossier |

### Checklists

| Point du cadrage | État | Où, ou pourquoi |
| --- | --- | --- |
| Mandat signé → checklist de mise en vente : diagnostics, photos, annonce, panneau, diffusion | fait | Étape 2.5 ; fiche du mandat, une tâche par ligne datée |
| Annonces : mentions obligatoires contrôlées avant « prête » | fait | Refus avec la liste des manques (DPE, GES, statut d'agent commercial), vérifié au dossier |
| Checklist des pièces de la vente, selon le type de bien | fait | Étape 2.4 ; modèles modifiables dans Réglages (2.5) |
| Lutte contre le blanchiment : identité des parties, vigilance sur l'origine des fonds | fait | Fiche de la vente, « Noter la vérification » |

### Automatisations, rapprochement, messages, agenda

| Point du cadrage | État | Où, ou pourquoi |
| --- | --- | --- |
| Automatisations de tâches, jamais d'envoi sans validation | fait | Étape 2.6 ; Réglages → Automatisations, chaque règle activable, délais réglables |
| Rapprochement acquéreurs-biens | fait | Étape 2.7 ; Nouveautés « Biens à proposer », fiche Bien et projet d'achat (100 % au dossier) |
| Modèles de messages préremplis, relus, envoyés d'un geste | fait | Étape 2.8 ; huit modèles ; au dossier, « Demande d'avis client » choisi d'office et rempli |
| Synchronisation avec l'agenda du téléphone | fait, choix | Étape 2.9 ; sens unique, du CRM vers l'agenda (un rendez-vous, ou un flux d'abonnement) |
| Écran Aujourd'hui : alertes hiérarchisées (rétractations, conditions suspensives, mandats, mises en vente, vendeurs sans nouvelles) | fait | Étape 2.10 |
| Envois groupés ciblés, lettre d'information de secteur | prévu V4 | Étape 4.3 (Communication est P3 dans le cadrage) |

## 2. Le tableau « Automatisations et rappels » du cadrage

| Déclencheur | Action automatique | État | Vérifié au dossier |
| --- | --- | --- | --- |
| Une tâche de relance est clôturée | Proposer la relance suivante selon la température | fait (1.8, 2.6) | Boucle de relance à chaque tâche cochée ; « Déjà prévu » quand une action suit |
| Une estimation est réalisée | Tâches à J+2 (avis de valeur) et J+7 (rappel du vendeur) | fait (2.6) | Estimation cochée le 11/12 : avis le 13/12, rappel le 18/12 |
| Un mandat est signé | Checklist de mise en vente | fait (2.5) | 6 lignes, 6 tâches ; diffusion pas avant la fin de la rétractation |
| Un mandat est actif | Compte rendu au vendeur tous les 15 jours | fait (2.2) | Tâche au 26/12, annulée à l'acte |
| Un mandat approche de son terme | Alertes à 30 et 15 jours | fait (2.2, 2.10) | Date simulée au 10/02 : « Finit dans 29 jours », Renouveler, Renégocier, Clôturer |
| Une visite est terminée | Compte rendu à chaud, puis rappel de l'acquéreur à J+1 | fait (2.6) | Compte rendu fait d'office, rappel le 12/12, réaction « Intéressé » dans la sélection |
| Un bien entre en portefeuille ou baisse de prix | Lister les acquéreurs correspondants | fait (2.7) | « Correspond à 100 % », Proposer → tâche du jour |
| Un compromis est signé | Échéancier : rétractation, dépôt du prêt, accord de prêt, acte | fait (2.4) | 4 échéances, 4 tâches ; alertes à 7 jours (date simulée au 15/12) |
| Un acte est signé | Avis client, recommandation, rappels à 6 mois et à l'anniversaire | fait (2.6) | 8 tâches (vendeur et acquéreuse), les deux en veille client ; mandat et bien « Vendus » |
| Un contact n'a aucune prochaine action | Le signaler dans la revue du vendredi | fait, choix (1.8, 2.6) | Contacts → « Sans prochaine action » et bloc Alertes ; la revue du vendredi complète vient à l'étape 3.4 |

## 3. Le dossier complet, de bout en bout

Déroulé le 11 décembre 2026 avec le navigateur automatisé (taille d'un iPhone 13), dans l'application réelle, sur un dossier fictif : **Lucien Fauxvendeur** vend sa maison du 7 rue des Essais à Oullins, **Inès Fauxacheteur** l'achète.

**Où.** Supabase est désormais joignable depuis l'environnement de Claude Code, mais aucun compte de connexion n'est disponible pour lui sur le projet de test (la création d'un compte de recette y a été refusée par les règles de la session). Le parcours à l'écran s'est donc fait, comme la recette D.8, sur **une base PostgreSQL 16 montée dans l'environnement de travail avec les 34 migrations du dépôt** (règles d'accès comprises), servie par PostgREST (le moteur de Supabase) et une connexion simulée. Le même dossier a ensuite été **rejoué sur le projet de test lui-même**, dans la base, en tant que compte connecté (`supabase/tests/dossier-complet.sql`, tout annulé à la fin) : **23 vérifications sur 23 OK**.

**Les dates.** La base contrôle les délais avec sa propre date (le financement est refusé pendant la rétractation de l'acquéreur, ce qui a été vérifié). Pour aller jusqu'à l'acte le jour même, le compromis a été reculé au 20 novembre dans la base de recette. Les alertes futures ont été vues en avançant l'horloge du navigateur (15/12, 18/12, 28/12, 10/02).

| Pas | Fait à l'écran | Tâches et alertes constatées |
| --- | --- | --- |
| Premier contact vendeur | « + » → Nouveau contact (pige, chaud, rendez-vous de découverte à 2 jours), accord pour être appelé, rôle vendeur | Prochaine action datée ; « Appel bloqué » tant que l'accord n'est pas noté |
| Projet de vente | Onglet Projets → Nouveau projet vendeur, bien créé au passage | Frise « Premier contact », ce qui manque pour avancer |
| Découverte, estimation | Motif et date, rendez-vous « Estimation » à 8 h, coché fait avec compte rendu | Avis de valeur J+2 et rappel J+7 (éclair « Estimation réalisée ») |
| Mandat | Fourchette et avis remis, Suivi, puis mandat exclusif hors établissement, 3 mois, 315 000 €, 15 000 € | Bien « En mandat » ; diffusion bloquée jusqu'au 28/12 ; 6 tâches de mise en vente ; compte rendu au 26/12 |
| Mise en vente | Diagnostics commandés, photos cochés ; annonce refusée (DPE, GES, statut) ; bien et Réglages complétés, annonce acceptée ; diffusion refusée, puis demande expresse et diffusion | 5 lignes sur 6, tâches faites avec leur ligne |
| Demande acquéreur | « + » → Nouvelle demande entrante (Leboncoin, rappel demandé, qualification du jour), budget 280 à 320 k€, maison, Oullins, 100 m², 4 pièces, jardin, prêt | Relance de qualification du jour ; Nouveautés : le bien « correspond à 100 % » ; Proposer → tâche du jour |
| Visite | Planifiée depuis le projet d'achat avec le bien, cochée : intérêt fort, offre envisagée | Compte rendu à chaud fait ; rappel de l'acquéreuse au 12/12 ; réaction « Intéressé » |
| Offre | 305 000 € sous condition de prêt, contre-proposition à 310 000 €, acceptée | Vente ouverte, honoraires 14 756 € proposés (au prorata du mandat), bien « Sous offre », 7 pièces attendues |
| Compromis | Signé le jour même | Échéancier : rétractation et dépôt du prêt le 21/12, prêt le 25/01, acte le 11/03 ; financement refusé avant le 22/12 (message clair) |
| Alertes | Horloge avancée | 15/12 : rétractation et dépôt « dans 6 jours » ; 28/12 : dépassés, vendeur sans nouvelles ; 10/02 : prêt dépassé, mise en vente en retard, **fin de mandat** (écart, corrigé) |
| Financement, acte | Rétractation et dépôt cochés, accord de prêt, acte signé | Échéances tenues avec leurs tâches ; mandat et bien « Vendus » ; tâches du mandat restantes annulées ; 8 tâches de veille client ; vendeur et acquéreuse « Veille » |
| Honoraires | Encaissés | Vente « Vendue » |
| Veille client | Horloge au 18/12, tâche « Demander un avis client » → Écrire le message | Modèle choisi d'office, texte rempli (prénom, signature), « Consigner et faire la tâche » ouvre la boucle |

Aucune erreur dans la console du navigateur. Les fiches de la vente et du mandat, les pipelines et l'écran Aujourd'hui ont aussi été ouverts sur tablette (820 px) et ordinateur (1 440 px) : aucun débordement.

## 4. Sécurité

Vérifiée le 11 décembre 2026 sur le projet de test, après la migration 0034.

| Vérification | Résultat |
| --- | --- |
| Lecture (`securite-acces.sql`) : un visiteur sans session et un autre compte connecté | OK sur les **25 tables** (dont les 12 tables de la V2 : `mandats`, `mandats_avenants`, `mandats_comptes_rendus`, `mandats_checklist`, `checklists_modeles`, `offres`, `transactions`, `transactions_echeances`, `transactions_pieces`, `modeles_messages`, `agenda_flux`, `alertes_reportees`) et l'espace des photos |
| Écriture (`securite-ecriture.sql`) : ajout, modification, suppression | OK sur les 26 (25 tables et les photos) |
| Fonctions | Aucune fonction lisant des données n'est ouverte aux visiteurs (seuls deux contrôles de forme, sans accès aux données) ; `flux_agenda` réservée au rôle `service_role` ; les deux nouveaux déclencheurs ne sont appelables par personne |
| Alertes de sécurité de Supabase | Aucune nouvelle. Restent les trois connues : la table de marque du projet de test sans règle (voulu), `vider_donnees_test` (voulu, refuse hors du projet de test), protection contre les mots de passe compromis désactivée (réglage d'Auth, à activer si l'offre le permet) |
| Fonction d'agenda, par son adresse réelle | Jeton inconnu ou mal formé : 404 ; POST : 405 ; essai d'injection dans l'adresse : refusé ; `flux_agenda`, `agenda_flux` et les fonctions de l'écran sans session : refusés. Flux valide : 200 `text/calendar`, 7 rendez-vous, ni téléphone, ni courriel, ni motif, ni note. Code en ligne identique au dépôt |
| Dépôt public | Aucune clé ni donnée réelle ajoutée ; les noms du dossier sont inventés |

## 5. Écarts corrigés

| Écart constaté au dossier | Correction |
| --- | --- |
| Après le compromis, Aujourd'hui alertait encore sur la fin du mandat (« Renégocier le prix ») et sur la mise en vente en retard | Migration `0034_recette_v2` : plus d'alerte de fin de mandat une fois le compromis signé (elle reste avec une simple offre acceptée), plus de mise en vente en retard dès l'offre acceptée (elle revient si la vente est annulée) |
| Le mandat signé, « Envoyer l'avis de valeur » et « Rappeler le vendeur après l'estimation » restaient à faire (jusqu'à la veille client) | Même migration : le mandat signé annule les tâches de suivi d'estimation encore à faire du projet |
| L'offre acceptée, « Rappeler l'acquéreur après la visite » restait à faire | Même migration : l'offre acceptée annule les tâches de suivi de visite encore à faire du projet d'achat |
| Chronologie de la vente : « Honoraires encaissés » avant « Signature de l'acte » le même jour | À date égale, l'ordre du dossier (test ajouté) |
| Boucle de relance : « Déjà prévu : …, dim. 13 déc.. » (double point) | Plus de second point après une date abrégée |
| Pièces de la vente, pour les lecteurs d'écran : « Titre de propriété du vendeur reçue » | « Pièce reçue : Titre de propriété du vendeur » |

## 6. Points à confirmer

- **Annulations automatiques** (nouveau) : seules les tâches créées par une règle (éclair) s'annulent ; une relance écrite à la main (« Qualifier la demande », « Proposer le bien ») reste à clore par vous. À confirmer à l'usage.
- **Avis de valeur à J+2** : le délai ne saute pas le week-end (une estimation le vendredi donne une tâche le dimanche). Les échéanciers de mandat et de vente, eux, vont au jour ouvrable. À changer si cela gêne.
- **Avis de valeur noté remis** sur le projet : la tâche « Envoyer l'avis de valeur » n'est pas cochée d'office ; elle l'est à la signature du mandat (annulée). Cochez-la si vous remettez l'avis avant.
- **Rétractation du vendeur et compromis** : rien n'empêche d'accepter une offre pendant la rétractation d'un mandat signé à domicile, si la diffusion a été demandée expressément. C'est le cas du dossier de recette ; à faire valider par un juriste.
- **Agenda** : sens unique (cadrage : « synchronisation » ; ce qui est changé dans l'agenda ne remonte pas).
- Les délais et règles juridiques déjà signalés aux étapes 2.1 à 2.5 restent à faire valider par un juriste.

## 7. Scénario de recette manuel : un dossier complet

À dérouler sur le **téléphone**, sur le **projet de test** (Plus → Réglages : la carte « Projet connecté » affiche **TEST**). Prévoir 40 minutes. Les noms sont inventés ; à la fin, Réglages → « Données fictives » → « Repartir de zéro » efface tout.

Les délais légaux se contrôlent avec la date du jour : le compromis signé aujourd'hui, le financement n'est possible que dans 10 jours. Pour tout dérouler en une fois, notez **le compromis signé il y a 15 jours** (étape 9) ; l'offre doit alors être acceptée ce jour-là ou avant (étape 8).

**Le vendeur**

1. « + » → **Nouveau contact** : Lucien Fauxvendeur, 06 00 00 00 01, Pige, Chaud, « À faire : rendez-vous de découverte », 2 jours. **Attendu** : la fiche s'ouvre, « Appel bloqué » s'affiche.
2. **Enregistrer son accord** : rôle Vendeur, accord « Oui » avec la preuve. **Attendu** : l'avertissement disparaît, Appeler est actif.
3. Onglet **Projets → Nouveau projet vendeur → Nouveau bien** : 7 rue des Essais, 69600 Oullins, Maison, Ancien, Lucien propriétaire. **Attendu** : la fiche du projet, « Premier contact ».
4. **Passer à Découverte**, puis **Passer à Estimation** : motif « Mutation », date. Puis **Planifier pour ce projet** : « Estimation de la maison », aujourd'hui, une heure déjà passée, catégorie **Estimation**, adresse du bien.
5. Aujourd'hui : cocher l'estimation, écrire le compte rendu, Enregistrer. **Attendu** : sur le projet, deux tâches avec un éclair : « Envoyer l'avis de valeur » (dans 2 jours) et « Rappeler le vendeur après l'estimation » (dans 7 jours).
6. Sur le projet : **Renseigner l'estimation** (prix espéré, fourchette, estimé et avis remis aujourd'hui), Enregistrer, **Passer à Suivi**.

**Le mandat et la mise en vente**

7. **Passer à Mandat signé** : Exclusif, un numéro, signé et début aujourd'hui, 3 mois, 315 000 €, 15 000 €, cocher **Signé hors établissement**. **Attendu** : bandeau orange « Diffusion bloquée jusqu'au … » ; les deux tâches de l'estimation ont disparu (annulées) ; l'onglet Tâches du projet montre Diagnostics commandés, Photos, Panneau, Annonce, Diagnostics reçus, Diffusion, et Compte rendu au vendeur dans 15 jours.
8. Plus → **Mandats** → le mandat : cocher « Diagnostics commandés » et « Photos ». Cocher « Annonce rédigée ». **Attendu** : refus, avec la liste de ce qui manque (DPE, GES, statut d'agent commercial).
9. « Compléter le bien » : DPE D, GES C, surface 110, 5 pièces. Plus → Réglages : votre nom et la mention de votre statut. Revenir au mandat, cocher « Annonce rédigée ». **Attendu** : accepté.
10. Cocher « Diffusion lancée ». **Attendu** : refus « pas avant le … ». Cocher **Demande expresse du vendeur** → Lever le blocage, puis « Diffusion lancée ». **Attendu** : accepté, le bandeau disparaît.

**L'acquéreur et la visite**

11. « + » → **Nouvelle demande entrante** : Inès Fauxacheteur, 06 00 00 00 02, Leboncoin, le bien, « Demande à être rappelé », « Prévoir l'appel de qualification aujourd'hui ». **Attendu** : le projet d'achat s'ouvre, relance « Qualifier la demande » aujourd'hui.
12. **Renseigner le budget** : Maison, 280 000 à 320 000 €, Oullins, 100 m², 4 pièces, « jardin ». **Passer à Qualification**. **Attendu** : Aujourd'hui → Nouveautés → **Biens à proposer** : le bien, « Correspond à 100 % ».
13. **Proposer**. **Attendu** : la ligne disparaît, une tâche d'appel du jour pour Inès. Sur le projet : **Renseigner le financement** (Prêt), **Passer à Sélection**, **Passer à Visites**.
14. **Planifier pour ce projet** : « Visite de la maison », aujourd'hui, une heure passée, catégorie **Visite**, **Choisir un bien** → le bien. Aujourd'hui : cocher la visite, intérêt Fort, points positifs et négatifs, « Offre envisagée ». **Attendu** : une tâche « Rappeler l'acquéreur après la visite » demain, avec un éclair ; dans Biens proposés, « Intéressé ».

**L'offre et la vente**

15. Projet d'achat, onglet **Biens proposés → Nouvelle offre** : 305 000 €, conditions. Puis **Contre-proposition…** à 310 000 €, puis **Contre-proposition acceptée…** : acceptée le (date d'il y a 15 jours, voir plus haut), ma part, compromis prévu. **Attendu** : la fiche de la vente s'ouvre, honoraires proposés d'après le mandat ; le bien est « Sous offre » ; la tâche de rappel après visite a disparu.
16. **Passer à Compromis** : signé le (il y a 15 jours). **Attendu** : l'aperçu de l'échéancier, puis quatre échéances, chacune avec sa tâche. Si le compromis est signé aujourd'hui, Aujourd'hui montre la rétractation et le dépôt du prêt à 7 jours de leur date.
17. Cocher, dans l'échéancier, la rétractation et le dépôt (« Fait »), **Passer à Financement**. **Attendu** : accepté (refusé, avec le message, si le délai de rétractation n'est pas fini). Puis passer à l'acte avec l'accord de prêt d'hier. **Attendu** : l'échéance « Obtention du prêt » est tenue.
18. Cocher quelques **pièces du dossier** et **Noter la vérification** de l'origine des fonds.
19. **Passer à Honoraires** : acte signé aujourd'hui. **Attendu** : mandat et bien « Vendus » ; les tâches du mandat encore ouvertes (Diagnostics reçus, Compte rendu au vendeur) annulées ; pour Lucien comme pour Inès, quatre tâches : avis client dans 7 jours, recommandation dans 30 jours, nouvelles à 6 mois, anniversaire dans un an ; les deux fiches passent en **Veille**.
20. **Passer à Honoraires encaissés**. **Attendu** : la vente passe dans Pipelines → Transactions → **Vendues**.

**La veille client**

21. Page Tâches → Plus tard → « Demander un avis client » (Lucien) → **Écrire le message**. **Attendu** : le modèle « Demande d'avis client » choisi d'office, rempli avec le prénom et votre nom. « Ouvrir dans Messages » prépare le SMS ; ne pas l'envoyer à un vrai numéro. « Consigner seulement » l'inscrit au journal.
22. Aujourd'hui : plus d'alerte de fin de mandat ni de mise en vente en retard pour ce bien.

**À la fin** : Réglages → Données fictives → « Repartir de zéro », puis, si vous le souhaitez, « Simuler une activité ».
