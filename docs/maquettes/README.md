# Maquettes de la nouvelle interface

Copie, dans le dépôt, de l'artefact claude.ai « ImmoCRM, nouvelles maquettes » (copié le 14/12/2026, étape H.0). Ce document se lit seul : il nomme chaque écran, sa page et son titre, puis donne **le texte visible** de chaque écran, sans le code. La référence de la phase H (règles, inventaire, adresses, téléphone) est [docs/nouvelle-interface.md](../nouvelle-interface.md).

## Ce que contient ce dossier

- **53 écrans principaux**, en format ordinateur (1440 px de large), répartis en 11 pages : Principes, Quotidien, Saisir une activité, Contacts, Biens et mandats, Projets et ventes, Prospection, Pilotage, Mon activité, Réglages, Connexion.
- **7 variantes du thème Forêt** (page 11 · Thème Forêt), qui redessinent des écrans principaux avec un autre thème : elles servent à l'étape H.18, facultative.
- **2 composants** : la colonne de navigation (`Nav.dc.html`) et sa variante Forêt (`f00-NavForet.dc.html`), insérés dans chaque écran.
- `canvas.json` : la disposition de l'artefact (pages, titres, ordre).

Chaque fichier `.dc.html` est la source exacte de l'écran dans l'artefact. Il ne s'ouvre pas tel quel dans un navigateur : il dépend du moteur de l'artefact (`support.js`, feuille de style commune) et des polices Manrope et Inter. Pour voir les écrans dessinés, ouvrir l'artefact ; pour les lire, ce document suffit.

**Données fictives.** Les noms (Camille Martin, Léa Fausse, Thomas Moreau…), adresses et montants sont inventés. Trois retouches ont été faites à la copie pour respecter les règles du dépôt public : les numéros de téléphone sont ramenés dans la tranche réservée aux fictions (06 39 98 …), et le prénom de l'utilisateur est remplacé par « Alex » (initiales « AL »). Rien d'autre n'a changé.

## Liste des écrans

| N° | Fichier | Page | Titre |
| --- | --- | --- | --- |
| composant | [Nav.dc.html](Nav.dc.html) | 0 · Principes | Navigation (composant) |
| 1 | [a00-Principes.dc.html](a00-Principes.dc.html) | 0 · Principes | Principes et plan du CRM |
| 2 | [q01-Aujourdhui.dc.html](q01-Aujourdhui.dc.html) | 1 · Quotidien | Aujourd'hui · À rappeler |
| 3 | [q02-AujourdhuiAlertes.dc.html](q02-AujourdhuiAlertes.dc.html) | 1 · Quotidien | Aujourd'hui · Alertes |
| 4 | [q03-Taches.dc.html](q03-Taches.dc.html) | 1 · Quotidien | Tâches et agenda |
| 5 | [q04-RechercheCreer.dc.html](q04-RechercheCreer.dc.html) | 1 · Quotidien | Recherche ⌘K et menu Créer |
| 6 | [s01-Etape1.dc.html](s01-Etape1.dc.html) | 2 · Saisir une activité | Étape 1 · Qui et quoi |
| 7 | [s02-Etape2Appel.dc.html](s02-Etape2Appel.dc.html) | 2 · Saisir une activité | Étape 2 · Ce qui s’est dit (appel) |
| 8 | [s03-Etape2Visite.dc.html](s03-Etape2Visite.dc.html) | 2 · Saisir une activité | Étape 2 · variante Visite |
| 9 | [s04-Etape3.dc.html](s04-Etape3.dc.html) | 2 · Saisir une activité | Étape 3 · Et ensuite |
| 10 | [s05-Formulaires.dc.html](s05-Formulaires.dc.html) | 2 · Saisir une activité | Créations rapides : contact, demande, dépense |
| 11 | [c01-Contacts.dc.html](c01-Contacts.dc.html) | 3 · Contacts | Contacts · liste |
| 12 | [c02-FicheContact.dc.html](c02-FicheContact.dc.html) | 3 · Contacts | Fiche contact · Vue d’ensemble |
| 13 | [c03-FicheContactActivite.dc.html](c03-FicheContactActivite.dc.html) | 3 · Contacts | Fiche contact · Activité |
| 14 | [c04-ModifierContact.dc.html](c04-ModifierContact.dc.html) | 3 · Contacts | Modifier un contact |
| 15 | [c05-Fusion.dc.html](c05-Fusion.dc.html) | 3 · Contacts | Fusionner deux fiches |
| 16 | [b01-Biens.dc.html](b01-Biens.dc.html) | 4 · Biens et mandats | Biens · vue Biens |
| 17 | [b02-Mandats.dc.html](b02-Mandats.dc.html) | 4 · Biens et mandats | Biens · vue Mandats |
| 18 | [b03-FicheBien.dc.html](b03-FicheBien.dc.html) | 4 · Biens et mandats | Fiche bien · Vue d’ensemble |
| 19 | [b04-FicheBienAcquereurs.dc.html](b04-FicheBienAcquereurs.dc.html) | 4 · Biens et mandats | Fiche bien · Acquéreurs |
| 20 | [b05-FicheBienDetails.dc.html](b05-FicheBienDetails.dc.html) | 4 · Biens et mandats | Fiche bien · Détails et photos |
| 21 | [b06-ModifierBien.dc.html](b06-ModifierBien.dc.html) | 4 · Biens et mandats | Nouveau bien / modifier un bien |
| 22 | [b07-FicheMandat.dc.html](b07-FicheMandat.dc.html) | 4 · Biens et mandats | Fiche mandat |
| 23 | [b08-CompteRendu.dc.html](b08-CompteRendu.dc.html) | 4 · Biens et mandats | Compte rendu au vendeur |
| 24 | [p01-Projets.dc.html](p01-Projets.dc.html) | 5 · Projets et ventes | Projets · Vendeurs |
| 25 | [p02-ProjetVendeur.dc.html](p02-ProjetVendeur.dc.html) | 5 · Projets et ventes | Projet vendeur |
| 26 | [p03-ProjetAcquereur.dc.html](p03-ProjetAcquereur.dc.html) | 5 · Projets et ventes | Projet acquéreur · Biens proposés |
| 27 | [p04-Ventes.dc.html](p04-Ventes.dc.html) | 5 · Projets et ventes | Ventes · liste |
| 28 | [p05-FicheVente.dc.html](p05-FicheVente.dc.html) | 5 · Projets et ventes | Fiche vente |
| 29 | [r01-Carte.dc.html](r01-Carte.dc.html) | 6 · Prospection | Carte du secteur |
| 30 | [r02-Zones.dc.html](archives/r02-Zones.dc.html) | 6 · Prospection | Zones |
| 31 | [r03-FicheZone.dc.html](archives/r03-FicheZone.dc.html) | 6 · Prospection | Fiche zone |
| 32 | [r04-Campagnes.dc.html](archives/r04-Campagnes.dc.html) | 6 · Prospection | Campagnes |
| 33 | [r05-FicheCampagne.dc.html](r05-FicheCampagne.dc.html) | 6 · Prospection | Fiche campagne · bilan |
| 34 | [r06-Terrain.dc.html](r06-Terrain.dc.html) | 6 · Prospection | Mode terrain |
| 35 | [r07-Pige.dc.html](r07-Pige.dc.html) | 6 · Prospection | Pige |
| 36 | [r08-FicheAnnonce.dc.html](r08-FicheAnnonce.dc.html) | 6 · Prospection | Fiche annonce |
| 37 | [t01-TableauDeBord.dc.html](t01-TableauDeBord.dc.html) | 7 · Pilotage | Tableau de bord · Effort |
| 38 | [t01b-TableauRevenu.dc.html](t01b-TableauRevenu.dc.html) | 7 · Pilotage | Tableau de bord · Transformation |
| 39 | [t02-Indicateur.dc.html](t02-Indicateur.dc.html) | 7 · Pilotage | Tableau de bord · dossiers d’un indicateur |
| 40 | [t03-Revue.dc.html](t03-Revue.dc.html) | 7 · Pilotage | Revue du vendredi · étape Pipelines |
| 41 | [t04-RevuesPassees.dc.html](t04-RevuesPassees.dc.html) | 7 · Pilotage | Revues passées |
| 42 | [t05-Objectifs.dc.html](t05-Objectifs.dc.html) | 7 · Pilotage | Objectifs |
| 43 | [t06-Journal.dc.html](t06-Journal.dc.html) | 7 · Pilotage | Journal |
| 44 | [m01-Finances.dc.html](m01-Finances.dc.html) | 8 · Mon activité | Commissions et frais |
| 45 | [m02-Formation.dc.html](m02-Formation.dc.html) | 8 · Mon activité | Formation et échéances |
| 46 | [m03-Inactives.dc.html](m03-Inactives.dc.html) | 8 · Mon activité | Fiches inactives |
| 47 | [g01-Reglages.dc.html](g01-Reglages.dc.html) | 9 · Réglages | Réglages · Général |
| 48 | [g02-Automatisations.dc.html](g02-Automatisations.dc.html) | 9 · Réglages | Réglages · Automatisations |
| 49 | [g03-Modeles.dc.html](g03-Modeles.dc.html) | 9 · Réglages | Réglages · Modèles de messages |
| 50 | [g04-Agenda.dc.html](g04-Agenda.dc.html) | 9 · Réglages | Réglages · Agenda du téléphone |
| 51 | [g05-Donnees.dc.html](g05-Donnees.dc.html) | 9 · Réglages | Réglages · Données et sauvegarde |
| 52 | [g06-Apparence.dc.html](g06-Apparence.dc.html) | 9 · Réglages | Réglages · Apparence et thème |
| 53 | [x01-Connexion.dc.html](x01-Connexion.dc.html) | 10 · Connexion | Connexion, mot de passe oublié, nouveau mot de passe |
| composant | [f00-NavForet.dc.html](f00-NavForet.dc.html) | 11 · Thème Forêt | Navigation, thème Forêt (composant) |
| Forêt | [f1c02-FicheContactForet.dc.html](f1c02-FicheContactForet.dc.html) | 11 · Thème Forêt | Thème Forêt · Fiche contact |
| Forêt | [f1g06-ApparenceForet.dc.html](f1g06-ApparenceForet.dc.html) | 11 · Thème Forêt | Thème Forêt · Apparence |
| Forêt | [f1p01-ProjetsForet.dc.html](f1p01-ProjetsForet.dc.html) | 11 · Thème Forêt | Thème Forêt · Projets |
| Forêt | [f1p05-FicheVenteForet.dc.html](f1p05-FicheVenteForet.dc.html) | 11 · Thème Forêt | Thème Forêt · Fiche vente |
| Forêt | [f1q01-AujourdhuiForet.dc.html](f1q01-AujourdhuiForet.dc.html) | 11 · Thème Forêt | Thème Forêt · Aujourd’hui |
| Forêt | [f1s04-Etape3Foret.dc.html](f1s04-Etape3Foret.dc.html) | 11 · Thème Forêt | Thème Forêt · Consigner, étape 3 |
| Forêt | [f1t01-TableauDeBordForet.dc.html](f1t01-TableauDeBordForet.dc.html) | 11 · Thème Forêt | Thème Forêt · Tableau de bord |

Total : 53 écrans principaux, 7 variantes Forêt, 2 composants.

