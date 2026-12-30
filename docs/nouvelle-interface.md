# Nouvelle interface : la référence de la phase H

Version du 14/12/2026 (étape H.0). Ce document est la référence de toutes les étapes H.1 à H.19 : chacune le lit avant de commencer. Il réunit les règles, l'inventaire complet des fonctionnalités et leur écran cible, le plan des adresses et l'adaptation au téléphone et à la tablette.

Sources : les maquettes « ImmoCRM, nouvelles maquettes », copiées dans [docs/maquettes/](maquettes/README.md) (53 écrans principaux, 7 variantes du thème Forêt, 2 composants de navigation) ; le [plan de la phase H](plan-developpement-design.md) ; la lecture de `src/App.tsx`, `src/pages`, `src/features` et du [guide d'utilisation](guide-utilisateur.md). Avancement : [avancement-design.md](avancement-design.md).

Les écrans sont cités par leur code (`q01`, `c02`…), qui renvoie à `docs/maquettes/<code>-<Nom>.dc.html` et à sa section dans [docs/maquettes/README.md](maquettes/README.md).

## Les règles

### Les cinq règles des maquettes

Elles valent pour tous les écrans (maquette `a00-Principes`).

1. **Un seul défilement** : la navigation reste fixe, la page défile ; aucune liste, carte ou colonne n'a sa propre barre de défilement ; les longues listes se paginent (« Afficher les 10 suivants », « 1 à 8 sur 248 »).
2. **Des onglets, pas des empilements** : une fiche s'ouvre sur sa Vue d'ensemble ; Activité, Tâches, Projets, Détails sont des onglets.
3. **Consigner un échange en 3 étapes** : Qui et quoi, Ce qui s'est dit, Et ensuite, chacune sans défiler.
4. **L'action en haut à droite** : au plus une action principale par page, à droite du titre ; les actions rares dans « … ».
5. **Plus de page « Plus »** : toutes les rubriques dans la navigation, en familles (Portefeuille, Prospection, Pilotage, Mon activité ; Aujourd’hui et Tâches restent au-dessus), Réglages en bas.

### Les trois règles de non-régression

- **Rien ne disparaît.** Une fonction présente aujourd'hui mais absente des maquettes garde une place, dite dans l'inventaire ci-dessous (lignes marquées **(hors maquette)**).
- **Toutes les anciennes adresses redirigent.** Les adresses `#/plus/…` et `#/pipelines/…` sont dans les favoris, dans les rendez-vous déjà envoyés à l'agenda du téléphone et dans les liens internes : chacune mène à sa nouvelle page (voir « Plan des adresses »).
- **Le téléphone reste le premier écran.** Les maquettes sont dessinées en format ordinateur. Chaque étape adapte l'écran au téléphone et à la tablette en gardant les gestes acquis : barre d'actions du bas des fiches, lignes glissables, reports en un geste, index A à Z des contacts, mode terrain (voir « Téléphone et tablette »).

Les règles d'interface 1 à 17 des revues de design ([revue-design.md](revue-design.md), [revue-design-2.md](revue-design-2.md), [revue-design-3.md](revue-design-3.md)) et les quatre règles du cadrage (un équivalent visible à chaque geste, tout au clavier, 44 px au moins, contrastes vérifiés dans les deux thèmes) restent valables.

## Inventaire : chaque fonctionnalité et son écran cible

Repris du plan, puis complété par la lecture de `src/pages`, `src/features` et du guide d'utilisation. Les lignes ajoutées à l'étape H.0 portent **(ajout H.0)**. Chaque ligne a un écran cible et une étape ; une fonction sans écran dessiné porte **(hors maquette)** et sa place est écrite.

### Coquille, recherche et création

| Fonctionnalité actuelle | Où aujourd'hui | Écran cible | Étape |
| --- | --- | --- | --- |
| Navigation à 6 entrées + page « Plus » | Barre du bas / colonne de gauche | Navigation en 4 familles, menu à trois états (composant Nav) | H.2 |
| Pastilles rouges : alertes urgentes sur Aujourd'hui, retards sur Tâches (« 9+ »), lues par les lecteurs d'écran | Navigation | Navigation (chiffres à droite des entrées) ; barre du bas au téléphone | H.2 |
| Consultés récemment (12 fiches, par appareil) | Colonne ordinateur, menu « + » | Navigation, « Consultés récemment » (3 fiches) ; Recherche ⌘K (champ vide) | H.2, H.3 |
| État des enregistrements, version, bandeau « Connexion perdue » | Bas de colonne, haut d'écran | Bas de la navigation (« Tout est enregistré ») ; bandeau inchangé | H.2 |
| Recherche des contacts (/, Ctrl K) | Barre de l'accueil, loupe des pages | Recherche ⌘K (q04) : contacts, biens, « Aller à » une page | H.3 |
| Loupe ronde de recherche sur téléphone et tablette, une seule recherche par écran **(ajout H.0)** | En-tête des pages | Loupe qui ouvre la recherche ⌘K en plein écran (q04) | H.3 |
| Menu Créer (N) et créations C, A, T, B, D, F | Bouton « + » / « Créer » | Menu Créer (q04) : E échange, C contact, D demande, T tâche, B bien, F dépense, V projet vendeur ; A ouvre aussi Consigner | H.3 |
| « Créer autre chose » dans chaque fenêtre de création **(ajout H.0)** | Fenêtres de création | En-tête des créations rapides (s05) | H.3 |
| Contact express (alerte de doublon, prochaine action proposée) | Fenêtre | Créations rapides · Nouveau contact (s05) | H.3 |
| Demande entrante (contact nouveau ou existant, portail, bien, message, heure de réception) | Fenêtre | Créations rapides · Nouvelle demande entrante, 2 étapes (s05) | H.3 |
| Nouvelle dépense avec photo du ticket (compressée) | Fenêtre | Créations rapides · Nouvelle dépense (s05) | H.3 |
| Création de la page en cours (« + » contextuel au téléphone) | Bouton flottant | Bouton d'action en haut à droite ; « + » gardé au téléphone | H.2 |
| Raccourcis clavier globaux (/, ⌘K, N, lettres de création, Échap) **(ajout H.0)** | Partout | Recherche ⌘K et menu Créer (q04), rappel « ↑ ↓ choisir · Entrée ouvrir · N créer » | H.3 |
| Messages de confirmation avec « Annuler » (et Ctrl Z sur ordinateur) **(ajout H.0)** | Bas de l'écran | **(hors maquette)** composant commun de messages, inchangé dans son comportement | H.1 |
| Silhouettes de chargement des fiches sur réseau lent **(ajout H.0)** | Fiches, listes | **(hors maquette)** composant commun, repris par chaque gabarit de page | H.1 |
| Connexion, mot de passe oublié, nouveau mot de passe, session expirée | Écrans hors session | Connexion (x01) | H.2 |
| Écran d'attente de la session et écran « Configuration manquante » **(ajout H.0)** | Avant connexion | **(hors maquette)** même mise en page que x01 (logo, carte centrée) | H.2 |
| Installation sur l'écran d'accueil (icône, nom, couleur de barre) **(ajout H.0)** | Téléphone | **(hors maquette)** inchangée ; la couleur suit le thème | H.2 |
| Page « Composants de l'interface » | Plus → Composants | **(hors maquette)** adresse `#/composants`, hors navigation, trouvée par ⌘K | H.2 |

### Saisir une activité

| Fonctionnalité actuelle | Où aujourd'hui | Écran cible | Étape |
| --- | --- | --- | --- |
| Consigner un échange (type, texte, résultat d'appel, clôture de la relance, « Ensuite ») | Haut de l'onglet Activité des 4 fiches | Fenêtre en 3 étapes (s01 à s04), ouverte par « Consigner » partout | H.4 |
| Compte rendu express | Menu Créer | Même fenêtre, étape 1 sans contact choisi | H.4 |
| Boucle de relance (cocher une tâche liée à un contact) et `boucler_tache` | Tâches, Aujourd'hui, fiches | Même fenêtre, ouverte sur l'étape 2 avec la relance cochée | H.4 |
| « Appeler » d'une relance : compose le numéro puis ouvre le compte rendu **(ajout H.0)** | Aujourd'hui, À rappeler | Même fenêtre, ouverte après l'appel sur l'étape 2 | H.4, H.5 |
| Compte rendu de visite (intérêt, positifs, négatifs, suite, réaction au bien) | Saisie de visite | Étape 2 · variante Visite (s03) | H.4 |
| « Avec » (autre propriétaire, co-acquéreur, autre contact, sans contact) | Fiches Bien et Projet | Étape 1 · Avec qui ? Lié à (s01) | H.4 |
| Types d'échange : appel, rendez-vous, visite, message, courriel, estimation, porte-à-porte, document envoyé, note ; date, heure, durée (pas de date future) **(ajout H.0)** | Bloc Consigner | Étape 1 · Type d'échange, Date, Heure, Durée (s01) | H.4 |
| Brouillon gardé 2 semaines sur l'appareil | Bloc Consigner | Fenêtre (« Brouillon gardé sur cet appareil ») | H.4 |
| Température modifiable à la clôture, « Ne rien prévoir », « Déjà prévu », « Ajouter une relance quand même » | Bloc Consigner, boucle | Étape 3 · Et ensuite (s04) | H.4 |
| Accord d'appel respecté, date du dernier contact mise à jour **(ajout H.0)** | Enregistrement | Étape 3, « Enregistrer l'échange » (même règles) | H.4 |
| Corriger ou retirer une activité | Historique des fiches | Onglet Activité (« Corriger », c03) | H.8 |

### Quotidien

| Fonctionnalité actuelle | Où aujourd'hui | Écran cible | Étape |
| --- | --- | --- | --- |
| En-tête (date, semaine, Bonjour, anneau « 3 sur 11 faits », fin du dernier rendez-vous) | Aujourd'hui | Aujourd'hui, en-tête (q01) | H.5 |
| Compteurs de la journée qu'on touche pour descendre au bloc **(ajout H.0)** | En-tête d'Aujourd'hui | Chiffres des onglets d'Aujourd'hui (q01 : « Le chiffre de chaque onglet remplace les compteurs de l'en-tête ») | H.5 |
| Blocs repliables, état gardé sur l'appareil **(ajout H.0)** | Aujourd'hui | Onglets (q01) ; l'onglet choisi est gardé dans l'adresse (`?onglet=`, décision H.5) | H.5 |
| Carte « Maintenant » (À préparer, Appeler, Itinéraire) | Aujourd'hui | Aujourd'hui, carte Maintenant (q01) | H.5 |
| Trois actions du jour | Aujourd'hui | Colonne de droite, « Mes 3 actions du jour » (q01) | H.5 |
| Agenda du jour en frise, trait rouge, ligne dépliée (Itinéraire, Fiche), case ronde, Ajouter à mon agenda | Aujourd'hui | Colonne de droite, « Agenda du jour » et lien « Semaine › » (q01) | H.5 |
| À rappeler (filtre Tous/Vendeurs/Acquéreurs gardé sur l'appareil, reports, glisser, dix lignes puis la suite) | Bloc | Onglet « À rappeler » (q01) | H.5 |
| Nouvelles demandes (ancienneté rouge après 1 h) | Bloc | Onglet « Nouvelles demandes » | H.5 |
| Autres tâches (sans répéter « À préparer », messages vides justes) | Bloc | Onglet « Tâches » | H.5 |
| Alertes urgentes / à surveiller (rétractations, ventes, mandats, mises en vente, vendeurs sans nouvelles, projets sans activité, sans prochaine action, export, formation, échéances pro, fiches inactives) | Bloc | Onglet « Alertes » (q02), groupes à gauche | H.5 |
| Gestes des alertes : Reporter (Demain, Dans 3 jours, Lundi, date), Appeler, Ouvrir, Renouveler, Clôturer, Planifier, « Voir les 4 dans Contacts », « Afficher les 2 autres » **(ajout H.0)** | Bloc Alertes | Onglet « Alertes » (q02) | H.5 |
| Biens à proposer | Bloc | Onglet « Biens à proposer » | H.5 |
| Ligne « Dernier export… Exporter » | Pied de page | Pied de l'onglet À rappeler (q01) ; le lien ouvre `/reglages/donnees` | H.5 |
| Ligne d'effort compacte (étape 3.2) | Haut d'Aujourd'hui | **(hors maquette)** une ligne sous l'en-tête, à garder | H.5 |
| Tâches : À faire (En retard, Aujourd'hui), Semaine, Plus tard, Terminées ; ajout rapide ; reports ; récurrences ; modifier, annuler, rouvrir | Page Tâches | Tâches et agenda (q03), vue Liste | H.6 |
| Formulaire complet d'une tâche (« Plus de détails » : date, heure, durée, contact, bien, projet, catégorie, motif, récurrence) **(ajout H.0)** | Page Tâches, « + » | Tâches et agenda (q03), « Plus de détails » et « Nouvelle tâche » | H.6 |
| Marques « ⚡ Auto · règle » (bulle avec lien vers la règle) et « ↻ Tous les 15 jours » **(ajout H.0)** | Lignes de tâches | Lignes de Tâches et agenda (q03) | H.6 |
| « Ajouter à mon agenda » d'un rendez-vous (fichier .ics) **(ajout H.0)** | Tâches, agenda d'Aujourd'hui | Tâches et agenda (q03), sur chaque rendez-vous | H.6 |
| « Écrire le message » depuis une tâche (modèle) | Tâches | Tâches et agenda (q03) | H.6 |
| La tâche « Revue de la semaine » ouvre la revue du vendredi **(ajout H.0)** | Tâches, Aujourd'hui | Tâches et agenda (q03) ; mène à `/revue` | H.6 |
| Agenda de la semaine | (aujourd'hui : onglet Semaine en liste) | Tâches et agenda, vue « Semaine » en grille | H.6 |

### Portefeuille : contacts

| Fonctionnalité actuelle | Où aujourd'hui | Écran cible | Étape |
| --- | --- | --- | --- |
| Liste : recherche par la base (nom, téléphone sous tous formats, courriel, adresse), filtres rôle, étiquette, source, température gardés pendant la session | Contacts | Contacts · liste (c01), tableau paginé « 1 à 8 sur 248 » | H.7 |
| Vues Tous, Sans prochaine action (compteur, « Confirmé le… »), Archivés | Contacts | Onglets de la liste (c01) | H.7 |
| Ordre A à Z, titres de lettre, index des lettres au bord droit | Contacts (téléphone, tablette) | **(hors maquette)** gardé au téléphone et à la tablette ; tri « Nom » sur ordinateur | H.7 |
| « Jamais contacté », retard en rouge, jauge de température | Lignes de la liste | Colonnes Prochaine action, Dernier échange, Température (c01) | H.7 |
| Parcours de la liste gardé pour « 12 sur 48 » et J / K (recherche et filtres compris) **(ajout H.0)** | Contacts → fiche | Liste (c01) → en-tête de la fiche (c02) | H.7, H.8 |
| Profil : rôles, température d'un clic avec Annuler, dernier échange, Appeler (accord respecté), SMS, Courriel, Itinéraire | Fiche Contact | En-tête de la fiche (c02) | H.8 |
| Prochaine action avec C'est fait et reports | Fiche Contact | Vue d'ensemble, « Prochaine action » (c02) | H.8 |
| Coordonnées avec Copier, origine, à savoir, étiquettes, notes | Profil / onglet Infos | Vue d'ensemble (c02) | H.8 |
| Consentement : accord, date et preuve, client existant, opposition, appel passé outre avec motif | Profil (détail replié) | Vue d'ensemble, « Accord… · Détail » (c02) | H.8 |
| Onglets Activité, Projets, Tâches, Biens, avec compteurs et touches 1 à 4, J et K | Fiche Contact | Onglets de la fiche (+ Vue d'ensemble), gardés dans l'adresse `?onglet=` | H.8 |
| Historique par jour, filtre par type en pastilles, « Liés au …, sauf mention » | Onglet Activité | Fiche contact · Activité (c03) | H.8 |
| « À venir » : les tâches qui suivent la prochaine action **(ajout H.0)** | Onglet Activité | Fiche contact · Activité (c03), « À venir » | H.8 |
| Projets de vente et d'achat, frise et « Passer à … » depuis la fiche, création depuis la fiche | Onglet Projets | Vue d'ensemble « Projets en cours » (c02) et onglet Projets | H.8 |
| Biens dont le contact est propriétaire **(ajout H.0)** | Onglet Biens | Onglet Biens de la fiche (c02) | H.8 |
| Écrire un message (modèle, `sms:` / `mailto:`, Consigner) | Fiche | Onglet Activité, « Écrire un message » (c03) | H.8 |
| Menu « … » : fusionner, exporter la fiche, archiver, restaurer, supprimer définitivement (2 confirmations) | Fiche | Menu « … » de l'en-tête (c02) | H.8 |
| « 12 sur 48 » et flèches précédent / suivant | Fiche (ordinateur) | En-tête de la fiche (c02) | H.8 |
| Formulaire Contact (civilité, rôles, téléphones, adresse, source, campagne, recommandé par, consentement, étiquettes, notes) et alerte de doublon | Modifier | Modifier un contact (c04), sections ancrées | H.8 |
| Fusion de deux fiches, champ par champ | Fusion | Fusionner deux fiches (c05) | H.8 |

### Portefeuille : biens et mandats

| Fonctionnalité actuelle | Où aujourd'hui | Écran cible | Étape |
| --- | --- | --- | --- |
| Liste des biens : recherche par morceau d'adresse, filtres type, statut, prix, vignette, archivés | Biens | Biens · vue Biens (b01), Cartes ou Tableau, onglet Archivés, pagination | H.9 |
| Vue Mandats (jours restants, compte rendu, diffusion, mise en vente) et `#/biens?vue=mandats` | Biens | Biens · vue Mandats (b02), tuiles + tableau | H.9 |
| Fiche Bien : photo principale, adresse avec Copier et Itinéraire, prix, propriétaires à appeler, prochaine tâche, carte du mandat | Fiche Bien | Fiche bien · Vue d'ensemble (b03) | H.10 |
| Galerie des photos (Précédente, Suivante, flèches du clavier) **(ajout H.0)** | Fiche Bien | Fiche bien, photo principale (b03) et « Détails et photos » (b05) | H.10 |
| « 3 sur 20 » et J / K depuis la liste des biens **(ajout H.0)** | Fiche Bien (ordinateur) | En-tête de la fiche (b03) | H.10 |
| Onglets Activité (consigner, à venir, historique) et Tâches de la fiche Bien **(ajout H.0)** | Fiche Bien | Onglets Activité et Tâches (b03) | H.10 |
| Acquéreurs correspondants (score, critères ✓ ≈ ?), proposer, demandes reçues, offres sur le bien | Onglet Projets et acquéreurs | Fiche bien · Acquéreurs (b04) | H.10 |
| Projets de vente du bien, avec leurs étapes **(ajout H.0)** | Onglet Acquéreurs | Fiche bien · Vue d'ensemble, carte « Mise en vente » et lien du projet (b03) | H.10 |
| Détails par type, DPE, GES, copropriété, description, mentions obligatoires, position sur la carte, photos (20, ordre, principale, suppression) | Onglet Détails | Fiche bien · Détails et photos (b05) | H.10 |
| Historique des prix | Fiche Bien | Vue d'ensemble, « Historique des prix » (b03) | H.10 |
| Archiver, restaurer un bien **(ajout H.0)** | Menu « … » de la fiche | Menu « … » de l'en-tête (b03) | H.10 |
| Formulaire Bien (champs selon le type, propriétaires et quote-part, suggestions d'adresse) | Modifier | Nouveau bien / modifier (b06), sections ancrées | H.10 |
| Fiche mandat : en-tête, carte du compte rendu dû, rétractation et diffusion bloquée, checklist de mise en vente, avenants, prolonger, clôturer, projet lié | Fiche mandat | Fiche mandat (b07) | H.11 |
| Modifier un mandat en cours (sauf son prix) ; clôture vendu, expiré, résilié **(ajout H.0)** | Fiche mandat | Menu « … » de la fiche mandat (b07) | H.11 |
| Ligne « Annonce rédigée » : « L'ajouter » ouvre Réglages sur la mention d'agent commercial **(ajout H.0)** | Checklist de mise en vente | Fiche mandat (b07) ; mène à `/reglages?champ=…` | H.11 |
| Liste des comptes rendus envoyés **(ajout H.0)** | Fiche mandat | Onglet « Comptes rendus » de la fiche mandat (b07) | H.11 |
| Compte rendu au vendeur (texte prérempli, SMS ou courriel, consigner l'envoi, reporter) | Page compte rendu | Compte rendu au vendeur (b08) | H.11 |

### Portefeuille : projets et ventes

| Fonctionnalité actuelle | Où aujourd'hui | Écran cible | Étape |
| --- | --- | --- | --- |
| Pipelines vendeur et acquéreur : colonnes par étape, glisser-déposer, totaux, liste groupée au téléphone, vues À recontacter, Perdus, Gagnés | Pipelines | Projets (p01) : Vendeurs / Acquéreurs, Colonnes / Liste | H.12 |
| Onglet et vue du pipeline gardés pendant la session **(ajout H.0)** | Pipelines | Projets (p01) | H.12 |
| Nouveau projet vendeur (le bien se crée au passage) ; nouvelle demande d'acquéreur **(ajout H.0)** | « + » de Pipelines, fiche contact | Projets (p01), « Nouveau projet vendeur » ; menu Créer (V, D) | H.12 |
| Fiche projet de vente : frise, critères de passage, sorties À recontacter / Perdu, contact et bien, prochaine action | Fiche projet | Projet vendeur (p02) | H.12 |
| Passage à « Mandat signé » : saisie du mandat (type, numéro, dates, prix, honoraires, signé à domicile) **(ajout H.0)** | Fiche projet de vente | Projet vendeur (p02), « Passer à … » | H.12 |
| Modifier un projet (formulaire du projet ou de la recherche) ; toucher une étape de la frise pour y passer, sur écran tactile **(ajout H.0)** | Fiches projet | Projet vendeur (p02), projet acquéreur (p03) : onglet Détails, frise | H.12 |
| « 2 sur 5 » et J / K depuis une colonne du pipeline **(ajout H.0)** | Fiches projet (ordinateur) | En-tête (p02 : « 2 sur 3 dans Estimation ») | H.12 |
| Fiche projet d'achat : recherche, financement, sélection, biens correspondants, planifier une visite, offres (nouvelle, refuser, contre-proposition, accepter) | Fiche projet | Projet acquéreur (p03) | H.12 |
| Pipeline des transactions (5 étapes), vues Vendues et Annulées | Pipelines → Transactions | Ventes · liste (p04), tuiles d'alerte | H.13 |
| Fiche vente : frise datée, échéancier, pièces du dossier, parties et notaires, vigilance origine des fonds, honoraires et encaissement, modifier, annuler | Fiche transaction | Fiche vente (p05), onglets | H.13 |
| Chaque échéance se modifie avec sa tâche ; « Corriger l'encaissement » ; annuler la vente remet le bien en mandat et rouvre le projet d'achat **(ajout H.0)** | Fiche transaction | Fiche vente (p05), onglets Échéancier et Honoraires, menu « … » | H.13 |
| Liens de la vente (projets, contacts) **(ajout H.0)** | Fiche transaction | Fiche vente (p05), onglet « Parties et notaires » | H.13 |

### Prospection

| Fonctionnalité actuelle | Où aujourd'hui | Écran cible | Étape |
| --- | --- | --- | --- |
| Carte du secteur (Leaflet, statuts, filtres, autour de moi, placer les biens sans position) | Plus → Prospection → Carte | Carte du secteur (r01) | H.14 |
| Zones (secteur, quartier, rue), regrouper, fiche zone | Plus → Prospection → Zones | Zones (r02, archivée), Fiche zone (r03, archivée) | H.14 ; **remplacé en I.4** : une seule liste de zones dessinées, plus de regroupement, fiche avec carte ; **I.7** : plus de type secteur ni quartier en base (voir [zones-dessinees.md](zones-dessinees.md) et [recette-zones-dessinees.md](recette-zones-dessinees.md)) ; les maquettes r02 à r04 sont dans `docs/maquettes/archives/` |
| Nouvelle zone, ranger une rue dans un quartier ou un secteur, notes de la zone **(ajout H.0)** | Zones, fiche zone | Zones (r02, « Nouvelle zone », archivée) ; Fiche zone (r03, onglets Rues et Notes, archivée) | H.14 ; **I.4** : « Nouvelle zone sur la carte » (tracé) ; « Rangée dans » et le rangement des rues disparaissent (l'imbrication se déduit des biens) ; les notes restent ; **I.7** : la colonne `parent_id` et la page « Zones à convertir » sont retirées (`/zones/reprise` renvoie à `/zones`) |
| Campagnes, bilan, contacts rattachés, mode terrain (portes) | Plus → Prospection → Campagnes | Campagnes (r04), Fiche campagne (r05), Mode terrain (r06) | H.14 |
| Nouvelle campagne (porte-à-porte, boitage, appels, pige ; zone, dates, support et exemplaires), modifier, « Rattacher un contact » **(ajout H.0)** | Campagnes, fiche campagne | Campagnes (r04), Fiche campagne (r05) | H.14 |
| Mode terrain : rue, côté (impairs, pairs, tous), numéro, quatre gestes, saisie qui n'attend pas la base avec « Réessayer », « Contact créé » qui ouvre le contact express prérempli, **« Annuler la porte »** **(ajout H.0)** | Mode terrain | Mode terrain (r06), dont « Annuler la dernière porte » | H.14 |
| Pige, fiche annonce, appel refusé sans accord ni motif | Plus → Prospection → Pige | Pige (r07), Fiche annonce (r08) | H.14 |
| Noter une annonce (adresse, prix, lien), rappels dus en tête, suivi d'appels, vendeur lié à sa fiche **(ajout H.0)** | Pige, fiche annonce | Pige (r07, « Noter une annonce »), Fiche annonce (r08) | H.14 |

### Pilotage et Mon activité

| Fonctionnalité actuelle | Où aujourd'hui | Écran cible | Étape |
| --- | --- | --- | --- |
| Tableau de bord : Effort, Transformation, Revenu, Sources, Hygiène ; chaque chiffre ouvre ses dossiers | Plus → Tableau de bord | Tableau de bord (t01, t01b), dossiers d'un indicateur (t02) | H.15 |
| Période gardée dans l'adresse (`?periode=`), entrée de la revue du vendredi en tête **(ajout H.0)** | Tableau de bord | Tableau de bord (t01), sélecteur de période | H.15 |
| Vendeurs sans compte rendu | Page dédiée | Dossiers d'un indicateur (t02) | H.15 |
| Revue du vendredi en 5 étapes, créneaux bloqués, revues passées | Plus → Revue | Revue du vendredi (t03), Revues passées (t04) | H.15 |
| Revue reprise où on l'a laissée, « Tout reporter à lundi » (étape Retards), case « Me rappeler la revue chaque vendredi », note de la semaine **(ajout H.0)** | Revue | Revue du vendredi (t03) | H.15 |
| Objectifs (calcul inverse, taux réels à accepter) | Plus → Objectifs | Objectifs (t05) | H.15 |
| Journal (période, filtres par type) | Plus → Journal | Journal (t06), paginé | H.15 |
| Commissions et frais : synthèse, commissions, frais, trajets, export CSV | Plus → Commissions et frais | Commissions et frais (m01) | H.16 |
| Nouveau trajet (rendez-vous du jour d'un toucher, aller et retour) ; année et vue dans l'adresse (`?annee=`, `?vue=`) **(ajout H.0)** | Commissions et frais | Commissions et frais (m01), onglet Trajets | H.16 |
| Formation continue, échéances professionnelles | Plus → Mon activité | Formation et échéances (m02) | H.16 |
| Ajouter une formation (heures, organisme, photo de l'attestation), modifier l'objectif ; ajouter, renouveler une échéance **(ajout H.0)** | Mon activité | Formation et échéances (m02) | H.16 |
| Résumé des commissions de l'année | Plus → Mon activité | Synthèse de Commissions et frais (m01) | H.16 |
| Fiches inactives : relancer, anonymiser, supprimer, « J'ai fait le tri », clients avec une vente à part | Plus → Fiches inactives | Fiches inactives (m03) | H.16 |

### Réglages

| Fonctionnalité actuelle | Où aujourd'hui | Écran cible | Étape |
| --- | --- | --- | --- |
| Votre nom, mention d'agent commercial, marge au-dessus du budget, seuil des fiches inactives, déconnexion, version | Réglages | Réglages · Général (g01) | H.17 |
| Automatisations (9 règles, délais, rythme des relances selon la température, barre d'enregistrement, confirmation de départ) | Réglages → Automatisations | Réglages · Automatisations (g02) | H.17 |
| Modèles de checklists (mise en vente, pièces du dossier) | Réglages | **(hors maquette)** onglet Automatisations, sous la règle « Mise en vente » | H.17 |
| Modèles de messages (8 modèles, variables, aperçu, rétablir) | Réglages → Modèles | Réglages · Modèles de messages (g03) | H.17 |
| Agenda du téléphone (lien secret, s'abonner, régénérer, couper, dernière lecture, aide par appareil) | Réglages | Réglages · Agenda du téléphone (g04) | H.17 |
| Export JSON complet, dates d'export et de sauvegarde, usage Supabase, projet TEST ou RÉEL | Réglages | Réglages · Données et sauvegarde (g05) | H.17 |
| Contrôle d'accès sans connexion | Réglages → Sécurité | **(hors maquette)** onglet Données et sauvegarde | H.17 |
| Données fictives, activité simulée, vider le projet de test (projet de test seulement) | Réglages | Onglet Données et sauvegarde, projet de test seulement | H.17 |
| Apparence : mode, zoom par appareil, thèmes du compte (police, taille, arrondis, couleurs, contraste vérifié) | Plus → Apparence | Réglages · Apparence et thème (g06) | H.17 |
| Créer, modifier un thème avec aperçu **(ajout H.0)** | Plus → Apparence → thème | Réglages · Apparence et thème (g06), panneau « Modifier le thème » | H.17 |
| Thème Forêt | (n'existe pas) | Thème Forêt (f00 à f1t01), à choisir dans Réglages · Apparence | H.18 |

### Sans écran : ce qui tourne en arrière-plan

Rien de ce qui suit ne change pendant la phase H ; listé pour mémoire, aucune étape n'y touche : le moteur des automatisations et l'annulation des tâches devenues sans objet (`src/features/automatisations`), la veille client après l'acte, la sauvegarde hebdomadaire chiffrée (GitHub Actions), le flux d'agenda (fonction Supabase `agenda`), les règles d'accès par ligne et les fonctions de la base.

## Nouveautés des maquettes qui ne sont pas construites

La refonte change l'interface, pas le périmètre. Les maquettes montrent quelques gestes qui n'existent pas aujourd'hui : **leurs boutons n'apparaissent pas** dans les écrans construits. Chacun pourra devenir une étape à part, plus tard.

| Nouveauté | Où dans les maquettes | Décision |
| --- | --- | --- |
| Importer des contacts (fichier) | c01, bouton « Importer » | Non construite : le bouton n'apparaît pas |
| Historique des tris de fiches inactives | m03, lien « Historique des tris » | Non construite : le lien n'apparaît pas |
| Écarter un bien correspondant sur un projet d'achat | p03, bouton « Écarter » | Non construite : le bouton n'apparaît pas |
| Refuser un acquéreur correspondant sur la fiche d'un bien (le même geste, vu du bien) | b04, bouton « Refuser » | Non construite : le bouton n'apparaît pas |
| Tri de la liste des contacts par prochaine action | c01, « Tri : prochaine action » | **Construit à l'étape H.7**, à la demande du prompt de l'étape : tri prochaine action, nom ou dernier échange sur ordinateur ; le téléphone et la tablette gardent l'ordre A à Z |
| Filtres Température, Source et « Sans action seulement » des projets | p01 | **Construits à l'étape H.12**, à la demande du prompt de l'étape : ils portent sur les projets déjà lus (température et source du contact), sans lecture de plus |

**Écart avec le plan, relevé à la lecture du code : « Annuler la dernière porte » existe déjà.** Le plan la range parmi les nouveautés non construites, mais le mode terrain l'offre aujourd'hui (`src/pages/Terrain.tsx` : « Annuler la porte 22 », qui retire la dernière porte enregistrée ; le guide d'utilisation la décrit). Par la règle « Rien ne disparaît », elle est **gardée** dans le mode terrain (r06), à l'étape H.14. Le plan et l'avancement sont corrigés en ce sens.

Deux gestes des maquettes reprennent une fonction existante ailleurs ; ils sont construits, car ils ne changent que la place d'un bouton :

- « Tout reporter à lundi » dans Tâches et agenda (q03) : le geste de l'étape Retards de la revue du vendredi, au même calcul (H.6).
- « Nouvelle campagne ici » sur la fiche zone (r03) : la fenêtre Nouvelle campagne existante, la zone déjà choisie (H.14).

## Plan des adresses

L'application garde le routage par ancre (`#/…`). Les nouvelles adresses n'ont plus de préfixe `/plus` ; les fiches de projet et de vente quittent `/pipelines`. Chaque ancienne adresse redirige vers la nouvelle **en gardant ses paramètres** (`?vue=`, `?onglet=`, `?periode=`, `?annee=`, `?champ=`) ; la correspondance est une fonction pure testée, posée à l'étape H.2, qui remplace l'adresse (`replace`) pour que le retour du navigateur ne ramène pas à l'ancienne. Une adresse inconnue mène à Aujourd'hui, comme aujourd'hui.

### Pages de l'application, une fois connecté

Les 44 routes de `src/App.tsx` (corrigé à la recette H.19 : le tableau compte 44 lignes, et non 45 comme écrit avant), dans leur ordre, puis les adresses nouvelles.

| Adresse actuelle | Page actuelle | Nouvelle adresse | Écran | Redirection à poser |
| --- | --- | --- | --- | --- |
| `/` | Aujourdhui | `/` (inchangée) | q01, q02 | Aucune |
| `/contacts` | Contacts | `/contacts` (inchangée) | c01 | Aucune |
| `/contacts/:id` | FicheContact | `/contacts/:id` (inchangée ; `?onglet=` garde ses valeurs, la Vue d'ensemble est l'onglet par défaut) | c02, c03 | Aucune |
| `/contacts/:id/modifier` | ModifierContact | `/contacts/:id/modifier` (inchangée) | c04 | Aucune |
| `/contacts/:id/fusionner/:autreId` | FusionContacts | `/contacts/:id/fusionner/:autreId` (inchangée) | c05 | Aucune |
| `/biens` | Biens | `/biens` (inchangée ; `?vue=mandats`) | b01, b02 | Aucune |
| `/biens/:id` | FicheBien | `/biens/:id` (inchangée) | b03 à b05 | Aucune |
| `/biens/:id/modifier` | ModifierBien | `/biens/:id/modifier` (inchangée) | b06 | Aucune |
| `/pipelines` | Pipelines | `/projets` (onglets Vendeurs, Acquéreurs) et `/ventes` (ancien onglet Transactions) | p01, p04 | `/pipelines` → `/projets` |
| `/pipelines/vendeurs/:id` | FicheProjetVendeur | `/projets/vendeurs/:id` | p02 | `/pipelines/vendeurs/:id` → `/projets/vendeurs/:id` |
| `/pipelines/acquereurs/:id` | FicheProjetAcquereur | `/projets/acquereurs/:id` | p03 | `/pipelines/acquereurs/:id` → `/projets/acquereurs/:id` |
| `/pipelines/transactions/:id` | FicheTransaction | `/ventes/:id` | p05 | `/pipelines/transactions/:id` → `/ventes/:id` |
| `/taches` | Taches | `/taches` (inchangée ; `?vue=`, et depuis H.6 `?mode=semaine&semaine=AAAA-MM-JJ`) | q03 | Aucune |
| `/plus` | Plus | Supprimée (règle 5) ; au téléphone, « Menu » ouvre une feuille, ce n'est pas une page | — | `/plus` → `/` |
| `/plus/journal` | Journal | `/journal` | t06 | `/plus/journal` → `/journal` |
| `/plus/tableau-de-bord` | TableauDeBord | `/tableau-de-bord` | t01, t01b | `/plus/tableau-de-bord` → `/tableau-de-bord` (avec `?periode=`) |
| `/plus/tableau-de-bord/vendeurs-sans-compte-rendu` | VendeursSansCompteRendu | `/tableau-de-bord/vendeurs-sans-compte-rendu` | t02 | `/plus/tableau-de-bord/vendeurs-sans-compte-rendu` → `/tableau-de-bord/vendeurs-sans-compte-rendu` |
| `/plus/tableau-de-bord/:cle` | DossiersIndicateur | `/tableau-de-bord/:cle` | t02 | `/plus/tableau-de-bord/:cle` → `/tableau-de-bord/:cle` (avec `?periode=`) |
| `/plus/revue` | Revue | `/revue` | t03 | `/plus/revue` → `/revue` |
| `/plus/revue/passees` | RevuesPassees | `/revue/passees` | t04 | `/plus/revue/passees` → `/revue/passees` |
| `/plus/objectifs` | Objectifs | `/objectifs` | t05 | `/plus/objectifs` → `/objectifs` |
| `/plus/activite` | MonActivite | `/formation` (formation et échéances) ; le résumé des commissions passe dans la synthèse de `/finances` | m02, m01 | `/plus/activite` → `/formation` (avec `?annee=`) |
| `/plus/fiches-inactives` | FichesInactives | `/fiches-inactives` | m03 | `/plus/fiches-inactives` → `/fiches-inactives` |
| `/plus/finances` | Finances | `/finances` | m01 | `/plus/finances` → `/finances` (avec `?vue=`, `?annee=`) |
| `/plus/prospection` | Prospection (hub) | Supprimée : ses quatre entrées sont dans la navigation | — | `/plus/prospection` → `/carte` |
| `/plus/prospection/zones` | Zones | `/zones` | r02 | `/plus/prospection/zones` → `/zones` |
| `/plus/prospection/zones/:id` | FicheZone | `/zones/:id` | r03 | `/plus/prospection/zones/:id` → `/zones/:id` |
| `/plus/prospection/campagnes` | Campagnes | `/campagnes` | r04 | `/plus/prospection/campagnes` → `/campagnes` |
| `/plus/prospection/campagnes/:id` | FicheCampagne | `/campagnes/:id` | r05 | `/plus/prospection/campagnes/:id` → `/campagnes/:id` |
| `/plus/prospection/campagnes/:id/terrain` | Terrain | `/campagnes/:id/terrain` | r06 | `/plus/prospection/campagnes/:id/terrain` → `/campagnes/:id/terrain` |
| `/plus/prospection/pige` | Pige | `/pige` | r07 | `/plus/prospection/pige` → `/pige` |
| `/plus/prospection/carte` | CarteProspection | `/carte` | r01 | `/plus/prospection/carte` → `/carte` |
| `/plus/prospection/pige/:id` | FicheAnnonce | `/pige/:id` | r08 | `/plus/prospection/pige/:id` → `/pige/:id` |
| `/plus/mandats` | (redirection existante) | `/biens?vue=mandats` | b02 | `/plus/mandats` → `/biens?vue=mandats` (gardée) |
| `/plus/mandats/:id` | FicheMandat | `/mandats/:id` | b07 | `/plus/mandats/:id` → `/mandats/:id` |
| `/plus/mandats/:id/compte-rendu` | CompteRenduVendeur | `/mandats/:id/compte-rendu` | b08 | `/plus/mandats/:id/compte-rendu` → `/mandats/:id/compte-rendu` |
| `/plus/reglages` | Reglages | `/reglages` (onglet Général) | g01 | `/plus/reglages` → `/reglages` (avec `?champ=`) |
| `/plus/reglages/automatisations` | Automatisations | `/reglages/automatisations` | g02 | `/plus/reglages/automatisations` → `/reglages/automatisations` |
| `/plus/reglages/modeles` | ModelesMessages | `/reglages/modeles` | g03 | `/plus/reglages/modeles` → `/reglages/modeles` |
| `/plus/apparence` | Apparence | `/reglages/apparence` | g06 | `/plus/apparence` → `/reglages/apparence` |
| `/plus/apparence/themes/nouveau` | ModifierTheme | `/reglages/apparence/themes/nouveau` | g06 | `/plus/apparence/themes/nouveau` → `/reglages/apparence/themes/nouveau` |
| `/plus/apparence/themes/:id` | ModifierTheme | `/reglages/apparence/themes/:id` | g06 | `/plus/apparence/themes/:id` → `/reglages/apparence/themes/:id` |
| `/plus/composants` | Composants | `/composants` (hors navigation) | — | `/plus/composants` → `/composants` |
| `*` | (redirection) | `*` → `/` (inchangée) | — | Toute adresse inconnue, y compris un `/plus/…` inconnu, mène à `/` |

Adresses nouvelles, sans ancienne page :

| Nouvelle adresse | Contenu | Écran | Étape |
| --- | --- | --- | --- |
| `/projets` | Projets vendeurs et acquéreurs (`?onglet=vendeurs` par défaut, `acquereurs`) | p01 | H.2, puis H.12 |
| `/ventes` | Liste des ventes (ancien onglet Transactions de Pipelines) | p04 | H.2, puis H.13 |
| `/mandats` | Redirige vers `/biens?vue=mandats` (le fil d'Ariane « Mandats » de b07 y mène) | b02 | H.2 |
| `/reglages/agenda` | Onglet Agenda du téléphone | g04 | H.17 (fait) |
| `/reglages/donnees` | Onglet Données et sauvegarde (export, usage, projet connecté, sécurité, outils de test) | g05 | H.17 (fait) |

Depuis H.17, Réglages est une page à six onglets : `/reglages` (Général), `/reglages/automatisations`, `/reglages/modeles`, `/reglages/agenda`, `/reglages/donnees`, `/reglages/apparence` ; l'éditeur de thème reste une sous-page de l'onglet Apparence.

### Écrans hors session

| Adresse | Page | Nouvelle adresse | Écran | Redirection |
| --- | --- | --- | --- | --- |
| `/mot-de-passe-oublie` | MotDePasseOublie | Inchangée | x01 | Aucune |
| `*` | Connexion | Inchangée : toute adresse montre la connexion et la garde pour après ; une ancienne adresse `#/plus/…` gardée ainsi est redirigée une fois connecté | x01 | Par la même correspondance |
| (état « récupération », sans adresse) | NouveauMotDePasse | Inchangé : ouvert par le lien du courriel | x01 | Aucune |

Le lien du courriel « mot de passe oublié » revient à l'adresse du site (`adresseDeRetour`), sans chemin de page : il ne change pas.

### Liens fabriqués hors des pages

Vérifié à l'étape H.0 :

- **Flux d'agenda** (fonction Supabase `supabase/functions/agenda`, `lienFiche`) : le lien de chaque rendez-vous est `<site>#/` suivi du chemin rendu par la base (fonction `flux_agenda`, migrations `0031_agenda.sql` et `0032_agenda_droits_du_compte.sql`) : `biens/<id>`, sinon `contacts/<id>`, sinon `taches`.
- **Rendez-vous ajouté un par un** (`src/features/agenda/agenda.ts`, `evenementDepuisTache` et `lienApplication`) : même règle, par `ficheDuRendezVous` (`src/features/aujourdhui/maintenant.ts`) : `/biens/<id>`, sinon `/contacts/<id>`, sinon `/taches`.

Ces trois adresses ne changent pas : **les rendez-vous déjà dans l'agenda du téléphone gardent un lien valable**, sans redirection, et ni la fonction `agenda` ni la base n'ont à changer. Aucune autre adresse de page n'est écrite dans la base ni dans les fonctions Supabase.

**Liens internes.** 74 fichiers de `src` (hors tests) écrivent une adresse `/plus/…` ou `/pipelines/…` (liens de retour, lignes de liste, alertes, cartes) ; 8 fichiers de tests aussi. L'étape H.2 les passe tous aux nouvelles adresses ; la redirection reste comme filet. `src/lib/navigation.ts` (les six entrées) est remplacé par les familles de la navigation.

## Téléphone et tablette

### La coquille

| Largeur | Navigation | Créer et chercher |
| --- | --- | --- |
| Ordinateur, 1024 px et plus (tablette tenue en largeur comprise) | Colonne de gauche à **trois états** (maquette « menu à trois états », PR 116), au choix de l'utilisateur, gardé sur l'appareil : **ouverte** (256 px : nom, « Rechercher ⌘K », « Consigner », « + Créer », Aujourd'hui et Tâches avec leurs pastilles, « Mes favoris », puis les quatre familles Portefeuille, Prospection, Pilotage et Activité (= « Mon activité ») en **grille de deux par deux**, qui ouvrent chacune leur liste, et « Consultés récemment ») ; **réduite** (152 px : les mêmes entrées, familles en lignes à chevron) ; **minimum** (68 px : icônes seules ; le dessin de l'application mène à Aujourd'hui, « Ajouter » sous la recherche, initiales et Réglages côte à côte en bas). Réglages se trouve dans le bouton à curseurs près de la pastille du compte, avec l'état des enregistrements ; la déconnexion est dans Réglages, Général. Le milieu défile seul si la colonne est trop haute. La page seule défile (règle 1). | Action principale en haut à droite de la page ; menu Créer et recherche ⌘K en fenêtres centrées |
| Téléphone et tablette en hauteur, moins de 1024 px | Barre du bas à cinq entrées : **Aujourd'hui, Tâches, Contacts, Biens, Menu** ; pastilles rouges sur Aujourd'hui et Tâches. « Menu » ouvre une feuille qui monte du bas, avec toutes les entrées par famille (Projets et Ventes en tête, puis Prospection, Pilotage, Mon activité ; la feuille garde des familles à plat, la grille de deux par deux est celle de la colonne) et Réglages ; ce n'est pas une page, elle se ferme d'un geste ou par Échap. L'entrée Menu est allumée quand la page ouverte vient de la feuille. | « + » flottant en bas à droite, qui crée ce que montre la page (sinon le menu Créer, en feuille) ; loupe ronde à droite du titre, qui ouvre la recherche en plein écran ; « Consigner » dans la barre d'actions des fiches |

La tablette en hauteur (768 à 1023 px) perd la colonne étroite d'aujourd'hui au profit de la barre du bas : dix-huit entrées ne tiennent pas dans une colonne de dessins. Les fiches et les listes y gardent la mise en page de la tablette décrite ci-dessous.

### Écran par écran

Règles communes : sur téléphone, chaque titre de page passe sur sa ligne, l'action principale à droite du titre ou dans le « + » flottant quand elle crée ; les onglets de page défilent de côté avec un fondu au bord (déjà le cas) ; les tableaux deviennent des listes de lignes (une carte par ligne, les colonnes en sous-titre) ; la pagination garde « Afficher les 10 suivants ». Ce que la maquette montre en deux colonnes passe en une colonne, la colonne de droite **après** le contenu principal, sauf mention.

| Écran | Téléphone (moins de 768 px) | Tablette en hauteur (768 à 1023 px) |
| --- | --- | --- |
| Nav | Barre du bas et feuille « Menu » (ci-dessus) | Idem |
| a00-Principes | Pas d'écran : référence de design (H.1) | — |
| q01 Aujourd'hui · À rappeler | En-tête, puis carte Maintenant, puis « Mes 3 actions » et Agenda du jour, puis les onglets ; lignes glissables (Reporter, Fait), ligne dépliée au toucher ; la recherche en bandeau en haut, comme aujourd'hui | Une colonne, comme le téléphone, lignes plus larges |
| q02 Aujourd'hui · Alertes | Groupes en pastilles au-dessus de la liste au lieu de la colonne de gauche ; gestes en boutons ronds de 44 px, reports en menu nommé | Groupes à gauche si la largeur le permet, sinon en pastilles |
| q03 Tâches et agenda | Vue Liste par défaut ; vue Semaine en liste par jour (la grille ne tient pas) ; ajout rapide en tête ; lignes glissables | Vue Semaine en grille de 7 colonnes étroites |
| q04 Recherche et Créer | Recherche en plein écran depuis la loupe ; menu Créer en feuille du bas depuis le « + » ; pas de rappel de touches | Recherche en fenêtre haute ; menu Créer près du « + » |
| s01 à s04 Consigner (3 étapes) | Fenêtre plein écran, une étape à la fois, bouton Continuer collé au-dessus du clavier, jamais caché par lui | Fenêtre centrée, comme l'ordinateur |
| s05 Créations rapides | Plein écran, bouton principal en bas | Fenêtre centrée |
| c01 Contacts · liste | Liste A à Z avec titres de lettre et index au bord droit (hors maquette) ; une ligne par contact (initiales, nom, température, rôle, retard ou dernier échange) ; recherche dans la page ; filtres en feuille | Idem, plus large |
| c02, c03 Fiche contact | En-tête compact (température en puce), prochaine action, onglets Vue d'ensemble, Activité, Projets, Tâches, Biens ; **barre du bas Appeler, SMS, Consigner** ; « ‹ Contacts » en haut ; pas de « 12 sur 48 » | En-tête complet, onglets ; barre d'actions du bas gardée |
| c04 Modifier un contact | Sections l'une sous l'autre, sans ancres latérales ; Enregistrer collé en bas | Ancres en haut, en pastilles |
| c05 Fusionner | Une carte par champ, les deux valeurs l'une sous l'autre | Tableau à trois colonnes |
| b01 Biens · vue Biens | Vue Cartes seule (adresse entière, prix, type et surface, statut, commune ; photo s'il y en a) ; champ d'adresse en tête | Cartes sur deux colonnes ; Tableau possible |
| b02 Biens · vue Mandats | Tuiles en deux par deux, puis une carte par mandat | Tuiles en ligne, tableau |
| b03 à b05 Fiche bien | En-tête compact, prochaine tâche, onglets ; propriétaires en tête de Détails ; **barre du bas Itinéraire, Appeler (le propriétaire), Consigner** | Onglets, barre du bas gardée |
| b06 Modifier un bien | Sections empilées, Enregistrer collé en bas ; suggestions d'adresse en liste sous le champ | Ancres en pastilles |
| b07 Fiche mandat | Boutons sous le titre (règle de la revue n° 3) ; carte du compte rendu dû en tête ; checklist en lignes avec case ronde | Idem, deux colonnes si la place le permet |
| b08 Compte rendu au vendeur | Texte lisible en entier, « Ouvrir dans Messages » et « Consigner l'envoi » en bas | Texte et résumé côte à côte |
| p01 Projets | Liste groupée par étape (pas de colonnes), Vendeurs / Acquéreurs en onglets ; « + » crée un projet vendeur ou une demande selon l'onglet | Colonnes avec glisser-déposer par la poignée |
| p02, p03 Fiches projet | Frise lisible (étape en cours, depuis quand), critères en liste, « Passer à … » ; contact et bien en tête de Détails ; **barre du bas Appeler, SMS, Consigner** ; toucher une étape de la frise y fait passer | Comme l'ordinateur, barre du bas gardée |
| p04 Ventes | Tuiles deux par deux, puis une carte par vente (étape, prochaine échéance, pièces) | Tuiles en ligne, tableau |
| p05 Fiche vente | Frise, échéancier en lignes datées, onglets ; Consigner en bas | Idem |
| r01 Carte du secteur | Carte sur toute la largeur, légende et filtres en feuille ; « Autour de moi » en bouton flottant ; résumé du point en feuille du bas | Légende à côté de la carte |
| r02, r03 Zones, fiche zone | Une carte par zone ; chiffres en tuiles deux par deux | Tableau |
| r04, r05 Campagnes, fiche campagne | Une carte par campagne ; « Mode terrain » en action principale | Tableau |
| r06 Mode terrain | **Pensé pour le téléphone tenu d'une main** : rue et côté en haut, numéro au centre, quatre gros boutons, « Annuler la dernière porte » et dernières portes dessous ; plein écran sans la barre du bas | Idem, centré |
| r07, r08 Pige, fiche annonce | Une carte par annonce, Appeler en rond ; la fiche empile l'appel à noter puis l'annonce | Deux colonnes |
| t01, t01b, t02 Tableau de bord | Onglets des volets qui défilent de côté ; quatre chiffres en deux par deux ; graphiques sur toute la largeur | Chiffres en ligne |
| t03, t04 Revue du vendredi | Étapes en tête en pastilles qui défilent ; un dossier par carte, trois gestes dessous ; boutons d'étape en haut et en bas | Idem, plus large |
| t05 Objectifs | Champs puis tableau du calcul en liste ; barre d'enregistrement collée en bas | Deux colonnes |
| t06 Journal | Filtres en pastilles qui défilent ; lignes par jour | Idem |
| m01 Commissions et frais | Onglets ; chiffres deux par deux ; tableau par mois en liste ; export dans « … » | Chiffres en ligne |
| m02 Formation et échéances | Compteur puis listes ; ajouter en bas de chaque liste | Deux colonnes |
| m03 Fiches inactives | Une carte par fiche, trois gestes dessous (Relancer, Anonymiser, Supprimer) | Lignes avec gestes à droite |
| g01 à g06 Réglages | Onglets en tête qui défilent de côté ; une carte par réglage ; barre d'enregistrement collée en bas (Automatisations, Objectifs) | Onglets à gauche si la place le permet |
| x01 Connexion | Carte centrée, pleine largeur | Carte centrée |
| Variantes Forêt (f00 à f1t01) | Mêmes adaptations que l'écran qu'elles redessinent | Idem |

## Écarts et décisions de l'étape H.0

- « Annuler la dernière porte » existe déjà et reste (voir plus haut) : retirée de la liste des nouveautés non construites.
- Trois retouches dans la copie des maquettes pour le dépôt public (téléphones dans la tranche fictive 06 39 98, prénom de l'utilisateur remplacé par « Alex ») : voir [docs/maquettes/README.md](maquettes/README.md).
- Tablette en hauteur : barre du bas et Menu, comme le téléphone (la colonne étroite actuelle ne peut pas porter cinq familles).
- La fiche mandat passe à `/mandats/:id` plutôt que sous `/biens`, pour ne pas mêler deux identifiants dans la même adresse.