## Le texte de chaque écran

Pour chaque écran, les mots visibles, de haut en bas et de gauche à droite, une ligne par élément (titre, bouton, ligne de liste, champ et sa valeur). « [composant Nav · actif : contacts] » signale la colonne de navigation, avec l'entrée allumée. Les champs de saisie montrent leur valeur ou leur texte d'exemple entre crochets.

### Page 0 · Principes

#### Nav · Navigation (composant)

Fichier [Nav.dc.html](Nav.dc.html) · composant.

```text
Colonne de navigation fixe, 256 px, fond sombre. De haut en bas :
ImmoCRM
Rechercher ⌘K
Consigner
+ Créer
Aujourd'hui (pastille 2) · Tâches et agenda (pastille 3)
PORTEFEUILLE : Contacts · Biens et mandats · Projets · Ventes
PROSPECTION : Carte du secteur · Zones · Campagnes · Pige
PILOTAGE : Tableau de bord · Revue du vendredi · Objectifs · Journal
MON ACTIVITÉ : Commissions et frais · Formation et échéances · Fiches inactives
Consultés récemment : Camille Martin · 12 rue des Lilas, Rennes · Vente Bernard → Lemoine
Réglages
AL · Alex · ● Tout est enregistré
```

#### a00-Principes · Principes et plan du CRM

Fichier [a00-Principes.dc.html](a00-Principes.dc.html) · écran 1.

```text
ImmoCRM · refonte de l'interface · format ordinateur
Un écran, une question. Une page, un seul défilement.
Ces maquettes repartent de zéro. Elles couvrent toutes les pages du CRM actuel, regroupées autrement, avec cinq règles qui valent partout.
Règle 1
Un seul défilement
La colonne de navigation reste fixe, la page défile. Aucune liste, carte ou colonne n'a sa propre barre de défilement : les longues listes se paginent (« Afficher les 10 suivants »).
Règle 2
Des onglets, pas des empilements
Une fiche s'ouvre sur sa Vue d'ensemble. Activité, Tâches, Projets, Détails sont des onglets de page, chacun avec une seule chose à lire.
Règle 3
Saisie en 3 étapes
Consigner un échange se fait dans une fenêtre en trois temps : Qui et quoi, Ce qui s'est dit, Et ensuite. Chaque étape tient sans défiler.
Règle 4
L'action en haut à droite
Chaque page a au plus une action principale, toujours au même endroit, à droite du titre. Les actions rares vont dans le menu « … ».
Règle 5
Plus de page « Plus »
Toutes les rubriques sont dans la navigation, rangées en cinq familles. Rien n'est caché à deux niveaux de profondeur.
Plan du CRM
Quotidien
Aujourd'hui Maintenant · 3 actions · Agenda · onglets À rappeler, Demandes, Tâches, Alertes, À proposer Tâches et agenda À faire · Semaine · Plus tard · Terminées · Agenda semaine Recherche ⌘K et Créer Contact, activité, tâche, bien, demande entrante, dépense
Portefeuille
Contacts Tous · Sans prochaine action · Archivés · fiche (Vue d'ensemble, Activité, Projets, Tâches, Biens) · Modifier · Fusionner Biens et mandats Biens · Mandats · Archivés · fiche bien (Vue d'ensemble, Activité, Acquéreurs, Tâches, Détails) · fiche mandat · compte rendu vendeur
Projets et ventes
Projets Vendeurs · Acquéreurs, en colonnes par étape · projet vendeur · projet acquéreur (biens proposés, offres) Ventes Liste des transactions · fiche vente (échéancier, pièces, notaires, honoraires)
Prospection
Carte du secteur Zones Secteurs, quartiers, rues · fiche zone Campagnes Porte-à-porte, boitage, pige · bilan · mode terrain Pige Annonces · fiche annonce
Pilotage
Tableau de bord Effort · Transformation · Revenu · Sources · Hygiène · dossiers d'un indicateur Revue du vendredi 5 étapes · revues passées Objectifs Journal
Mon activité et réglages
Commissions et frais Synthèse · Commissions · Frais · Trajets · export Formation et échéances Fiches inactives Réglages Général · Automatisations · Modèles de messages · Agenda du téléphone · Données · Apparence
Couleurs qui portent un sens
Vendeur Acquéreur En retard · urgent À surveiller Fait · acquis Nouveau
Le bleu marque l'action principale. Vendeur et acquéreur diffèrent aussi par la clarté (bleu nuit, orange brûlé), pas seulement par la teinte. Le rouge reste réservé aux retards.
Typographie et rythme
Titres en Manrope, texte en Inter 14 px. Marges de page de 40 px, cartes blanches à coins de 14 px sur fond gris clair, lignes de liste de 60 px minimum pour cliquer sans viser.
Le rappel du matin par courriel a été retiré du CRM : il n'apparaît dans aucune maquette.
```

### Page 1 · Quotidien

#### q01-Aujourdhui · Aujourd'hui · À rappeler

Fichier [q01-Aujourdhui.dc.html](q01-Aujourdhui.dc.html) · écran 2.

```text
[composant Nav · actif : aujourdhui]
Lundi 14 décembre · semaine 51
Bonjour Alex
3 sur 11 faits Fin du dernier rendez-vous vers 18 h 15
À rappeler 8
Nouvelles demandes 2
Tâches 5
Alertes 2 7
Biens à proposer 3
Maintenant · dans 25 min
Estimation chez Léa Fausse ›
11 h 00 – 12 h 00 · 80 avenue du Test, Rennes
À préparer : imprimer le mandat de vente
Appeler
Itinéraire
À rappeler
8 relances · la plus urgente en premier
Tous
Vendeurs
Acquéreurs
LF
Léa Fausse Retard 2 j Retour sur l'avis de valeur · dernier échange il y a 8 jours, rendez-vous
Reporter
Consigner
Appeler
TM
Thomas Moreau Après la visite du T3 rue des Lilas · il y a 1 jour, visite
Demain
Dans 3 j
Lundi
Fait
Appeler
JB
Jeanne Bernard Compte rendu de la quinzaine · il y a 15 jours, message
Consigner
Appeler
SN
Sami Nouri Accord de prêt attendu · il y a 6 jours, appel
Consigner
Appeler
MR
Marc Roux Veille : vente dans sa rue · jamais contacté
Consigner
Pas d'accord d'appel
Afficher les 3 autres
Dernier export de vos données : il y a 3 jours ·
Exporter
Mes 3 actions du jour
Rappeler le notaire de la vente Nouri
Signer le mandat Fausse
Ex. : boiter la rue des Lilas
Agenda du jour
Semaine ›
9 h 00
Visite T3 rue des Lilas 45 min · Thomas Moreau
11 h 00
Estimation · Léa Fausse 1 h · avenue du Test
14 h 30
Prospection · porte-à-porte 2 h · quartier Thabor
17 h 30
Compromis Bernard → Lemoine 45 min · étude Me Garnier
Pourquoi ce découpage : le haut de page répond à « qu'est-ce qui m'attend tout de suite », les onglets rangent les cinq listes qui s'empilaient. Le chiffre de chaque onglet remplace les compteurs de l'en-tête.
```

#### q02-AujourdhuiAlertes · Aujourd'hui · Alertes

Fichier [q02-AujourdhuiAlertes.dc.html](q02-AujourdhuiAlertes.dc.html) · écran 3.

```text
[composant Nav · actif : aujourdhui]
Lundi 14 décembre · semaine 51
Bonjour Alex
À rappeler 8
Nouvelles demandes 2
Tâches 5
Alertes 2 7
Biens à proposer 3
Urgentes · 2
Ventes et conditions 1
Mandats échus 1
À surveiller · 7
Rétractations 1
Mises en vente en retard 2
Vendeurs sans nouvelles 1
Sans prochaine action 4
Mon activité 2
Urgent
Échéance dépassée
Condition suspensive de prêt dépassée Vente Bernard → Lemoine · prévue le 10 décembre, il y a 4 jours
Reporter
Ouvrir la vente
Appeler l'acquéreur
Mandat échu sans renouvellement Mandat simple n° 2026-041 · 5 place Hoche · fini le 12 décembre
Reporter
Clôturer
Renouveler
À surveiller
Mises en vente en retard
2
Photos pas encore faites T4 12 rue des Lilas · prévu le 11 décembre
Reporter
Ouvrir le mandat
Annonce non rédigée : DPE manquant Maison 3 chemin du Moulin · prévu le 12 décembre
Reporter
Compléter le DPE
À surveiller
Contacts sans prochaine action
Voir les 4 dans Contacts ›
AG
Anne Guérin Vendeuse · il y a 3 semaines
Planifier
KL
Karim Lefèvre Acquéreur · jamais contacté
Planifier
Afficher les 2 autres
À surveiller
Mon activité
Formation continue : 6 h manquantes sur 14 h Rappel affiché depuis le 1er novembre
Ajouter une formation
Tri des fiches inactives du trimestre 12 fiches sans échange depuis 3 ans
Faire le tri
```

#### q03-Taches · Tâches et agenda

Fichier [q03-Taches.dc.html](q03-Taches.dc.html) · écran 4.

```text
[composant Nav · actif : taches]
Tâches et agenda
Liste
Semaine
Nouvelle tâche
À faire 3 5
Cette semaine 14
Plus tard
Terminées
Ajouter une tâche pour aujourd'hui, puis Entrée…
Plus de détails
Ajouter
En retard
3 · la plus ancienne en tête
Tout reporter à lundi
Envoyer l'avis de valeur à Léa Fausse ⚡ Auto · Suivi d'estimation · Léa Fausse · 80 avenue du Test
Depuis 6 j
Écrire le message
Reporter
Commander le diagnostic amiante Maison 3 chemin du Moulin
Depuis 3 j
Reporter
Compte rendu à Jeanne Bernard ↻ Tous les 15 jours · mandat n° 2026-037
Hier
Préparer le compte rendu
Reporter
Aujourd'hui
5
11 h 00
Estimation chez Léa Fausse Rendez-vous · 1 h · 80 avenue du Test
Ajouter à mon agenda
14 h 30
Prospection · porte-à-porte Bloqué en revue du vendredi · quartier Thabor
Ajouter à mon agenda
17 h 30
Compromis Bernard → Lemoine Étude Me Garnier
Ajouter à mon agenda
Imprimer le mandat de vente Léa Fausse
Reporter
Rappeler le notaire Vente Nouri
Annuler
La vue « Semaine » affiche les rendez-vous en grille lundi → dimanche, sur la même page, sans défilement interne. Le bouton « Ajouter à mon agenda » envoie un rendez-vous à l'agenda du téléphone ; l'abonnement complet se règle dans Réglages → Agenda du téléphone.
```

#### q04-RechercheCreer · Recherche ⌘K et menu Créer

Fichier [q04-RechercheCreer.dc.html](q04-RechercheCreer.dc.html) · écran 5.

```text
[composant Nav · actif : aujourdhui]
Bonjour Alex
06 39 9 Échap
Contacts
CM
Camille Martin 06 39 98 45 78 · vendeuse · chaud
Entrée
PD
Paul Durand 06 39 98 40 11 · notaire
Biens
T4
12 rue des Lilas, Rennes En mandat · 289 000 €
Aller à
Revue du vendredi
↑ ↓ choisir Entrée ouvrir N créer
Créer
N
Consigner un échange E
Nouveau contact Prénom, téléphone, source C
Nouvelle demande entrante Un acquéreur appelle ou écrit D
Nouvelle tâche ou rendez-vous T
Nouveau bien Adresse et type B
Nouvelle dépense Montant, catégorie, ticket F
Nouveau projet vendeur V
```

### Page 2 · Saisir une activité

#### s01-Etape1 · Étape 1 · Qui et quoi

Fichier [s01-Etape1.dc.html](s01-Etape1.dc.html) · écran 6.

```text
[composant Nav · actif : contacts]
Contacts
› Camille Martin
Camille Martin
Consigner un échange
Brouillon gardé sur cet appareil
✕
1 Qui et quoi
2 Ce qui s'est dit
3 Et ensuite
Avec qui ?
Camille Martin
Hugo Martin (co-propriétaire)
Autre contact…
Sans contact
Lié à
Projet de vente · 12 rue des Lilas
Le bien seul
Rien d'autre
Type d'échange
Appel
Rendez-vous
Visite
Message
Courriel
Estimation
Porte-à-porte
Document envoyé
Note
Date
Aujourd'hui, 14 déc.
Heure
10 h 20
Durée
10 min
Annuler
Entrée pour continuer
Continuer
```

#### s02-Etape2Appel · Étape 2 · Ce qui s’est dit (appel)

Fichier [s02-Etape2Appel.dc.html](s02-Etape2Appel.dc.html) · écran 7.

```text
[composant Nav · actif : contacts]
Contacts
› Camille Martin
Camille Martin
Consigner un échange
Brouillon gardé sur cet appareil
✕
✓ Qui et quoi
2 Ce qui s'est dit
3 Et ensuite
Appel avec Camille Martin · projet de vente 12 rue des Lilas · aujourd'hui 10 h 20 ·
Modifier
Résultat de l'appel
Joint
Messagerie
Pas de réponse
À rappeler
Qu'avez-vous échangé avec Camille ?
Elle a reçu l'avis de valeur. Trouve la fourchette basse un peu juste, veut en parler avec son mari. Rendez-vous possible jeudi soir pour signer. Astuce : dictez avec le micro du clavier.
Marquer comme faite la relance « Retour sur l'avis de valeur » (en retard de 2 j)
‹ Retour
Continuer
```

#### s03-Etape2Visite · Étape 2 · variante Visite

Fichier [s03-Etape2Visite.dc.html](s03-Etape2Visite.dc.html) · écran 8.

```text
[composant Nav · actif : contacts]
Contacts
› Camille Martin
Camille Martin
Consigner un échange
Brouillon gardé sur cet appareil
✕
✓ Qui et quoi
2 Ce qui s'est dit
3 Et ensuite
Visite avec Thomas Moreau · T4 12 rue des Lilas · aujourd'hui 9 h 00 ·
Modifier
Intérêt de l'acquéreur
Aucun
Faible
Intéressé
Très intéressé
Veut faire une offre
Points positifs
Luminosité, cuisine refaite, proche école
Points négatifs
Pas de stationnement, 3e sans ascenseur
Suite envisagée
Deuxième visite
Réfléchit
Offre
Ne donne pas suite
Note libre (facultatif)
Impressions, objections…
‹ Retour
Continuer
```

#### s04-Etape3 · Étape 3 · Et ensuite

Fichier [s04-Etape3.dc.html](s04-Etape3.dc.html) · écran 9.

```text
[composant Nav · actif : contacts]
Contacts
› Camille Martin
Camille Martin
Consigner un échange
Brouillon gardé sur cet appareil
✕
✓ Qui et quoi
✓ Ce qui s'est dit
3 Et ensuite
Prochaine action proposée
Rappeler Camille Martin Motif : décision sur le mandat · contact chaud, donc dans 1 semaine
Lun. 21 déc.
Modifier
Changer le délai
Demain
2 jours
1 semaine
2 semaines
1 mois
3 mois
Autre date…
Déjà prévu pour Camille : Rendez-vous signature jeudi 17 déc., 18 h .
Ajouter une relance quand même
Ne rien prévoir (à confirmer)
Ce qui sera enregistré Appel · Joint · Camille Martin · projet 12 rue des Lilas Relance « Retour sur l'avis de valeur » close Nouvelle relance le lundi 21 décembre
‹ Retour
⌘ Entrée
Enregistrer l’échange
```

#### s05-Formulaires · Créations rapides : contact, demande, dépense

Fichier [s05-Formulaires.dc.html](s05-Formulaires.dc.html) · écran 10.

```text
Nouveau contact
Créer autre chose
Prénom
Hélène
Nom
Vasseur
Téléphone
06 …
Source
Boitage
Portail
Recommandation
Autre…
Température
Froid
Tiède
Chaud
Veille
Note
Une phrase sur le premier échange
Prochaine action proposée : rappeler dans 1 mois
Annuler
Créer le contact
Nouvelle demande entrante
1 La personne
2 Sa recherche
Nom ou téléphone
Karim Lefèvre
Reçue par
SeLoger
Leboncoin
Appel
Autre…
Bien concerné (facultatif)
T4 12 rue des Lilas
Message reçu
Bonjour, ce bien est-il toujours disponible ?
Annuler
Continuer
Nouvelle dépense
F
Montant
42,50 €
Catégorie
Carburant
Publicité
Repas
Téléphone
Logiciels
Autre
Date
Aujourd'hui
Photographier ou joindre le ticket
Annuler
Enregistrer
```

### Page 3 · Contacts

#### c01-Contacts · Contacts · liste

Fichier [c01-Contacts.dc.html](c01-Contacts.dc.html) · écran 11.

```text
[composant Nav · actif : contacts]
Contacts
248
Importer
Nouveau contact
Tous
Sans prochaine action 4
Archivés
Nom, téléphone, courriel ou adresse
Rôle : tous ▾
Température ▾
Source ▾
Étiquette ▾
Tri : prochaine action
Nom
Rôle
Température
Prochaine action
Dernier échange
LF
Léa Fausse
Vendeuse
▮▮▮ Chaud
Relance en retard de 2 j
8 j · rendez-vous
CM
Camille Martin
Vendeuse
▮▮▮ Chaud
Signature jeu. 17 déc.
Aujourd'hui · appel
TM
Thomas Moreau
Acquéreur
▮▮ Tiède
Rappel demain
Hier · visite
SN
Sami Nouri
Acquéreur
▮▮▮ Chaud
Accord de prêt, 18 déc.
6 j · appel
PD
Me Paul Durand
Notaire
—
3 sem. · courriel
MR
Marc Roux
Propriétaire
Veille
Nouvelles du quartier, mars
Jamais contacté
AG
Anne Guérin
Vendeuse
▮ Froid
Aucune
3 sem. · message
HV
Hélène Vasseur
Prospect
▮▮ Tiède
Rappel 14 janv.
Aujourd'hui · porte-à-porte
1 à 8 sur 248
‹ Précédents
Suivants ›
```

#### c02-FicheContact · Fiche contact · Vue d’ensemble

Fichier [c02-FicheContact.dc.html](c02-FicheContact.dc.html) · écran 12.

```text
[composant Nav · actif : contacts]
Contacts
› Camille Martin 12 sur 48
‹
›
CM
Camille Martin
Vendeuse Propriétaire Chaud Dernier échange il y a 8 jours
SMS
Courriel
Appeler
Consigner un échange
•••
Vue d'ensemble
Activité
Projets 2
Tâches 3
Biens 1
Prochaine action Rendez-vous signature du mandat · jeudi 17 déc., 18 h Motif : signer l'exclusif après l'avis de valeur
Demain
Dans 3 j
Lundi
Autre date
C'est fait
Coordonnées
Modifier
Mobile
06 39 98 45 78
Copier
Courriel
camille.martin@exemple.fr
Adresse
12 rue des Lilas, 35000 Rennes
Itinéraire
Origine
Boitage · campagne Thabor oct.
À savoir
Mutation pro Pressée Préfère SMS
Part à Lyon en mars, veut vendre avant. Mari décisionnaire sur le prix.
✓ Accord pour être appelée · noté le 2 oct.
Détail
Projets en cours
Tout voir
Vente 12 rue des Lilas
Contact
Découv.
Estim.
Suivi
Mandat
Estimation · 12 j · pour passer à Suivi : avis de valeur remis ✓
Achat T3 à Lyon, 300 k€ Qualification
Derniers échanges
Toute l'activité ›
Appel Joint Aujourd'hui
A reçu l'avis de valeur, veut en parler avec son mari. Signature jeudi.
Estimation 6 déc.
Fourchette 275–295 k€. Bon état, cuisine refaite.
Appel Messagerie 2 déc.
Message laissé pour caler l'estimation.
```

#### c03-FicheContactActivite · Fiche contact · Activité

Fichier [c03-FicheContactActivite.dc.html](c03-FicheContactActivite.dc.html) · écran 13.

```text
[composant Nav · actif : contacts]
Contacts
› Camille Martin 12 sur 48
‹
›
CM
Camille Martin
Vendeuse Propriétaire Chaud Dernier échange il y a 8 jours
SMS
Courriel
Appeler
Consigner un échange
•••
Vue d'ensemble
Activité
Projets 2
Tâches 3
Biens 1
AL
Consigner un échange avec Camille…
Appel
Rendez-vous
Visite
Note
À venir
Toutes les tâches ›
Rendez-vous signature du mandat Jeu. 17 déc., 18 h
Préparer le dossier de mise en vente Ven. 18 déc.
Historique
Liés au 12 rue des Lilas, sauf mention
Tout
Appels
Rendez-vous
Messages
Notes
Écrire un message
Lundi 14 décembre · aujourd'hui
Appel Joint 10 h 20 · 10 min
Corriger
Elle a reçu l'avis de valeur. Trouve la fourchette basse un peu juste, veut en parler avec son mari. Rendez-vous possible jeudi soir pour signer.
Dimanche 6 décembre · il y a 8 jours
Estimation 14 h 00 · 1 h 30
Corriger
Fourchette 275 – 295 k€. Bon état général, cuisine refaite en 2022, DPE D. Projet : mutation à Lyon, vendre avant mars.
Mercredi 2 décembre
Appel Messagerie 17 h 45
Message laissé pour caler l'estimation.
Message 9 h 10 · modèle « Après boitage »
SMS envoyé : remerciements pour son appel suite au boitage.
Afficher les échanges plus anciens
```

#### c04-ModifierContact · Modifier un contact

Fichier [c04-ModifierContact.dc.html](c04-ModifierContact.dc.html) · écran 14.

```text
[composant Nav · actif : contacts]
Contacts
›
Camille Martin
› Modifier
Modifier Camille Martin
Annuler
Enregistrer
Identité
Coordonnées
Rôles et suivi
Origine
Consentement
À savoir
Identité
Civilité
Mme
Prénom
Camille
Nom
Martin
Coordonnées
Mobile
06 39 98 45 78
Autre téléphone
—
Courriel
camille.martin@exemple.fr
Adresse
12 rue des Lilas, 35000 Rennes
Rôles et suivi
Rôles
Vendeur
Acquéreur
Propriétaire
Prescripteur
Notaire
Proche
Température
Froid
Tiède
Chaud
Veille
Origine
Source
Boitage
Campagne
Thabor, octobre
Recommandé par
Chercher un contact
Consentement
Accord pour être appelée
Oui
Non
Pas demandé
Recueilli le
2 octobre 2026
Comment
Par téléphone
À savoir
Étiquettes
Mutation pro Pressée Ajouter…
Notes
Part à Lyon en mars, veut vendre avant. Mari décisionnaire sur le prix.
```

#### c05-Fusion · Fusionner deux fiches

Fichier [c05-Fusion.dc.html](c05-Fusion.dc.html) · écran 15.

```text
[composant Nav · actif : contacts]
Contacts
› Fusionner
Fusionner deux fiches
Annuler
Fusionner les deux fiches
Choisissez, ligne par ligne, la valeur à garder. Échanges, tâches et projets des deux fiches sont tous conservés.
Champ
Camille Martin · créée le 2 oct.
C. Martin · créée le 9 déc.
Nom
Camille Martin
C. Martin
Mobile
06 39 98 45 78
Courriel
—
camille.martin@exemple.fr
Source
Boitage
Portail
Température
Chaud
Tiède
Fiche après fusion
Camille Martin · 06 39 98 45 78 · camille.martin@exemple.fr · 7 échanges, 3 tâches, 2 projets. La fiche du 9 décembre est supprimée.
```

### Page 4 · Biens et mandats

#### b01-Biens · Biens · vue Biens

Fichier [b01-Biens.dc.html](b01-Biens.dc.html) · écran 16.

```text
[composant Nav · actif : biens]
Biens et mandats
Nouveau bien
Biens 64
Mandats 9
Archivés
Chercher par morceau d'adresse
Tous
En mandat
Sous offre
Estimation
Vendus
Cartes
Tableau
En mandat
289 000 € 12 rue des Lilas, Rennes T4 · 86 m² · exclusif
Estimation
Prix à fixer 80 avenue du Test, Rennes Maison · 120 m²
Mandat échu
215 000 € 5 place Hoche, Rennes T3 · 64 m² · simple
En mandat
412 000 € 3 chemin du Moulin, Cesson Maison · 145 m²
Sous offre
198 000 € 18 bd de la Liberté, Rennes T2 · 48 m²
Propriétaire en veille
— 7 rue Saint-Malo, Rennes T3 · 70 m²
Vendu
340 000 € 22 rue Poullain-Duparc T5 · 110 m²
Jamais contacté
Prix à fixer 41 rue de Paris, Rennes Immeuble · pige
8 sur 64
Afficher les 8 suivants
```

#### b02-Mandats · Biens · vue Mandats

Fichier [b02-Mandats.dc.html](b02-Mandats.dc.html) · écran 17.

```text
[composant Nav · actif : biens]
Biens et mandats
Nouveau bien
Biens 64
Mandats 9
Archivés
9 Mandats actifs
4 Exclusifs
1 Échu à traiter
2 Finissent dans le mois
Bien
N° registre
Type
Prix
Fin du mandat
Mise en vente
5 place Hoche
Jeanne Bernard
2026-041
Simple
215 000 €
Échu le 12 déc.
Complète
3 chemin du Moulin
Famille Le Gall
2026-044
Exclusif
412 000 €
Dans 18 j
DPE manquant
12 rue des Lilas
Camille Martin
2026-047
Exclusif
289 000 €
14 mars 2027
Photos à faire
18 bd de la Liberté
Yves Cadiou
2026-039
Simple
198 000 €
Sous offre
Complète
```

#### b03-FicheBien · Fiche bien · Vue d’ensemble

Fichier [b03-FicheBien.dc.html](b03-FicheBien.dc.html) · écran 18.

```text
[composant Nav · actif : biens]
Biens
› 12 rue des Lilas 3 sur 20
‹
›
12 rue des Lilas, Rennes
En mandat exclusif T4 · 86 m² · 289 000 €
Copier l'adresse
Itinéraire
Ouvrir le mandat
Consigner un échange
•••
Vue d'ensemble
Activité
Acquéreurs 5
Tâches 4
Détails et photos
Propriétaires
CM
Camille Martin Accord d'appel ✓
Appeler
HM
Hugo Martin Pas demandé
Appeler
Prochaine tâche
Faire les photos Prévu mar. 15 déc. · checklist de mise en vente
Demain
Dans 3 j
C'est fait
Mise en vente
3 sur 6
✓ Diagnostics ✓ Panneau ✓ Mandat au registre ○ Photos · dans 1 j ○ Annonce rédigée ○ Diffusion
Acquéreurs correspondants
Voir les 5 ›
TM
Thomas Moreau Correspond à 92 % · déjà visité
Visité
KL
Karim Lefèvre Correspond à 86 %
Proposer
Historique des prix
14 déc. 2026
289 000 € · mise en mandat
6 déc. 2026
Estimation 275 – 295 k€
Dernier échange : appel avec Camille Martin, aujourd'hui.
```

#### b04-FicheBienAcquereurs · Fiche bien · Acquéreurs

Fichier [b04-FicheBienAcquereurs.dc.html](b04-FicheBienAcquereurs.dc.html) · écran 19.

```text
[composant Nav · actif : biens]
Biens
› 12 rue des Lilas 3 sur 20
‹
›
12 rue des Lilas, Rennes
En mandat exclusif T4 · 86 m² · 289 000 €
Copier l'adresse
Itinéraire
Ouvrir le mandat
Consigner un échange
•••
Vue d'ensemble
Activité
Acquéreurs 5
Tâches 4
Détails et photos
Acquéreurs correspondants
Marge au-dessus du budget : 5 % (Réglages)
KL
Karim Lefèvre · 86 % Budget 300 k€ ✓ · secteur Centre ✓ · 80 m² min. ✓ · 3 chambres ✗
Refuser
Proposer
EB
Élise Brun · 78 % Budget 280 k€ ~ (+3 %) · secteur ✓ · surface ✓
Refuser
Proposer
Déjà proposé
TM
Thomas Moreau Proposé le 2 déc. · visité le 14 déc. · intéressé, deuxième visite
Visité
Ouvrir le projet
LP
Lucie Petit Proposé le 3 déc. · a décliné : pas de stationnement
Refusé
Demandes reçues pour ce bien
SB
Sophie Blanc SeLoger · reçue il y a 2 h · pas encore qualifiée
Qualifier
```

#### b05-FicheBienDetails · Fiche bien · Détails et photos

Fichier [b05-FicheBienDetails.dc.html](b05-FicheBienDetails.dc.html) · écran 20.

```text
[composant Nav · actif : biens]
Biens
› 12 rue des Lilas 3 sur 20
‹
›
12 rue des Lilas, Rennes
En mandat exclusif T4 · 86 m² · 289 000 €
Copier l'adresse
Itinéraire
Ouvrir le mandat
Consigner un échange
•••
Vue d'ensemble
Activité
Acquéreurs 5
Tâches 4
Détails et photos
Caractéristiques
Modifier
Type
Appartement T4
Surface
86 m² · 3 chambres
Étage
3e sans ascenseur
Extérieur
Balcon 6 m²
Annexes
Cave
Copropriété
24 lots · 1 450 €/an
Taxe foncière
1 120 €
Diagnostics
Modifier
DPE
D · 212 kWh
GES
D · 38 kg
Amiante
Négatif
Électricité
Anomalies mineures
Position sur la carte
Épingle placée · glisser pour corriger
Description de l'annonce
Mentions obligatoires : DPE ✓ GES ✓ honoraires ✓ statut ✓
Au cœur du Thabor, lumineux T4 de 86 m² avec balcon, cuisine refaite, trois chambres…
Photos
6 · glisser pour ranger, la première est la photo principale
Ajouter des photos
```

#### b06-ModifierBien · Nouveau bien / modifier un bien

Fichier [b06-ModifierBien.dc.html](b06-ModifierBien.dc.html) · écran 21.

```text
[composant Nav · actif : biens]
Biens
›
12 rue des Lilas
› Modifier
Modifier le bien
Annuler
Enregistrer
Adresse
Le bien
Prix
Diagnostics
Propriétaires
Description
Adresse
Numéro
12
Rue
rue des Lilas
Code postal
35000
Commune
Rennes
Rangé dans la rue « rue des Lilas » · zone Thabor
Le bien
Type
Appartement
Maison
Terrain
Immeuble
Local
Pièces
4
Chambres
3
Surface
86 m²
Étage
3
Prix
Prix affiché
289 000 €
Honoraires
5 % TTC
À la charge de
Vendeur
Diagnostics
DPE
D · 212
GES
D · 38
Date du DPE
3 nov. 2026
```

#### b07-FicheMandat · Fiche mandat

Fichier [b07-FicheMandat.dc.html](b07-FicheMandat.dc.html) · écran 22.

```text
[composant Nav · actif : biens]
Mandats
› n° 2026-047
Mandat exclusif n° 2026-047
Actif 12 rue des Lilas · Camille Martin · signé le 14 déc. 2026 · fin le 14 mars 2027
Compte rendu au vendeur
Prolonger…
Avenant de prix…
•••
Mise en vente 3/6
Le contrat
Visites 2
Comptes rendus 0
Avenants
Diffusion bloquée jusqu'au 28 déc. Mandat signé au domicile du vendeur : délai de rétractation de 14 jours.
Demande expresse écrite reçue
Checklist de mise en vente
rangée par échéance
Mandat inscrit au registre
Fait le 14 déc.
Diagnostics reçus
Fait le 14 déc.
Panneau posé
Fait le 14 déc.
Photos
Dans 1 j
Annonce rédigée Manque la mention de votre statut d'agent commercial ·
L'ajouter
Dans 3 j
Diffusion sur les portails Possible à partir du 28 déc.
28 déc.
Le contrat, en bref
Prix
289 000 €
Honoraires
5 % TTC · 14 450 €
Signé à domicile
Oui
Durée
3 mois, reconductible
Projet de vente lié
Camille Martin · 12 rue des Lilas
Contact
Découv.
Estim.
Suivi
Mandat
Prochain compte rendu au vendeur : 28 déc. (tous les 15 jours)
```

#### b08-CompteRendu · Compte rendu au vendeur

Fichier [b08-CompteRendu.dc.html](b08-CompteRendu.dc.html) · écran 23.

```text
[composant Nav · actif : biens]
Mandats
›
n° 2026-037
› Compte rendu
Compte rendu à Jeanne Bernard
Déjà envoyé ? Consigner l'envoi
5 place Hoche · dernier compte rendu le 30 nov.
Texte à envoyer
SMS
Courriel
Bonjour Jeanne, Voici le point de la quinzaine sur votre appartement place Hoche : 412 vues de l'annonce, 9 demandes, 3 visites. Les retours portent surtout sur le prix…
Ouvrir dans Messages
Consigner l'envoi
Ce que le texte reprend
Début du mandat
12 sept.
Visites
3 depuis le 30 nov.
Demandes
9
Retours
Prix jugé élevé (2), pas de parking (1)
Relisez puis corrigez librement : rien n'est envoyé par le CRM.
```

### Page 5 · Projets et ventes

#### p01-Projets · Projets · Vendeurs

Fichier [p01-Projets.dc.html](p01-Projets.dc.html) · écran 24.

```text
[composant Nav · actif : projets]
Projets
Colonnes
Liste
Nouveau projet vendeur
Vendeurs 14
Acquéreurs 22
À recontacter 5
Perdus
Température ▾
Source ▾
Sans action seulement
Glisser une carte d'une colonne à l'autre pour changer d'étape
Premier contact 3 source
Hélène Vasseur
Boitage Thabor Rappel 14 janv.
Marc Roux !
Pige Aucune action
Yann Le Bris
Recommandation Rappel lun.
Découverte 4 projet, délai
Anne Guérin !
Maison Cesson · 3 sem. Aucune action
Paul Ménard
T2 centre · 5 j RDV ven. 10 h
Iris Caro
T3 Sud-Gare · 9 j Rappel jeu.
+ 1 autre
Estimation 3 avis remis
Léa Fausse Chaud
Maison avenue du Test Relance en retard 2 j
Camille Martin Chaud
12 rue des Lilas · 12 j Signature jeu. 18 h
Noé Fabre
T4 Jeanne d'Arc Avis à envoyer
Suivi 2 objections
Rose Hamon
T3 Colombier · 3 sem. Rappel 22 déc.
Louis Tanguy
Maison Bréquigny Rappel 6 janv.
Mandat signé 2 simple, exclusif
Famille Le Gall
Exclusif · 412 000 € DPE à compléter
Jeanne Bernard
Simple · 215 000 € Mandat échu
```

#### p02-ProjetVendeur · Projet vendeur

Fichier [p02-ProjetVendeur.dc.html](p02-ProjetVendeur.dc.html) · écran 25.

```text
[composant Nav · actif : projets]
Projets
› Vendeurs › Léa Fausse 2 sur 3 dans « Estimation »
‹
›
Projet de vente · Léa Fausse
Maison, 80 avenue du Test
Appeler
Consigner un échange
•••
Premier contact
Découverte
Estimation · 12 j
Suivi
Mandat signé
Pour passer à Suivi : ✓ Rendez-vous d'estimation fait ✓ Fourchette notée ○ Avis de valeur remis
Passer à Suivi
Vue d'ensemble
Activité
Tâches 3
Détails et notes
Prochaine action · en retard de 2 j Relancer : retour sur l'avis de valeur
Demain
Lundi
C'est fait
Contact
LF
Léa Fausse 06 39 98 21 09 · chaud
Fiche
Bien
80 avenue du Test Maison · 120 m²
Itinéraire
Le projet
Motif
Succession
Délai
Vendre avant l'été 2027
Source
Recommandation · Me Durand
Estimation
380 – 410 k€ · avis à remettre
Derniers échanges
Estimation · 6 déc.
Bon état, toiture à revoir. Trois héritiers, une seule interlocutrice.
Appel · 1er déc.
Prise de rendez-vous.
```

#### p03-ProjetAcquereur · Projet acquéreur · Biens proposés

Fichier [p03-ProjetAcquereur.dc.html](p03-ProjetAcquereur.dc.html) · écran 26.

```text
[composant Nav · actif : projets]
Projets
› Acquéreurs › Thomas Moreau
Projet d'achat · co-acquéreuse : Julie Moreau
Thomas Moreau · T4 Rennes centre, 300 k€
Appeler
Consigner un échange
•••
Demande
Qualification
Sélection
Visites · 4 j
Pour noter une offre acceptée : ✓ Compte rendu de visite ○ Offre enregistrée
Offre acceptée…
Vue d'ensemble
Activité
Biens proposés 4
Tâches
Sa recherche
Offres
Nouvelle offre
278 000 € sur le T4 12 rue des Lilas Condition de prêt · faite le 14 déc. · attend la réponse du vendeur
En attente
Refuser
Contre-proposition
Accepter
Sélection
les biens proposés à Thomas
T4 12 rue des Lilas · 289 000 € Visité le 14 déc. · intéressé · + luminosité − pas de parking
Visité
Planifier une visite
T4 3 rue Nantaise · 305 000 € Proposé le 10 déc. · pas encore de réponse
Proposé
Planifier une visite
T3 9 quai Lamartine · 268 000 € Refusé : trop petit
Refusé
Biens correspondants
pas encore proposés
T5 22 rue d'Antrain · 312 000 € · 84 % Budget ~ (+4 %) · secteur ✓ · surface ✓ · chambres ✓
Écarter
Proposer
```

#### p04-Ventes · Ventes · liste

Fichier [p04-Ventes.dc.html](p04-Ventes.dc.html) · écran 27.

```text
[composant Nav · actif : ventes]
Ventes
Une vente s'ouvre en acceptant une offre, depuis le projet de l'acquéreur
En cours 3
Vendues 7
Annulées
38 600 € Honoraires en attente d'acte
1 Échéance dépassée
2 Échéances dans 7 jours
5 Pièces manquantes
Vente
Étape
Prochaine échéance
Pièces
Honoraires
Bernard → Lemoine
5 place Hoche
Compromis
Prêt : dépassée de 4 j
4 sur 6
10 750 €
Cadiou → Nouri
18 bd de la Liberté
Financement
Accord de prêt · 18 déc.
6 sur 6
9 900 €
Le Goff → Perrin
2 allée Morvan
Acte
Acte · 22 déc., Me Garnier
6 sur 6
17 950 €
```

#### p05-FicheVente · Fiche vente

Fichier [p05-FicheVente.dc.html](p05-FicheVente.dc.html) · écran 28.

```text
[composant Nav · actif : ventes]
Ventes
› Bernard → Lemoine
Vente · 5 place Hoche
Jeanne Bernard → Hugo Lemoine
Modifier
Consigner un échange
•••
Offre acceptée
Compromis · 9 j
Financement
Acte
Honoraires
Pour passer à Financement : ✓ Compromis signé le 5 déc. ✓ Rétractation finie le 15 déc. ○ Dossier de prêt déposé
Passer à Financement
Échéancier
Pièces du dossier 4/6
Parties et notaires
Honoraires
Activité
Échéancier
créé au compromis · une tâche par échéance · alerte 7 jours avant
Fin de la rétractation de l'acquéreur 10 jours après notification
15 déc. · passée
Dépôt de la demande de prêt Condition suspensive
10 déc. · dépassée de 4 j
Appeler l'acquéreur
Obtention du prêt Possible à partir du 19 déc.
20 janv.
Signature de l'acte Étude Me Garnier
5 mars
Vigilance sur l'origine des fonds
Apport personnel justifié
Prêt bancaire
Donation
À vérifier avant l'acte.
Honoraires
Prévus
10 750 € · votre part 7 525 €
Encaissement prévu
mars 2027
Honoraires encaissés…
```

### Page 6 · Prospection

#### r01-Carte · Carte du secteur

Fichier [r01-Carte.dc.html](r01-Carte.dc.html) · écran 29.

```text
[composant Nav · actif : carte]
Carte du secteur
64 biens placés · 3 sans position
Placer les 3 biens
Autour de moi
Situation (toucher pour isoler)
Jamais contacté · 21 Déjà contacté · 18 Propriétaire en veille · 9 En estimation · 4 En mandat · 9 Vendu · 7 Retiré · 2
Type de bien
Tous
Zone
Thabor
Dernier échange
Plus de 6 mois
Parc du Thabor
12 rue des Lilas En mandat · T4 · Camille Martin
Ouvrir la fiche
Itinéraire
```

#### r02-Zones · Zones

Fichier [r02-Zones.dc.html](archives/r02-Zones.dc.html) · écran 30.

```text
[composant Nav · actif : zones]
Zones
Regrouper des rues
Nouvelle zone
Les rues se rangent en quartiers, les quartiers en secteurs. Une zone sans action depuis 30 jours est à reprendre.
Chercher une zone ou une rue
Secteurs
Quartiers
Rues seules
Zone
Biens
Mandats
Ventes
Dernière action
Rennes centre
Secteur · 3 quartiers
41
5
4
Il y a 2 j · porte-à-porte
Thabor
Quartier · 6 rues
23
3
2
Il y a 41 j · boitage
Sainte-Anne
Quartier · 4 rues
12
1
Il y a 6 j · appel
Cesson-Sévigné
Secteur · 2 quartiers
18
2
1
Il y a 9 j · estimation
```

#### r03-FicheZone · Fiche zone

Fichier [r03-FicheZone.dc.html](archives/r03-FicheZone.dc.html) · écran 31.

```text
[composant Nav · actif : zones]
Zones
› Thabor
Quartier · secteur Rennes centre
Thabor
Regrouper des rues
Nouvelle campagne ici
•••
La zone en chiffres
Rues 6
Biens 23
Contacts 31
Notes
23 Biens connus
3 Mandats en cours
2 Ventes cette année
41 j Depuis la dernière action
Biens par statut
Jamais contacté
9
Déjà contacté
6
En veille
3
En mandat
3
Vendus
2
Rues de la zone
rue des Lilas 8 biens · dernière action il y a 2 j
rue de Paris 6 biens · il y a 41 j
rue Saint-Melaine 5 biens · il y a 3 mois
place Hoche 4 biens · il y a 6 j
Voir les 2 autres rues
```

#### r04-Campagnes · Campagnes

Fichier [r04-Campagnes.dc.html](archives/r04-Campagnes.dc.html) · écran 32.

```text
[composant Nav · actif : campagnes]
Campagnes
Nouvelle campagne
En cours 2
Terminées 11
Campagne
Type
Effort
Contacts
Retour
Estimations · mandats
Thabor, décembre
Commencée le 7 déc.
Porte-à-porte
86 portes
4
4,7 %
1 · 0
Sainte-Anne, flyers
Le 2 déc.
Boitage
400 exemplaires
3
0,8 %
1 · 1
Thabor, octobre
Terminée
Boitage
350 exemplaires
6
1,7 %
2 · 1
```

#### r05-FicheCampagne · Fiche campagne · bilan

Fichier [r05-FicheCampagne.dc.html](r05-FicheCampagne.dc.html) · écran 33.

```text
[composant Nav · actif : campagnes]
Campagnes
› Thabor, décembre
Porte-à-porte · zone Thabor · depuis le 7 déc.
Thabor, décembre
Modifier
Mode terrain
Bilan
Rues 3
Contacts 4
Notes
86 Portes frappées
4 Contacts créés
4,7 % Taux de retour
1 Estimation
0 Mandat
Résultat des portes
Absent
53
Pas intéressé
21
À revoir
8
Contact créé
4
Contacts de la campagne
Rattacher un contact
HV
Hélène Vasseur 14 rue de Paris
GT
Gilles Tessier 3 rue des Lilas · estimation
MD
Marie Daniel 22 rue de Paris
```

#### r06-Terrain · Mode terrain

Fichier [r06-Terrain.dc.html](r06-Terrain.dc.html) · écran 34.

```text
[composant Nav · actif : campagnes]
Thabor, décembre
› Terrain
rue de Paris · côté pair
Changer de rue
Terminer
Porte suivante
−
24
+
Impair
Pair
Absent
Pas intéressé
À revoir
Contact créé
Dernières portes
Annuler la dernière porte
22 Absent il y a 1 min
20 À revoir · revenir samedi il y a 3 min
18 Contact créé · Marie Daniel il y a 6 min
```

#### r07-Pige · Pige

Fichier [r07-Pige.dc.html](r07-Pige.dc.html) · écran 35.

```text
[composant Nav · actif : pige]
Pige
Noter une annonce
Pas encore appelées 5
À rappeler 2
En cours
Closes
T3 · 41 rue de Paris · 235 000 € Leboncoin · notée le 12 déc. · particulier
Ouvrir l'annonce
Appeler
Maison · 9 rue du Bourg, Cesson · 389 000 € PAP · notée le 11 déc.
Ouvrir l'annonce
Appeler
T2 · 6 rue Saint-Melaine · 172 000 € Leboncoin · notée le 10 déc. · refus de démarchage indiqué
Ouvrir l'annonce
Règle du démarchage : sans accord « oui », le motif de l'appel doit être noté le jour même. La fiche annonce l'exige avant d'enregistrer l'appel.
```

#### r08-FicheAnnonce · Fiche annonce

Fichier [r08-FicheAnnonce.dc.html](r08-FicheAnnonce.dc.html) · écran 36.

```text
[composant Nav · actif : pige]
Pige
› 41 rue de Paris
Annonce Leboncoin · notée le 12 déc.
T3, 41 rue de Paris · 235 000 €
Voir l'annonce en ligne
•••
Noter l'appel
Accord pour le démarchage
Oui
Non
Pas demandé
Motif, obligatoire sans accord
Proposer une estimation gratuite
À noter aujourd'hui, sinon l'appel est refusé.
Réponse
Pas de réponse
À rappeler
Pas intéressé
Rendez-vous
Note
Rappeler après les fêtes, veut d'abord tenter seul.
Enregistrer l'appel
L'annonce
Prix
235 000 €
Surface
64 m²
Téléphone
06 98 …
Copier
Vendeur
Chercher la fiche du vendeur ou la créer
Appels notés
Aucun pour l'instant.
```

### Page 7 · Pilotage

#### t01-TableauDeBord · Tableau de bord · Effort

Fichier [t01-TableauDeBord.dc.html](t01-TableauDeBord.dc.html) · écran 37.

```text
[composant Nav · actif : tableau]
Tableau de bord
Semaine
12 semaines
Année
Effort
Transformation
Revenu
Sources
Hygiène 9
Est-ce que je travaille assez ? Chaque chiffre ouvre la liste de ses dossiers.
Appels cette semaine 34 / 40
Portes frappées 86 / 60
Nouveaux contacts 7 / 10
Estimations 2 / 2
Appels, 12 dernières semaines
objectif 40 par semaine
S40 S51
Répartition du temps
Prospection
38 %
Rendez-vous
27 %
Visites
18 %
Administratif
17 %
Les autres onglets suivent le même gabarit : une question en titre, 4 chiffres cliquables, un graphique, une liste. Transformation : estimations → mandats → ventes, part d'exclusifs, visites par offre, délai de vente, étape où les dossiers se perdent. Revenu : en attente d'acte, encaissé face à l'objectif, portefeuille pondéré, trésorerie 3 et 6 mois. Sources : contacts, mandats et ventes par origine, délai de réponse aux demandes, meilleurs prescripteurs, proches sans nouvelles. Hygiène : sans prochaine action, tâches en retard, vendeurs sans compte rendu.
```

#### t01b-TableauRevenu · Tableau de bord · Transformation

Fichier [t01b-TableauRevenu.dc.html](t01b-TableauRevenu.dc.html) · écran 38.

```text
[composant Nav · actif : tableau]
Tableau de bord
Semaine
12 semaines
Année
Effort
Transformation
Revenu
Sources
Hygiène 9
Est-ce que je transforme bien ?
Du projet à la vente, cette année
42 projets de vente ouverts
24 estimés · 57 %
11 mandats · 46 %
7 vendus · 64 %
5 sur 11 Mandats exclusifs
6,5 Visites par offre
74 j Délai moyen de vente
Suivi Étape où se perdent le plus de dossiers
Motifs de perte
Mandat signé ailleurs
5
Projet abandonné
3
Prix jugé trop bas
2
```

#### t02-Indicateur · Tableau de bord · dossiers d’un indicateur

Fichier [t02-Indicateur.dc.html](t02-Indicateur.dc.html) · écran 39.

```text
[composant Nav · actif : tableau]
Tableau de bord
› Hygiène
Vendeurs sans compte rendu depuis 15 jours
3
Doit tendre vers zéro. Chaque ligne ouvre directement le compte rendu à envoyer.
JB
Jeanne Bernard · 5 place Hoche Dernier compte rendu le 30 nov. · 15 jours
Préparer le compte rendu
LG
Famille Le Gall · 3 chemin du Moulin Aucun compte rendu depuis la signature, le 20 nov.
Préparer le compte rendu
YC
Yves Cadiou · 18 bd de la Liberté Dernier le 28 nov.
Préparer le compte rendu
```

#### t03-Revue · Revue du vendredi · étape Pipelines

Fichier [t03-Revue.dc.html](t03-Revue.dc.html) · écran 40.

```text
[composant Nav · actif : revue]
Semaine 51 · 20 minutes
Revue du vendredi
Revues passées
‹ Chiffres
Retards ›
✓ Chiffres · 3 min
2 Pipelines · 8 min
3 Retards · 4 min
4 Hygiène · 2 min
5 Prospection · 3 min
11 dossiers sur 19 passés en revue
Vendeurs
Acquéreurs
Ventes
Demandent un geste
d'abord
AG
Anne Guérin · Découverte Rien de prévu dernier échange il y a 3 semaines
Rien à faire
Ouvrir la fiche
Prévoir une action
LF
Léa Fausse · Estimation Action en retard relance du 12 déc.
Rien à faire
Ouvrir la fiche
Prévoir une action
RH
Rose Hamon · Suivi Sans échange depuis 15 j
Rien à faire
Ouvrir la fiche
Prévoir une action
Déjà revus
Camille Martin · Estimation Signature jeu. 17 déc.
Afficher les 10 autres
Étape 5 · Prospection : plan de la semaine suivante, « Ajouter un créneau » (pige, porte-à-porte, boitage, appels, réseaux ; jour, heure, durée), « Bloquer » crée les rendez-vous, puis la note de la semaine et « Terminer la revue ».
```

#### t04-RevuesPassees · Revues passées

Fichier [t04-RevuesPassees.dc.html](t04-RevuesPassees.dc.html) · écran 41.

```text
[composant Nav · actif : revue]
Revue du vendredi
› Revues passées
Revues passées
Semaine 50
faite le ven. 11 déc.
« Bonne semaine terrain, trop peu d'appels aux acquéreurs. Relancer Thabor. »
Lun. 9 h · Pige 1 h Mar. 14 h · Porte-à-porte 2 h Jeu. 10 h · Appels 1 h 30
Semaine 49
faite le ven. 4 déc.
« Deux estimations, un mandat. Ne pas lâcher la pige. »
Lun. 9 h · Pige 1 h Mer. 14 h · Boitage 2 h
Semaine 48
faite le sam. 28 nov.
« Semaine courte, priorité aux comptes rendus vendeurs. »
```

#### t05-Objectifs · Objectifs

Fichier [t05-Objectifs.dc.html](t05-Objectifs.dc.html) · écran 42.

```text
[composant Nav · actif : objectifs]
Objectifs 2027
Année ▾
Enregistrer
Saisissez les honoraires visés : le CRM remonte le pipeline jusqu'à l'effort de chaque semaine.
Honoraires visés
90 000 €
Honoraire moyen par vente
7 500 €
Taux de transformation
Contacts → estimations
20 %
Réel : 22 % ·
Accepter
Estimations → mandats
45 %
Réel : 46 % ·
Accepter
Mandats → ventes
65 %
Sur 100 mandats, combien se vendent
Ce qu'il vous faut
Étape
Par an
Par mois
Par semaine
Ventes
12
1
0,3
Mandats
19
1,6
0,4
Estimations
41
3,4
0,9
Nouveaux contacts
205
17
4,3
Effort chaque semaine
40 Appels de prospection
60 Portes frappées
Laissé vide, un champ reprend le chiffre du calcul.
```

#### t06-Journal · Journal

Fichier [t06-Journal.dc.html](t06-Journal.dc.html) · écran 43.

```text
[composant Nav · actif : journal]
Journal
tous les échanges
Période : 30 derniers jours ▾
Tout
Appels 112
Rendez-vous 18
Visites 9
Messages 41
Portes 86
Notes
Lundi 14 décembre
10 h 20
Appel · Camille Martin Joint A reçu l'avis de valeur, veut en parler avec son mari…
12 rue des Lilas
9 h 00
Visite · Thomas Moreau Intéressé Luminosité, cuisine refaite · pas de stationnement
12 rue des Lilas
Vendredi 11 décembre
16 h 10
Porte-à-porte · 22 portes Campagne Thabor, décembre · rue de Paris
11 h 30
Message · Jeanne Bernard Compte rendu de la quinzaine envoyé
5 place Hoche
4 sur 266
Afficher les jours précédents
```

### Page 8 · Mon activité

#### m01-Finances · Commissions et frais

Fichier [m01-Finances.dc.html](m01-Finances.dc.html) · écran 44.

```text
[composant Nav · actif : finances]
Commissions et frais
Une aide, pas une comptabilité : votre comptable fait foi.
2026 ▾
Export tableur (.csv)
Nouvelle dépense
Synthèse
Commissions 10
Frais 48
Trajets 63
52 300 € Encaissé
6 840 € Frais
45 460 € Encaissé moins frais
4 120 km Kilomètres
Commissions
Prévu
90 950 €
Encaissé
52 300 €
Reste à encaisser
38 650 €
Écart
−1 200 € sur la vente Perrin
« Honoraires à préciser » : 1 vente sans montant prévu.
Frais par catégorie
Carburant
3 010 €
Publicité
1 780 €
Logiciels
960 €
Repas
620 €
Autre
470 €
Par mois
Mois
Encaissé
Frais
Kilomètres
Décembre
0 €
412 €
286
Novembre
17 950 €
690 €
402
Octobre
9 900 €
540 €
371
Onglet Trajets : « Nouveau trajet » avec la date, le rendez-vous du jour d'un clic (il écrit le motif), la distance d'un aller, doublée sauf si « Aller et retour » est décoché.
```

#### m02-Formation · Formation et échéances

Fichier [m02-Formation.dc.html](m02-Formation.dc.html) · écran 45.

```text
[composant Nav · actif : formation]
Formation et échéances
2026 ▾
Vos obligations personnelles. Les chiffres légaux sont résumés de mémoire : à faire valider.
Formation continue
Modifier l'objectif
8 h sur 14 h cette année 6 h manquantes
Loi Hoguet et déontologie 12 mars · organisme FNAIM · attestation jointe
4 h
Lutte contre le blanchiment 3 juin · e-learning
4 h
Ajouter une formation
Échéances professionnelles
Assurance RCP Fin le 31 janv. 2027 · alerte affichée (60 j)
Renouvelée
Attestation d'habilitation Fin le 30 sept. 2027
Carte d'agent commercial (RSAC) Fin le 12 avr. 2028
Ajouter une échéance
Alerte 60 jours avant, rappel à 30 jours même reportée, rouge une fois dépassée.
```

#### m03-Inactives · Fiches inactives

Fichier [m03-Inactives.dc.html](m03-Inactives.dc.html) · écran 46.

```text
[composant Nav · actif : inactives]
Fiches inactives
Tri du trimestre · dernier tri le 14 sept. · rien n'est jamais supprimé tout seul
Sans échange depuis : 3 ans ▾
J'ai fait le tri
Prospects et contacts 12
Clients avec une vente 2
Historique des tris
RG
René Gautier Prospect · dernier échange le 2 oct. 2023 · appel
Relancer
Anonymiser…
Supprimer…
SL
Sylvie Lemaire Propriétaire · dernier échange le 14 août 2023 · boitage
Relancer
Anonymiser…
Supprimer…
—
Fiche sans nom Aucun échange noté · créée le 5 mai 2023
Relancer
Anonymiser…
Supprimer…
Afficher les 9 autres
Anonymiser efface le nom, les coordonnées et les notes, et garde les statistiques. Les clients ayant une vente sont gardés 5 ans après la vente, dans leur propre onglet.
```

### Page 9 · Réglages

#### g01-Reglages · Réglages · Général

Fichier [g01-Reglages.dc.html](g01-Reglages.dc.html) · écran 47.

```text
[composant Nav · actif : reglages]
Réglages
Enregistrer
Général
Automatisations
Modèles de messages
Agenda du téléphone
Données et sauvegarde
Apparence
Vous
Votre nom (pour le salut d'Aujourd'hui)
Alex
Mention de votre statut d'agent commercial (obligatoire dans les annonces)
Agent commercial immobilier, inscrit au RSAC de Rennes sous le n° …
Préférences
Marge acceptée au-dessus du budget d'un acquéreur
5 %
Fiches inactives : sans échange depuis
3 ans
Compte
Version 3.4
Connecté en tant que Alex
Se déconnecter
```

#### g02-Automatisations · Réglages · Automatisations

Fichier [g02-Automatisations.dc.html](g02-Automatisations.dc.html) · écran 48.

```text
[composant Nav · actif : reglages]
Réglages
Enregistrer
Général
Automatisations
Modèles de messages
Agenda du téléphone
Données et sauvegarde
Apparence
Les tâches qui suivent se créent seules et portent « ⚡ Auto ». Rien n'est jamais envoyé sans vous.
Suivi d'estimation
Active
Envoyer l'avis de valeur
J + 2
Rappeler le vendeur
J + 7
S'annule quand le mandat est signé.
Mise en vente
Active
Diagnostics, photos, annonce, panneau, diffusion · compte rendu au vendeur tous les 15 jours
Suivi de visite
Active
Rappel de l'acquéreur à J + 1 · s'arrête quand l'offre est acceptée
Échéancier de la vente
Active
Rétractation, dépôt et obtention du prêt, acte · alerte 7 jours avant
Veille client après l'acte
Active
Avis à J + 7, recommandation à J + 30, nouvelles à 6 mois et à la date anniversaire
Prochaine action selon la température
Chaud
1 semaine
Tiède
1 mois
Froid
3 mois
Veille
6 mois
```

#### g03-Modeles · Réglages · Modèles de messages

Fichier [g03-Modeles.dc.html](g03-Modeles.dc.html) · écran 49.

```text
[composant Nav · actif : reglages]
Réglages
Nouveau modèle
Général
Automatisations
Modèles de messages
Agenda du téléphone
Données et sauvegarde
Apparence
Avis de valeur SMS · suivi d'estimation
Confirmation de visite SMS
Après boitage SMS · prospection
Demande d'avis Courriel · veille client
Anniversaire d'achat Courriel · veille client
Nom du modèle
Avis de valeur
Envoyé par
SMS
Courriel
Texte
Bonjour {prénom}, comme convenu voici mon avis de valeur pour votre bien {adresse du bien}…
Champs : {prénom} {adresse du bien} {date} {heure}
Rétablir le texte conseillé
Enregistrer
Jamais proposé à une personne qui a refusé le démarchage, pour un modèle de prospection.
```

#### g04-Agenda · Réglages · Agenda du téléphone

Fichier [g04-Agenda.dc.html](g04-Agenda.dc.html) · écran 50.

```text
[composant Nav · actif : reglages]
Réglages
Général
Automatisations
Modèles de messages
Agenda du téléphone
Données et sauvegarde
Apparence
Mon lien d'agenda
Actif
Sens unique : vos rendez-vous partent vers l'agenda du téléphone. Titre, heure, durée, adresse et lien vers la fiche, des 30 derniers jours et à venir. Ce lien est secret.
https://…/agenda/••••••••••••.ics
Copier le lien
S'abonner sur cet appareil
Dernière lecture par un agenda : aujourd'hui, 8 h 12
Régénérer le lien…
Couper le flux…
Comment s'abonner
iPhone
Android
Mac
Outlook
Google Agenda
Ouvrez ImmoCRM dans Safari sur l'iPhone, puis « S'abonner sur cet appareil ».
Sinon : Réglages de l'iPhone → Calendrier → Comptes → Ajouter un compte → Autre → Ajouter un calendrier avec abonnement.
Collez le lien, Suivant, Enregistrer. Nouvelles données : toutes les 15 minutes.
```

#### g05-Donnees · Réglages · Données et sauvegarde

Fichier [g05-Donnees.dc.html](g05-Donnees.dc.html) · écran 51.

```text
[composant Nav · actif : reglages]
Réglages
Général
Automatisations
Modèles de messages
Agenda du téléphone
Données et sauvegarde
Apparence
Sauvegarde de vos données
Dernier export
il y a 3 jours
Dernière sauvegarde automatique
cette nuit, 3 h 00
Exporter toutes mes données
Rangez le fichier hors de l'appareil. Un rappel apparaît après 7 jours sans export.
Usage de Supabase
Base de données · 182 Mo sur 500 Mo
Fichiers · 0,84 Go sur 1 Go
Plus de 80 % de l'offre gratuite : pensez à alléger les photos anciennes.
Projet connecté
RÉEL
Les outils de test (données fictives, simuler une activité) n'apparaissent que sur le projet de test.
```

#### g06-Apparence · Réglages · Apparence et thème

Fichier [g06-Apparence.dc.html](g06-Apparence.dc.html) · écran 52.

```text
[composant Nav · actif : reglages]
Réglages
Général
Automatisations
Modèles de messages
Agenda du téléphone
Données et sauvegarde
Apparence
Sur cet appareil
Mode
Auto
Clair
Sombre
Zoom · 90 %
De 50 % à 125 %. À 90 %, plus de contenu sans rapetisser les boutons.
Thème du compte
Créer un thème
Origine
Forêt
Prune
Modifier le thème « Forêt »
Annuler
Enregistrer
Police
Inter
Taille du texte
15 px
Arrondis
12 px
Clair
Sombre
Fond
#F4F2EC
Texte
#1A1D1B
Accent
#2E6B4E
Navigation
#1F3B2D
Surface
#FFFFFF
Chaque réglage a son « Rétablir ». Une couleur trop peu lisible empêche d'enregistrer ; le rouge, le vert et l'orange ne changent pas.
Aperçu
Léa Fausse Retour sur l'avis de valeur
Appeler
```

### Page 10 · Connexion

#### x01-Connexion · Connexion, mot de passe oublié, nouveau mot de passe

Fichier [x01-Connexion.dc.html](x01-Connexion.dc.html) · écran 53.

```text
I
ImmoCRM
Connexion
Courriel
vous@exemple.fr
Mot de passe
••••••••
Se connecter
Mot de passe oublié ?
Mot de passe oublié
Saisissez votre courriel : vous recevrez un lien pour choisir un nouveau mot de passe, valable sur n'importe quel appareil.
Courriel
vous@exemple.fr
Recevoir le lien
‹ Revenir à la connexion
Nouveau mot de passe
••••••••••
Assez long
Confirmer
••••••••••
Enregistrer et entrer
En cas de coupure : un bandeau « Connexion perdue » en haut de l'écran, et « Votre session a expiré » ramène ici.
```

### Page 11 · Thème Forêt

#### f00-NavForet · Navigation, thème Forêt (composant)

Fichier [f00-NavForet.dc.html](f00-NavForet.dc.html) · composant.

```text
Colonne de navigation fixe, 256 px, fond sombre. De haut en bas :
ImmoCRM
Rechercher ⌘K
Consigner
+ Créer
Aujourd'hui (pastille 2) · Tâches et agenda (pastille 3)
PORTEFEUILLE : Contacts · Biens et mandats · Projets · Ventes
PROSPECTION : Carte du secteur · Zones · Campagnes · Pige
PILOTAGE : Tableau de bord · Revue du vendredi · Objectifs · Journal
MON ACTIVITÉ : Commissions et frais · Formation et échéances · Fiches inactives
Consultés récemment : Camille Martin · 12 rue des Lilas, Rennes · Vente Bernard → Lemoine
Réglages
AL · Alex · ● Tout est enregistré
```

#### f1c02-FicheContactForet · Thème Forêt · Fiche contact

Fichier [f1c02-FicheContactForet.dc.html](f1c02-FicheContactForet.dc.html) · variante du thème Forêt.

```text
[composant f00-NavForet · actif : contacts]
Contacts
› Camille Martin 12 sur 48
‹
›
CM
Camille Martin
Vendeuse Propriétaire Chaud Dernier échange il y a 8 jours
SMS
Courriel
Appeler
Consigner un échange
•••
Vue d'ensemble
Activité
Projets 2
Tâches 3
Biens 1
Prochaine action Rendez-vous signature du mandat · jeudi 17 déc., 18 h Motif : signer l'exclusif après l'avis de valeur
Demain
Dans 3 j
Lundi
Autre date
C'est fait
Coordonnées
Modifier
Mobile
06 39 98 45 78
Copier
Courriel
camille.martin@exemple.fr
Adresse
12 rue des Lilas, 35000 Rennes
Itinéraire
Origine
Boitage · campagne Thabor oct.
À savoir
Mutation pro Pressée Préfère SMS
Part à Lyon en mars, veut vendre avant. Mari décisionnaire sur le prix.
✓ Accord pour être appelée · noté le 2 oct.
Détail
Projets en cours
Tout voir
Vente 12 rue des Lilas
Contact
Découv.
Estim.
Suivi
Mandat
Estimation · 12 j · pour passer à Suivi : avis de valeur remis ✓
Achat T3 à Lyon, 300 k€ Qualification
Derniers échanges
Toute l'activité ›
Appel Joint Aujourd'hui
A reçu l'avis de valeur, veut en parler avec son mari. Signature jeudi.
Estimation 6 déc.
Fourchette 275–295 k€. Bon état, cuisine refaite.
Appel Messagerie 2 déc.
Message laissé pour caler l'estimation.
```

#### f1g06-ApparenceForet · Thème Forêt · Apparence

Fichier [f1g06-ApparenceForet.dc.html](f1g06-ApparenceForet.dc.html) · variante du thème Forêt.

```text
[composant f00-NavForet · actif : reglages]
Réglages
Général
Automatisations
Modèles de messages
Agenda du téléphone
Données et sauvegarde
Apparence
Sur cet appareil
Mode
Auto
Clair
Sombre
Zoom · 90 %
De 50 % à 125 %. À 90 %, plus de contenu sans rapetisser les boutons.
Thème du compte
Créer un thème
Origine
Forêt · actif
Prune
Modifier le thème « Forêt »
Annuler
Enregistrer
Police des titres
Bricolage Grotesque
Police du texte
Figtree
Arrondis
12 px
Clair
Sombre
Fond
#EFEAE0
Texte
#0F2E27
Accent
#D4F25A
Navigation
#0F2E27
Surface
#FFFCF6
Chaque réglage a son « Rétablir ». Une couleur trop peu lisible empêche d'enregistrer ; le rouge, le vert et l'orange ne changent pas.
Aperçu
Léa Fausse Retour sur l'avis de valeur
Appeler
```

#### f1p01-ProjetsForet · Thème Forêt · Projets

Fichier [f1p01-ProjetsForet.dc.html](f1p01-ProjetsForet.dc.html) · variante du thème Forêt.

```text
[composant f00-NavForet · actif : projets]
Projets
Colonnes
Liste
Nouveau projet vendeur
Vendeurs 14
Acquéreurs 22
À recontacter 5
Perdus
Température ▾
Source ▾
Sans action seulement
Glisser une carte d'une colonne à l'autre pour changer d'étape
Premier contact 3 source
Hélène Vasseur
Boitage Thabor Rappel 14 janv.
Marc Roux !
Pige Aucune action
Yann Le Bris
Recommandation Rappel lun.
Découverte 4 projet, délai
Anne Guérin !
Maison Cesson · 3 sem. Aucune action
Paul Ménard
T2 centre · 5 j RDV ven. 10 h
Iris Caro
T3 Sud-Gare · 9 j Rappel jeu.
+ 1 autre
Estimation 3 avis remis
Léa Fausse Chaud
Maison avenue du Test Relance en retard 2 j
Camille Martin Chaud
12 rue des Lilas · 12 j Signature jeu. 18 h
Noé Fabre
T4 Jeanne d'Arc Avis à envoyer
Suivi 2 objections
Rose Hamon
T3 Colombier · 3 sem. Rappel 22 déc.
Louis Tanguy
Maison Bréquigny Rappel 6 janv.
Mandat signé 2 simple, exclusif
Famille Le Gall
Exclusif · 412 000 € DPE à compléter
Jeanne Bernard
Simple · 215 000 € Mandat échu
```

#### f1p05-FicheVenteForet · Thème Forêt · Fiche vente

Fichier [f1p05-FicheVenteForet.dc.html](f1p05-FicheVenteForet.dc.html) · variante du thème Forêt.

```text
[composant f00-NavForet · actif : ventes]
Ventes
› Bernard → Lemoine
Vente · 5 place Hoche
Jeanne Bernard → Hugo Lemoine
Modifier
Consigner un échange
•••
Offre acceptée
Compromis · 9 j
Financement
Acte
Honoraires
Pour passer à Financement : ✓ Compromis signé le 5 déc. ✓ Rétractation finie le 15 déc. ○ Dossier de prêt déposé
Passer à Financement
Échéancier
Pièces du dossier 4/6
Parties et notaires
Honoraires
Activité
Échéancier
créé au compromis · une tâche par échéance · alerte 7 jours avant
Fin de la rétractation de l'acquéreur 10 jours après notification
15 déc. · passée
Dépôt de la demande de prêt Condition suspensive
10 déc. · dépassée de 4 j
Appeler l'acquéreur
Obtention du prêt Possible à partir du 19 déc.
20 janv.
Signature de l'acte Étude Me Garnier
5 mars
Vigilance sur l'origine des fonds
Apport personnel justifié
Prêt bancaire
Donation
À vérifier avant l'acte.
Honoraires
Prévus
10 750 € · votre part 7 525 €
Encaissement prévu
mars 2027
Honoraires encaissés…
```

#### f1q01-AujourdhuiForet · Thème Forêt · Aujourd’hui

Fichier [f1q01-AujourdhuiForet.dc.html](f1q01-AujourdhuiForet.dc.html) · variante du thème Forêt.

```text
[composant f00-NavForet · actif : aujourdhui]
Lundi 14 décembre · semaine 51
Bonjour Alex
3 sur 11 faits Fin du dernier rendez-vous vers 18 h 15
À rappeler 8
Nouvelles demandes 2
Tâches 5
Alertes 2 7
Biens à proposer 3
Maintenant · dans 25 min
Estimation chez Léa Fausse ›
11 h 00 – 12 h 00 · 80 avenue du Test, Rennes
À préparer : imprimer le mandat de vente
Appeler
Itinéraire
À rappeler
8 relances · la plus urgente en premier
Tous
Vendeurs
Acquéreurs
LF
Léa Fausse Retard 2 j Retour sur l'avis de valeur · dernier échange il y a 8 jours, rendez-vous
Reporter
Consigner
Appeler
TM
Thomas Moreau Après la visite du T3 rue des Lilas · il y a 1 jour, visite
Demain
Dans 3 j
Lundi
Fait
Appeler
JB
Jeanne Bernard Compte rendu de la quinzaine · il y a 15 jours, message
Consigner
Appeler
SN
Sami Nouri Accord de prêt attendu · il y a 6 jours, appel
Consigner
Appeler
MR
Marc Roux Veille : vente dans sa rue · jamais contacté
Consigner
Pas d'accord d'appel
Afficher les 3 autres
Dernier export de vos données : il y a 3 jours ·
Exporter
Mes 3 actions du jour
Rappeler le notaire de la vente Nouri
Signer le mandat Fausse
Ex. : boiter la rue des Lilas
Agenda du jour
Semaine ›
9 h 00
Visite T3 rue des Lilas 45 min · Thomas Moreau
11 h 00
Estimation · Léa Fausse 1 h · avenue du Test
14 h 30
Prospection · porte-à-porte 2 h · quartier Thabor
17 h 30
Compromis Bernard → Lemoine 45 min · étude Me Garnier
Pourquoi ce découpage : le haut de page répond à « qu'est-ce qui m'attend tout de suite », les onglets rangent les cinq listes qui s'empilaient. Le chiffre de chaque onglet remplace les compteurs de l'en-tête.
```

#### f1s04-Etape3Foret · Thème Forêt · Consigner, étape 3

Fichier [f1s04-Etape3Foret.dc.html](f1s04-Etape3Foret.dc.html) · variante du thème Forêt.

```text
[composant f00-NavForet · actif : contacts]
Contacts
› Camille Martin
Camille Martin
Consigner un échange
Brouillon gardé sur cet appareil
✕
✓ Qui et quoi
✓ Ce qui s'est dit
3 Et ensuite
Prochaine action proposée
Rappeler Camille Martin Motif : décision sur le mandat · contact chaud, donc dans 1 semaine
Lun. 21 déc.
Modifier
Changer le délai
Demain
2 jours
1 semaine
2 semaines
1 mois
3 mois
Autre date…
Déjà prévu pour Camille : Rendez-vous signature jeudi 17 déc., 18 h .
Ajouter une relance quand même
Ne rien prévoir (à confirmer)
Ce qui sera enregistré Appel · Joint · Camille Martin · projet 12 rue des Lilas Relance « Retour sur l'avis de valeur » close Nouvelle relance le lundi 21 décembre
‹ Retour
⌘ Entrée
Enregistrer l’échange
```

#### f1t01-TableauDeBordForet · Thème Forêt · Tableau de bord

Fichier [f1t01-TableauDeBordForet.dc.html](f1t01-TableauDeBordForet.dc.html) · variante du thème Forêt.

```text
[composant f00-NavForet · actif : tableau]
Tableau de bord
Semaine
12 semaines
Année
Effort
Transformation
Revenu
Sources
Hygiène 9
Est-ce que je travaille assez ? Chaque chiffre ouvre la liste de ses dossiers.
Appels cette semaine 34 / 40
Portes frappées 86 / 60
Nouveaux contacts 7 / 10
Estimations 2 / 2
Appels, 12 dernières semaines
objectif 40 par semaine
S40 S51
Répartition du temps
Prospection
38 %
Rendez-vous
27 %
Visites
18 %
Administratif
17 %
Les autres onglets suivent le même gabarit : une question en titre, 4 chiffres cliquables, un graphique, une liste. Transformation : estimations → mandats → ventes, part d'exclusifs, visites par offre, délai de vente, étape où les dossiers se perdent. Revenu : en attente d'acte, encaissé face à l'objectif, portefeuille pondéré, trésorerie 3 et 6 mois. Sources : contacts, mandats et ventes par origine, délai de réponse aux demandes, meilleurs prescripteurs, proches sans nouvelles. Hygiène : sans prochaine action, tâches en retard, vendeurs sans compte rendu.
```

## Prospection par zones dessinées (phase I)

Étape I.0 (20/12/2026) : la source de l'artefact claude.ai « [Prospection par zones dessinées](https://claude.ai/artifact/KgzZ5xx3ue9tu6yLNj3Y1J) » est copiée dans [zones-dessinees.html](zones-dessinees.html). C'est une page interactive autonome (quatre écrans : Carte du secteur, Zones, Fiche zone, Campagnes ; trois variantes : Aujourd'hui, Option 1 retenue, Bilan des impacts) ; elle s'ouvre telle quelle dans un navigateur. Seule retouche, comme à l'étape H.0 pour le dépôt public : le prénom de l'utilisateur dans la colonne de navigation est remplacé par « Alex ».

**Pour la phase I, cette maquette remplace les écrans r02 (Zones), r03 (Fiche zone) et r04 (Campagnes)**, dans sa variante « Option 1 retenue ». Seule l'« Option 1 » est retenue : l'« Option 2 » (composer une zone en cliquant des unités officielles, « Découper ») n'est pas construite. Les fichiers r02 à r04 ont été déplacés dans `archives/` à l'étape I.7 (ils décrivaient l'arbre secteur, quartier, rue, supprimé) ; r05 (Fiche campagne) reste valable. L'écran r05 (Fiche campagne) reste valable. Le texte et les règles de la nouvelle maquette sont repris dans [zones-dessinees.md](../zones-dessinees.md), qui se lit sans ouvrir la maquette.

## Listes de propositions (phase J)

31/12/2026 : [listes-de-propositions.html](listes-de-propositions.html) est la source de l'artefact claude.ai « Listes de propositions ImmoCRM ». C'est une page interactive autonome, avec des données fictives. Elle montre quatre listes : motif de vente, points négatifs d'une visite, raison du refus d'un bien, motif d'un changement de prix. Elle sert à l'étape J.4 du [plan de la phase J](../plan-developpement-historique.md).

## Écrans de l'historique (phase J)

01/01/2027 : [historique.html](historique.html) est la source de l'artefact claude.ai « Maquette de l'historique » (étape J.7). C'est une page interactive autonome, avec des données fictives : elle s'ouvre telle quelle dans un navigateur, polices comprises. Elle commence par la liste de ce qui s'affiche ou non, puis montre 24 écrans. La vue « Tri en couleurs » marque chaque bloc (vert : affiché ; violet : en graphique ; orange : en réserve ; gris : non affiché) ; la vue « Résultat », dans les options, montre les pages à construire. Les choix validés sont repris dans [historique.md](../historique.md), « Choix de l'étape J.7 », qui se lit sans ouvrir la maquette.

## Archives

Étape I.7 (21/12/2026) : [archives/](archives/) contient r02-Zones, r03-FicheZone et r04-Campagnes, devenus faux depuis la phase I (zones dessinées, plus de secteur ni de quartier). Ils sont gardés pour l'historique ; la référence est [zones-dessinees.html](zones-dessinees.html).
