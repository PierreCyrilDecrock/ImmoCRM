# Plan de développement : nouvelle interface ImmoCRM

Version du 14/12/2026. Avancement : [avancement-design.md](avancement-design.md). Maquettes : artefact claude.ai « ImmoCRM, nouvelles maquettes ».

## Résumé et principes

La nouvelle interface se construit en **20 étapes (phase H, H.0 à H.19)**, une session Claude Code et une pull request chacune, sans aucune migration de base de données : seules les pages, la navigation et les composants changent. Chaque étape reprend les écrans des maquettes « ImmoCRM, nouvelles maquettes » et liste, dans son prompt, les fonctionnalités actuelles qu'elle doit garder ; la recette H.19 vérifie la liste complète.

Les cinq règles des maquettes valent pour tous les écrans :

1. **Un seul défilement** : la navigation reste fixe, la page défile ; aucune liste, carte ou colonne n'a sa propre barre de défilement ; les longues listes se paginent (« Afficher les 10 suivants », « 1 à 8 sur 248 »).
2. **Des onglets, pas des empilements** : une fiche s'ouvre sur sa Vue d'ensemble ; Activité, Tâches, Projets, Détails sont des onglets.
3. **Consigner un échange en 3 étapes** : Qui et quoi, Ce qui s'est dit, Et ensuite, chacune sans défiler.
4. **L'action en haut à droite** : au plus une action principale par page, à droite du titre ; les actions rares dans « … ».
5. **Plus de page « Plus »** : toutes les rubriques dans la navigation, en cinq familles (Quotidien, Portefeuille, Prospection, Pilotage, Mon activité), Réglages en bas.

Trois règles de non-régression s'ajoutent, propres à ce plan :

- **Rien ne disparaît.** Une fonction présente aujourd'hui mais absente des maquettes garde une place, dite dans l'inventaire ci-dessous (par exemple la ligne d'effort compacte d'Aujourd'hui, les modèles de checklists, le contrôle d'accès sans connexion).
- **Toutes les anciennes adresses redirigent.** Les adresses `#/plus/…` sont dans les favoris, dans les rendez-vous déjà envoyés à l'agenda du téléphone (lien vers la fiche) et dans les liens internes : chacune mène à sa nouvelle page.
- **Le téléphone reste le premier écran.** Les maquettes sont dessinées en format ordinateur. Chaque étape adapte l'écran au téléphone et à la tablette en gardant les gestes acquis : barre d'actions du bas des fiches, lignes glissables, reports en un geste, index A à Z des contacts, mode terrain.

### Décisions prises dans ce plan (modifiables)

| Sujet | Choix proposé | Pourquoi |
| --- | --- | --- |
| Navigation au téléphone | Barre du bas : Aujourd'hui, Tâches, Contacts, Biens, **Menu**. « Menu » ouvre une feuille avec les cinq familles complètes et Réglages ; ce n'est pas une page. | Cinq familles et 18 entrées ne tiennent pas dans une barre ; la feuille respecte la règle 5 sans page « Plus ». |
| Nouveautés visibles dans les maquettes | Les boutons sans fonction existante (Importer des contacts, Historique des tris, Écarter un bien correspondant) ne sont **pas construits** pendant la refonte ; ils sont listés en fin de document pour une phase suivante. | La refonte change l'interface, pas le périmètre ; chaque ajout mérite son étape. |
| Place dans le plan | Phase H **avant** l'étape 4.7 (recette finale et migration d'hébergement), qui vérifiera alors la nouvelle interface. | Une seule recette finale, sur l'interface définitive. |
| Thème Forêt | Étape H.18, facultative : un thème du compte en plus d'Origine et Prune, avec deux polices (titres et texte), servies avec le site. | Le thème par défaut reste celui des maquettes principales. |

## Inventaire : chaque fonctionnalité et son nouvel écran

Les 47 pages actuelles (`src/App.tsx`), leurs fenêtres et les rubriques de « Plus » trouvent toutes une place dans les 53 écrans des maquettes. Les lignes marquées **(hors maquette)** n'y sont pas dessinées : l'étape indiquée leur donne la place écrite ici.

### Coquille, recherche et création

| Fonctionnalité actuelle | Où aujourd'hui | Écran cible | Étape |
| --- | --- | --- | --- |
| Navigation à 6 entrées + page « Plus » | Barre du bas / colonne de gauche | Navigation en 5 familles, fixe (composant Nav) | H.2 |
| Pastilles rouges : alertes urgentes sur Aujourd'hui, retards sur Tâches | Navigation | Navigation (chiffres à droite des entrées) | H.2 |
| Consultés récemment (12 fiches, par appareil) | Colonne ordinateur, menu « + » | Navigation, « Consultés récemment » ; Recherche ⌘K | H.2, H.3 |
| État des enregistrements, version, bandeau « Connexion perdue » | Bas de colonne, haut d'écran | Bas de la navigation (« Tout est enregistré ») ; bandeau inchangé | H.2 |
| Recherche des contacts (/, Ctrl K) | Barre de l'accueil, loupe des pages | Recherche ⌘K : contacts, biens, « Aller à » une page | H.3 |
| Menu Créer (N) et créations C, A, T, B, D, F | Bouton « + » / « Créer » | Menu Créer : E échange, C contact, D demande, T tâche, B bien, F dépense, V projet vendeur | H.3 |
| Contact express (alerte de doublon, prochaine action proposée) | Fenêtre | Créations rapides · Nouveau contact | H.3 |
| Demande entrante (contact nouveau ou existant, portail, bien, message, heure de réception) | Fenêtre | Créations rapides · Nouvelle demande entrante (2 étapes) | H.3 |
| Nouvelle dépense avec photo du ticket | Fenêtre | Créations rapides · Nouvelle dépense | H.3 |
| Création de la page en cours (« + » contextuel au téléphone) | Bouton flottant | Bouton d'action en haut à droite ; « + » gardé au téléphone | H.2 |
| Connexion, mot de passe oublié, nouveau mot de passe, session expirée | Écrans hors session | Connexion (x01) | H.2 |
| Page « Composants de l'interface » | Plus → Composants | **(hors maquette)** adresse `#/composants`, hors navigation, trouvée par ⌘K | H.2 |

### Saisir une activité

| Fonctionnalité actuelle | Où aujourd'hui | Écran cible | Étape |
| --- | --- | --- | --- |
| Consigner un échange (type, texte, résultat d'appel, clôture de la relance, « Ensuite ») | Haut de l'onglet Activité des 4 fiches | Fenêtre en 3 étapes (s01 à s04), ouverte par « Consigner » partout | H.4 |
| Compte rendu express | Menu Créer | Même fenêtre, étape 1 sans contact choisi | H.4 |
| Boucle de relance (cocher une tâche liée à un contact) et `boucler_tache` | Tâches, Aujourd'hui, fiches | Même fenêtre, ouverte sur l'étape 2 avec la relance cochée | H.4 |
| Compte rendu de visite (intérêt, positifs, négatifs, suite, réaction au bien) | Saisie de visite | Étape 2 · variante Visite | H.4 |
| « Avec » (autre propriétaire, co-acquéreur, autre contact, sans contact) | Fiches Bien et Projet | Étape 1 · Avec qui ? Lié à | H.4 |
| Brouillon gardé 2 semaines sur l'appareil | Bloc Consigner | Fenêtre (« Brouillon gardé sur cet appareil ») | H.4 |
| Température modifiable à la clôture, « Ne rien prévoir », « Déjà prévu », « Ajouter une relance quand même » | Bloc Consigner, boucle | Étape 3 · Et ensuite | H.4 |
| Corriger ou retirer une activité | Historique des fiches | Onglet Activité (« Corriger ») | H.8 |

### Quotidien

| Fonctionnalité actuelle | Où aujourd'hui | Écran cible | Étape |
| --- | --- | --- | --- |
| En-tête (date, semaine, Bonjour, anneau « 3 sur 11 faits », fin du dernier rendez-vous) | Aujourd'hui | Aujourd'hui, en-tête | H.5 |
| Carte « Maintenant » (À préparer, Appeler, Itinéraire) | Aujourd'hui | Aujourd'hui, carte Maintenant | H.5 |
| Trois actions du jour | Aujourd'hui | Colonne de droite, « Mes 3 actions du jour » | H.5 |
| Agenda du jour en frise, trait rouge, Ajouter à mon agenda | Aujourd'hui | Colonne de droite, « Agenda du jour » | H.5 |
| À rappeler (filtre Tous/Vendeurs/Acquéreurs, reports, glisser) | Bloc | Onglet « À rappeler » | H.5 |
| Nouvelles demandes (ancienneté rouge après 1 h) | Bloc | Onglet « Nouvelles demandes » | H.5 |
| Autres tâches | Bloc | Onglet « Tâches » | H.5 |
| Alertes urgentes / à surveiller (rétractations, ventes, mandats, mises en vente, vendeurs sans nouvelles, projets sans activité, sans prochaine action, export, formation, échéances pro, fiches inactives) | Bloc | Onglet « Alertes » (q02), groupes à gauche | H.5 |
| Biens à proposer | Bloc | Onglet « Biens à proposer » | H.5 |
| Ligne « Dernier export… Exporter » | Pied de page | Pied de l'onglet À rappeler | H.5 |
| Ligne d'effort compacte (étape 3.2) | Haut d'Aujourd'hui | **(hors maquette)** une ligne sous l'en-tête, à garder | H.5 |
| Tâches : À faire (En retard, Aujourd'hui), Semaine, Plus tard, Terminées ; ajout rapide ; reports ; récurrences ; modifier, annuler, rouvrir | Page Tâches | Tâches et agenda (q03), vue Liste | H.6 |
| « Écrire le message » depuis une tâche (modèle) | Tâches | Tâches et agenda | H.6 |
| Agenda de la semaine | (aujourd'hui : onglet Semaine en liste) | Tâches et agenda, vue « Semaine » en grille | H.6 |

### Portefeuille : contacts

| Fonctionnalité actuelle | Où aujourd'hui | Écran cible | Étape |
| --- | --- | --- | --- |
| Liste : recherche par la base (nom, téléphone sous tous formats, courriel, adresse), filtres rôle, étiquette, source, température gardés pendant la session | Contacts | Contacts · liste (c01), tableau paginé « 1 à 8 sur 248 » | H.7 |
| Vues Tous, Sans prochaine action (compteur, « Confirmé le… »), Archivés | Contacts | Onglets de la liste | H.7 |
| Ordre A à Z, titres de lettre, index des lettres au bord droit | Contacts (téléphone, tablette) | **(hors maquette)** gardé au téléphone et à la tablette ; tri « Nom » sur ordinateur | H.7 |
| « Jamais contacté », retard en rouge, jauge de température | Lignes de la liste | Colonnes Prochaine action, Dernier échange, Température | H.7 |
| Profil : rôles, température d'un clic avec Annuler, dernier échange, Appeler (accord respecté), SMS, Courriel, Itinéraire | Fiche Contact | En-tête de la fiche (c02) | H.8 |
| Prochaine action avec C'est fait et reports | Fiche Contact | Vue d'ensemble, « Prochaine action » | H.8 |
| Coordonnées avec Copier, origine, à savoir, étiquettes, notes | Profil / onglet Infos | Vue d'ensemble | H.8 |
| Consentement : accord, date et preuve, client existant, opposition, appel passé outre avec motif | Profil (détail replié) | Vue d'ensemble, « Accord… · Détail » | H.8 |
| Onglets Activité, Projets, Tâches, Biens, avec compteurs et touches 1 à 4, J et K | Fiche Contact | Onglets de la fiche (+ Vue d'ensemble) | H.8 |
| Historique par jour, filtre par type en pastilles, « Liés au …, sauf mention » | Onglet Activité | Fiche contact · Activité (c03) | H.8 |
| Projets de vente et d'achat, création depuis la fiche | Onglet Projets | Onglet Projets | H.8 |
| Écrire un message (modèle, `sms:` / `mailto:`, Consigner) | Fiche | Onglet Activité, « Écrire un message » | H.8 |
| Menu « … » : fusionner, exporter la fiche, archiver, restaurer, supprimer définitivement (2 confirmations) | Fiche | Menu « … » de l'en-tête | H.8 |
| « 12 sur 48 » et flèches précédent / suivant | Fiche (ordinateur) | En-tête de la fiche | H.8 |
| Formulaire Contact (civilité, rôles, téléphones, adresse, source, campagne, recommandé par, consentement, étiquettes, notes) et alerte de doublon | Modifier | Modifier un contact (c04), sections ancrées | H.8 |
| Fusion de deux fiches, champ par champ | Fusion | Fusionner deux fiches (c05) | H.8 |

### Portefeuille : biens et mandats

| Fonctionnalité actuelle | Où aujourd'hui | Écran cible | Étape |
| --- | --- | --- | --- |
| Liste des biens : recherche par morceau d'adresse, filtres type, statut, prix, vignette, archivés | Biens | Biens · vue Biens (b01), Cartes ou Tableau, pagination | H.9 |
| Vue Mandats (jours restants, compte rendu, diffusion, mise en vente) et `#/biens?vue=mandats` | Biens | Biens · vue Mandats (b02), tuiles + tableau | H.9 |
| Fiche Bien : photo principale, adresse avec Copier et Itinéraire, prix, propriétaires à appeler, prochaine tâche, carte du mandat | Fiche Bien | Fiche bien · Vue d'ensemble (b03) | H.10 |
| Acquéreurs correspondants (score, critères ✓ ≈ ?), proposer, demandes reçues, offres sur le bien | Onglet Projets et acquéreurs | Fiche bien · Acquéreurs (b04) | H.10 |
| Détails par type, DPE, GES, copropriété, description, mentions obligatoires, position sur la carte, photos (20, ordre, principale, suppression) | Onglet Détails | Fiche bien · Détails et photos (b05) | H.10 |
| Historique des prix | Fiche Bien | Vue d'ensemble, « Historique des prix » | H.10 |
| Formulaire Bien (champs selon le type, propriétaires et quote-part, suggestions d'adresse) | Modifier | Nouveau bien / modifier (b06), sections ancrées | H.10 |
| Fiche mandat : en-tête, carte du compte rendu dû, rétractation et diffusion bloquée, checklist de mise en vente, avenants, prolonger, clôturer, projet lié | Fiche mandat | Fiche mandat (b07) | H.11 |
| Compte rendu au vendeur (texte prérempli, SMS ou courriel, consigner l'envoi, reporter) | Page compte rendu | Compte rendu au vendeur (b08) | H.11 |

### Portefeuille : projets et ventes

| Fonctionnalité actuelle | Où aujourd'hui | Écran cible | Étape |
| --- | --- | --- | --- |
| Pipelines vendeur et acquéreur : colonnes par étape, glisser-déposer, totaux, liste groupée au téléphone, vues À recontacter, Perdus, Gagnés | Pipelines | Projets (p01) : Vendeurs / Acquéreurs, Colonnes / Liste, filtres | H.12 |
| Fiche projet de vente : frise, critères de passage, sorties À recontacter / Perdu, contact et bien, prochaine action | Fiche projet | Projet vendeur (p02) | H.12 |
| Fiche projet d'achat : recherche, financement, sélection, biens correspondants, planifier une visite, offres (nouvelle, refuser, contre-proposition, accepter) | Fiche projet | Projet acquéreur (p03) | H.12 |
| Pipeline des transactions (5 étapes), vues Vendues et Annulées | Pipelines → Transactions | Ventes · liste (p04), tuiles d'alerte | H.13 |
| Fiche vente : frise datée, échéancier, pièces du dossier, parties et notaires, vigilance origine des fonds, honoraires et encaissement, modifier, annuler | Fiche transaction | Fiche vente (p05), onglets | H.13 |

### Prospection

| Fonctionnalité actuelle | Où aujourd'hui | Écran cible | Étape |
| --- | --- | --- | --- |
| Carte du secteur (Leaflet, statuts, filtres, autour de moi, placer les biens sans position) | Plus → Prospection → Carte | Carte du secteur (r01) | H.14 |
| Zones (secteur, quartier, rue), regrouper, fiche zone | Plus → Prospection → Zones | Zones (r02), Fiche zone (r03) | H.14 |
| Campagnes, bilan, contacts rattachés, mode terrain (portes) | Plus → Prospection → Campagnes | Campagnes (r04), Fiche campagne (r05), Mode terrain (r06) | H.14 |
| Pige, fiche annonce, appel refusé sans accord ni motif | Plus → Prospection → Pige | Pige (r07), Fiche annonce (r08) | H.14 |

### Pilotage et Mon activité

| Fonctionnalité actuelle | Où aujourd'hui | Écran cible | Étape |
| --- | --- | --- | --- |
| Tableau de bord : Effort, Transformation, Revenu, Sources, Hygiène ; chaque chiffre ouvre ses dossiers | Plus → Tableau de bord | Tableau de bord (t01, t01b), dossiers d'un indicateur (t02) | H.15 |
| Vendeurs sans compte rendu | Page dédiée | Dossiers d'un indicateur (t02) | H.15 |
| Revue du vendredi en 5 étapes, créneaux bloqués, revues passées | Plus → Revue | Revue du vendredi (t03), Revues passées (t04) | H.15 |
| Objectifs (calcul inverse, taux réels à accepter) | Plus → Objectifs | Objectifs (t05) | H.15 |
| Journal (période, filtres par type) | Plus → Journal | Journal (t06), paginé | H.15 |
| Commissions et frais : synthèse, commissions, frais, trajets, export CSV | Plus → Commissions et frais | Commissions et frais (m01) | H.16 |
| Formation continue, échéances professionnelles | Plus → Mon activité | Formation et échéances (m02) | H.16 |
| Résumé des commissions de l'année | Plus → Mon activité | Synthèse de Commissions et frais | H.16 |
| Fiches inactives : relancer, anonymiser, supprimer, « J'ai fait le tri », clients avec une vente à part | Plus → Fiches inactives | Fiches inactives (m03) | H.16 |

### Réglages

| Fonctionnalité actuelle | Où aujourd'hui | Écran cible | Étape |
| --- | --- | --- | --- |
| Votre nom, mention d'agent commercial, marge au-dessus du budget, seuil des fiches inactives, déconnexion, version | Réglages | Réglages · Général (g01) | H.17 |
| Automatisations (9 règles, délais, rythme des relances selon la température, barre d'enregistrement, confirmation de départ) | Réglages → Automatisations | Réglages · Automatisations (g02) | H.17 |
| Modèles de checklists (mise en vente, pièces du dossier) | Réglages | **(hors maquette)** onglet Automatisations, sous la règle « Mise en vente » | H.17 |
| Modèles de messages (8 modèles, variables, rétablir) | Réglages → Modèles | Réglages · Modèles de messages (g03) | H.17 |
| Agenda du téléphone (lien secret, s'abonner, régénérer, couper, aide par appareil) | Réglages | Réglages · Agenda du téléphone (g04) | H.17 |
| Export JSON complet, dates d'export et de sauvegarde, usage Supabase, projet TEST ou RÉEL | Réglages | Réglages · Données et sauvegarde (g05) | H.17 |
| Contrôle d'accès sans connexion | Réglages → Sécurité | **(hors maquette)** onglet Données et sauvegarde | H.17 |
| Données fictives, activité simulée, vider le projet de test (projet de test seulement) | Réglages | Onglet Données et sauvegarde, projet de test seulement | H.17 |
| Apparence : mode, zoom par appareil, thèmes du compte (police, taille, arrondis, couleurs, contraste vérifié) | Plus → Apparence | Réglages · Apparence et thème (g06) | H.17 |
| Thème Forêt | (n'existe pas) | Thème Forêt (f00 à f1t01) | H.18 |

## Plan par phases

Quatre temps, dans cet ordre : d'abord les fondations communes (sans elles, chaque écran réinventerait ses composants), puis le quotidien, puis les rubriques, enfin la recette. Chaque étape suppose la précédente fusionnée et vérifiée. Comptez une session par étape ; H.7 à H.17 peuvent se faire dans un autre ordre si une rubrique presse, H.2 à H.4 jamais.

**1. Fondations (ne rien casser, poser le cadre)**

1. **H.0** Référence de la refonte : maquettes copiées dans le dépôt, inventaire, plan des adresses. Aucun code.
2. **H.1** Système de design : typographie Manrope et Inter, espacements, couleurs qui portent un sens, composants communs (en-tête de page, onglets de page, tableau, pagination, tuiles).
3. **H.2** Coquille : navigation en cinq familles, adaptation téléphone, nouvelles adresses et redirections, fin de la page « Plus ».
4. **H.3** Recherche ⌘K, menu Créer et créations rapides.
5. **H.4** Consigner un échange en trois étapes (remplace le bloc des fiches, le compte rendu express et l'écran de la boucle de relance).

**2. Quotidien**

6. **H.5** Aujourd'hui en onglets.
7. **H.6** Tâches et agenda, vue Semaine en grille.

**3. Rubriques**

8. **H.7** Contacts : la liste.
9. **H.8** Fiche contact, modifier, fusionner.
10. **H.9** Biens : vues Biens et Mandats.
11. **H.10** Fiche bien et formulaire.
12. **H.11** Fiche mandat et compte rendu au vendeur.
13. **H.12** Projets et fiches projet.
14. **H.13** Ventes et fiche vente.
15. **H.14** Prospection : carte, zones, campagnes, mode terrain, pige.
16. **H.15** Pilotage : tableau de bord, revue du vendredi, objectifs, journal.
17. **H.16** Mon activité : commissions et frais, formation et échéances, fiches inactives.
18. **H.17** Réglages en six onglets.

**4. Finitions et recette**

19. **H.18** Thème Forêt (facultatif).
20. **H.19** Recette de la nouvelle interface, nettoyage du code ancien, version 4.0.0. Ensuite seulement : l'étape 4.7 déjà prévue (recette finale et migration d'hébergement).

## Les prompts, étape par étape

Même mode d'emploi que `docs/plan-developpement.md` : une nouvelle session Claude Code par étape, le prompt collé tel quel, les vérifications « À tester » faites, puis la pull request fusionnée avant l'étape suivante. Aucune étape ne crée de migration ; si l'une en semble avoir besoin, Claude Code doit s'arrêter et vous le dire.

**Où vivent les documents** : ce plan est `docs/plan-developpement-design.md` ; l'avancement de la phase H se suit dans `docs/avancement-design.md`, que chaque étape met à jour à la place de `docs/avancement.md` (point 2 de la procédure de fin d'étape).

### H.0 — Référence de la refonte

```text
Lis CLAUDE.md, docs/plan-developpement-design.md, docs/design.md, docs/cadrage.md (section « L'interface ») et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.0 Référence de la nouvelle interface (aucun code applicatif)
La nouvelle interface est dessinée dans l'artefact claude.ai « ImmoCRM, nouvelles maquettes » (https://claude.ai/artifact/PgPu43pVZeDyxvt48GNJEn) : 53 écrans en format ordinateur, en 12 pages (Principes, Quotidien, Saisir une activité, Contacts, Biens et mandats, Projets et ventes, Prospection, Pilotage, Mon activité, Réglages, Connexion, Thème Forêt).
- Lis les maquettes avec le connecteur des artefacts si tu l'as. Sinon, arrête-toi et demande-moi de les déposer.
- Copie la source de chaque écran dans docs/maquettes/ (un fichier par écran, même nom que dans l'artefact, par exemple q01-Aujourdhui.dc.html), plus un docs/maquettes/README.md : la liste des écrans, leur page, leur titre, et pour chacun le texte visible en clair (ce que dit l'écran, sans le code), pour qu'une session future les lise sans ouvrir l'artefact. Vérifie qu'aucune donnée réelle n'y figure (les noms sont fictifs ; sinon remplace-les).
- Écris docs/nouvelle-interface.md, la référence de toute la phase H :
  - les cinq règles des maquettes et les trois règles de non-régression de docs/plan-developpement-design.md ;
  - l'inventaire (fonctionnalité actuelle → écran cible → étape), repris du plan et complété par ta propre lecture de src/pages, src/features et docs/guide-utilisateur.md : toute fonction que tu trouves et qui manque dans l'inventaire y est ajoutée avec sa place ;
  - le plan des adresses : chaque route actuelle de src/App.tsx, sa nouvelle adresse (sans le préfixe /plus : /tableau-de-bord, /revue, /objectifs, /journal, /finances, /formation, /fiches-inactives, /carte, /zones, /campagnes, /pige, /ventes, /projets, /reglages/...) et la redirection à poser ; vérifie les liens fabriqués par supabase/functions/agenda et src/features/agenda (les rendez-vous déjà dans l'agenda du téléphone gardent leur lien) ;
  - l'adaptation au téléphone et à la tablette, écran par écran (barre du bas : Aujourd'hui, Tâches, Contacts, Biens, Menu ; « Menu » ouvre une feuille avec les cinq familles et Réglages) ;
  - la liste des nouveautés des maquettes qu'on ne construit pas (Importer des contacts, Historique des tris, Écarter un bien correspondant, Annuler la dernière porte) : leurs boutons n'apparaissent pas.
- Ajoute docs/nouvelle-interface.md et docs/maquettes/README.md à la liste des documents de CLAUDE.md.

À TESTER
- docs/maquettes/README.md se lit seul et nomme les 53 écrans.
- Chaque page de src/App.tsx apparaît dans le plan des adresses.
- L'inventaire ne contient aucune ligne sans écran cible ni étape.

ÉTAPE SUIVANTE
H.1 : le système de design de la nouvelle interface.

Applique la procédure de fin d'étape.
```

### H.1 — Système de design

```text
Lis CLAUDE.md, docs/nouvelle-interface.md, docs/maquettes/README.md (a00-Principes et Nav en entier), docs/design.md et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.1 Système de design de la nouvelle interface
Le style change avant les écrans, comme à l'étape D.0 : aucune page n'est réorganisée ici.
- Typographie : titres en Manrope, texte en Inter 14 px sur ordinateur (16 px minimum dans les champs au téléphone, pour que l'iPhone ne zoome pas). Manrope est servie avec le site (paquet @fontsource), aucun appel à un service de polices. La taille du texte et la police choisies dans Apparence continuent de s'appliquer.
- Rythme : marges de page de 40 px sur ordinateur, cartes blanches à coins de 14 px sur fond gris clair, lignes de liste de 60 px minimum, cibles de 44 px.
- Couleurs qui portent un sens, en variables nommées (jamais en dur), claires et sombres, contrastes vérifiés : vendeur (bleu nuit), acquéreur (orange brûlé), en retard ou urgent (rouge, réservé aux retards), à surveiller (ambre), fait ou acquis (vert), nouveau. Le bleu vif reste celui de l'action principale. Les initiales colorées par rôle (teinteRole) suivent ces couleurs.
- Composants communs, sans logique métier, testés quand ils calculent : EnTetePage (fil d'Ariane, titre, sous-titre, une action principale à droite, menu « … », « 3 sur 20 ‹ › »), OngletsPage (onglets soulignés avec compteur, gardés dans l'adresse), Tableau (en-têtes, lignes cliquables, colonnes masquées au téléphone où il devient une liste), Pagination (« Afficher les 10 suivants » et « 1 à 8 sur 248 ‹ Précédents Suivants › », branchée sur useListePaginee), Tuile (chiffre, libellé, couleur d'état, cliquable), FriseEtapes (étapes d'un projet ou d'une vente, critères de passage).
- Ajoute-les à la page « Composants de l'interface » et à docs/design.md ; garde les règles d'interface 1 à 17 qui ne contredisent pas les maquettes et note celles que la nouvelle interface remplace.

À TESTER
- Toutes les pages actuelles s'affichent avec la nouvelle typographie, sans texte coupé, au téléphone, à la tablette et à l'ordinateur, en clair et en sombre.
- La page Composants montre les nouveaux composants.
- Un thème du compte (Apparence) change toujours les couleurs et la police.

ÉTAPE SUIVANTE
H.2 : la coquille et la navigation en cinq familles.

Applique la procédure de fin d'étape.
```

### H.2 — Coquille et navigation

```text
Lis CLAUDE.md, docs/nouvelle-interface.md (règles, plan des adresses, adaptation au téléphone), docs/maquettes/README.md (Nav, a00-Principes, x01-Connexion), docs/design.md (« Structure ») et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.2 Coquille : navigation en cinq familles, plus de page « Plus »
- Ordinateur et tablette en largeur : colonne fixe, la page seule défile (règle 1). De haut en bas : le nom, « Rechercher ⌘K », « Consigner » et « + Créer » (ils ouvrent pour l'instant l'existant : saisie rapide et menu), puis Aujourd'hui et Tâches et agenda, Portefeuille (Contacts, Biens et mandats, Projets, Ventes), Prospection (Carte du secteur, Zones, Campagnes, Pige), Pilotage (Tableau de bord, Revue du vendredi, Objectifs, Journal), Mon activité (Commissions et frais, Formation et échéances, Fiches inactives), « Consultés récemment » (3 fiches), et en bas Réglages, le nom de l'utilisateur, l'état des enregistrements et la version. Une colonne trop haute pour l'écran défile seule au milieu, comme aujourd'hui.
- Pastilles inchangées : alertes urgentes sur Aujourd'hui, tâches en retard sur Tâches et agenda (« 9+ »), lues par les lecteurs d'écran.
- Téléphone et tablette en hauteur : barre du bas Aujourd'hui, Tâches, Contacts, Biens, Menu ; « Menu » ouvre une feuille avec toutes les entrées par famille, Projets et Ventes en tête, puis Réglages. Le « + » flottant et la barre d'actions des fiches restent.
- Adresses : nouvelles routes sans /plus (plan des adresses de docs/nouvelle-interface.md). Chaque ancienne adresse redirige avec ses paramètres (?vue=, onglet) ; une fonction pure testée fait la correspondance. Projets et Ventes sont deux entrées : /projets reprend les onglets Vendeurs et Acquéreurs de Pipelines, /ventes l'onglet Transactions (contenu inchangé à cette étape). Les entrées de l'ancien hub Prospection mènent directement à leur page.
- Supprime la page Plus et le hub Prospection ; la page Composants reste à /composants, hors navigation. Les liens de retour des sous-pages pointent vers la nouvelle page parente.
- La fonction Supabase agenda et src/features/agenda produisent les nouvelles adresses ; les anciennes, déjà dans les agendas, redirigent (ne redéploie la fonction qu'avec mon accord, sur le projet de test d'abord).
- Écrans de connexion (x01) : nouvelle mise en page, comportement inchangé (session expirée, lien de récupération).
- Mets à jour docs/design.md (Navigation, MiseEnPage), docs/guide-utilisateur.md (toute mention de « Plus → … ») et la page Composants.

À TESTER
- Sur ordinateur, chaque entrée de la navigation ouvre sa page ; la colonne ne bouge pas quand la page défile.
- Au téléphone, « Menu » ouvre la feuille ; chaque entrée y est.
- Ouvrir un ancien favori, par exemple #/plus/tableau-de-bord ou #/plus/mandats/<id>/compte-rendu : la bonne page s'ouvre.
- Un rendez-vous déjà dans l'agenda du téléphone ouvre toujours sa fiche.
- Les pastilles rouges sont toujours là.

ÉTAPE SUIVANTE
H.3 : recherche ⌘K, menu Créer et créations rapides.

Applique la procédure de fin d'étape.
```

### H.3 — Recherche, Créer et créations rapides

```text
Lis CLAUDE.md, docs/nouvelle-interface.md, docs/maquettes/README.md (q04-RechercheCreer, s05-Formulaires), docs/design.md (« Saisie rapide ») et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.3 Recherche ⌘K, menu Créer et créations rapides
- Recherche ⌘K (et Ctrl K, et « / ») : une fenêtre au centre, résultats groupés Contacts (téléphone, rôle, température), Biens (adresse, statut, prix ; nouvelle recherche de biens par morceau d'adresse, bornée, par la couche de données existante), « Aller à » (les pages de la navigation, Composants compris). Champ vide : les fiches consultées récemment. ↑ ↓, Entrée, Échap. Même recherche que l'actuelle pour les contacts (tous formats de téléphone, sans accent). Au téléphone, la loupe ouvre la même recherche en plein écran.
- Menu Créer (N) : Consigner un échange (E), Nouveau contact (C), Nouvelle demande entrante (D), Nouvelle tâche ou rendez-vous (T), Nouveau bien (B), Nouvelle dépense (F), Nouveau projet vendeur (V). La touche A de l'ancien « compte rendu » ouvre aussi Consigner. « Créer autre chose » reste dans chaque fenêtre. Mets à jour raccourcis.ts et ses tests.
- Créations rapides (s05) : contact express (prénom, nom, téléphone, source, température, note, prochaine action proposée, alerte de doublon), demande entrante en deux étapes (la personne, puis sa recherche ; contact existant ou nouveau, reçue par, bien concerné, message, heure de réception, appel de qualification), dépense (montant, catégorie, date, photo du ticket compressée). Toutes les règles actuelles restent ; seule la mise en page change.
- Le « + » du téléphone crée toujours ce que montre la page (useCreationDeLaPage).

À TESTER
- ⌘K puis « 06 12 » trouve un contact par son téléphone ; « lilas » trouve un bien ; « revue » mène à la revue du vendredi.
- N puis C ouvre le contact express ; un doublon est signalé.
- Une demande entrante créée apparaît dans Aujourd'hui, Nouvelles demandes.
- Une dépense avec photo apparaît dans Commissions et frais.

ÉTAPE SUIVANTE
H.4 : Consigner un échange en trois étapes.

Applique la procédure de fin d'étape.
```

### H.4 — Consigner un échange en trois étapes

```text
Lis CLAUDE.md, docs/nouvelle-interface.md, docs/maquettes/README.md (s01-Etape1, s02-Etape2Appel, s03-Etape2Visite, s04-Etape3), docs/guide-utilisateur.md (« Après chaque échange »), docs/design.md et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.4 Consigner un échange en trois étapes
Une seule fenêtre remplace trois saisies : le bloc « Consigner un échange » des quatre fiches, le compte rendu express et l'écran de la boucle de relance. Chaque étape tient sans défiler (ordinateur) ; au téléphone, la fenêtre prend tout l'écran.
- Étape 1, Qui et quoi : avec qui (contact de la fiche préchoisi, autre propriétaire ou co-acquéreur, autre contact, sans contact sur un bien), lié à (projet, le bien seul, rien), type (appel, rendez-vous, visite, message, courriel, estimation, porte-à-porte, document envoyé, note), date, heure, durée (pas de date future).
- Étape 2, Ce qui s'est dit : résultat d'un appel, texte (« Qu'avez-vous échangé avec Camille ? », dictée par le micro du clavier), case « Marquer comme faite la relance … » cochée quand une relance du jour ou en retard correspond. Variante Visite : intérêt, points positifs et négatifs, suite envisagée, avec la mise à jour de la réaction au bien dans la sélection comme aujourd'hui.
- Étape 3, Et ensuite : prochaine action proposée selon la température (ou le lendemain d'une visite), délais en pastilles, « Modifier », « Déjà prévu », « Ajouter une relance quand même », « Ne rien prévoir (à confirmer) », température modifiable ; récapitulatif « Ce qui sera enregistré » ; « Enregistrer l'échange » (⌘ Entrée, Ctrl Entrée).
- Entrée passe à l'étape suivante, « ‹ Retour » revient sans rien perdre ; brouillon gardé sur l'appareil deux semaines (« Brouillon gardé sur cet appareil »), repris à la réouverture.
- Mêmes enregistrements qu'aujourd'hui : boucler_tache quand une relance est close, sinon activité puis tâche (consigner-echange.ts et compte-rendu-express.ts réunis en une logique pure testée) ; accord d'appel respecté ; date du dernier contact mise à jour.
- Ouvertures : « Consigner » de la navigation (étape 1 vide, fiches récentes proposées), le bouton « Consigner un échange » des fiches (contact préchoisi), le champ « Consigner un échange avec Camille… » de l'onglet Activité, cocher une tâche liée à un contact (ouvre l'étape 2, relance cochée), « Consigner » d'une relance d'Aujourd'hui.
- Retire les anciens composants devenus inutiles et mets à jour docs/design.md, docs/guide-utilisateur.md et la page Composants.

À TESTER
- Depuis une fiche contact : appel joint, texte, « Enregistrer » à l'étape 3 ; l'échange est dans l'historique, la relance close, la nouvelle relance à la date de la température.
- Cocher une relance dans Tâches : la fenêtre s'ouvre à l'étape 2.
- Une visite consignée met à jour la réaction au bien dans le projet d'achat et propose le rappel le lendemain.
- Fermer la fenêtre en cours de saisie puis la rouvrir : le brouillon revient.
- Au téléphone, chaque étape se lit sans que le clavier ne cache le bouton.

ÉTAPE SUIVANTE
H.5 : Aujourd'hui en onglets.

Applique la procédure de fin d'étape.
```

### H.5 — Aujourd'hui en onglets

```text
Lis CLAUDE.md, docs/nouvelle-interface.md, docs/maquettes/README.md (q01-Aujourdhui, q02-AujourdhuiAlertes), docs/guide-utilisateur.md (« Le matin »), docs/design.md et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.5 Aujourd'hui : le tout de suite en haut, les listes en onglets
- En-tête : date et semaine, « Bonjour » et le nom, anneau « 3 sur 11 faits », « Fin du dernier rendez-vous vers 18 h 15 ». Dessous, la ligne d'effort compacte (étape 3.2), absente des maquettes mais gardée.
- Haut de page, deux colonnes sur ordinateur : à gauche la carte « Maintenant » (rendez-vous en cours ou prochain, temps restant, À préparer à cocher, Appeler, Itinéraire ; après le dernier, la première relance) ; à droite « Mes 3 actions du jour » puis « Agenda du jour » (frise, trait rouge, rendez-vous finis estompés, Itinéraire, Fiche, Ajouter à mon agenda, « Semaine › » vers Tâches et agenda en vue Semaine).
- Onglets de page avec leur chiffre (il remplace les compteurs de l'en-tête) : À rappeler, Nouvelles demandes, Tâches, Alertes (deux chiffres : urgentes en rouge, à surveiller en gris), Biens à proposer. Un onglet vide reste visible avec 0 et un message calme. L'onglet choisi est dans l'adresse (?onglet=alertes) ; la pastille de la navigation mène à ?onglet=alertes.
- À rappeler : filtre Tous, Vendeurs, Acquéreurs gardé sur l'appareil ; lignes avec initiales, retard, motif, dernier échange ; Reporter, Consigner (ouvre la fenêtre de H.4), Appeler (barré sans accord) ; reports en un geste, glisser au téléphone ; « Afficher les N autres » ; en pied, « Dernier export de vos données : il y a 3 jours · Exporter ».
- Alertes (q02) : groupes à gauche avec leur nombre (Urgentes : ventes et conditions, mandats échus… ; À surveiller : rétractations, mises en vente en retard, vendeurs sans nouvelles, sans prochaine action, Mon activité), détail à droite ; chaque alerte garde ses gestes (Reporter, Ouvrir, Appeler, Renouveler, Clôturer, Compléter, Planifier, Ajouter une formation, Faire le tri). Même calcul (alertes.ts) ; « Voir les 4 dans Contacts › ».
- Nouvelles demandes, Tâches et Biens à proposer gardent leurs règles (rouge après une heure ; cocher, reporter ; Proposer crée la tâche).
- Au téléphone : en-tête, Maintenant, trois actions, agenda, puis les onglets en rangée qui défile ; les mêmes lectures bornées qu'aujourd'hui, pas une requête de plus.

À TESTER
- Ordinateur : l'écran entier tient avec un seul défilement ; changer d'onglet ne recharge rien.
- La pastille rouge d'Aujourd'hui ouvre l'onglet Alertes ; son nombre est celui des urgentes.
- Une relance reportée à demain quitte l'onglet, « Annuler » la ramène.
- La ligne d'effort compacte est toujours là.

ÉTAPE SUIVANTE
H.6 : Tâches et agenda.

Applique la procédure de fin d'étape.
```

### H.6 — Tâches et agenda

```text
Lis CLAUDE.md, docs/nouvelle-interface.md, docs/maquettes/README.md (q03-Taches), docs/design.md et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.6 Tâches et agenda, une liste et une semaine
- En-tête : « Tâches et agenda », commande Liste / Semaine, « Nouvelle tâche » à droite sur ordinateur (le « + » au téléphone).
- Vue Liste : onglets À faire (retards en rouge + aujourd'hui), Cette semaine, Plus tard, Terminées, avec compteurs ; ajout rapide « Ajouter une tâche pour aujourd'hui, puis Entrée… », « Plus de détails », « Ajouter » bleu seulement avec du texte. Rubriques « En retard · 3, la plus ancienne en tête » puis « Aujourd'hui · 5 » ; ?vue=en_retard et ?vue=aujourdhui continuent de marcher.
- Chaque ligne garde : case ronde (boucle de relance si un contact est lié, donc la fenêtre de H.4), marques Auto et récurrence avec leur mot, contact et bien, « Depuis 6 j », Reporter, Écrire le message (modèle), Préparer le compte rendu, Ajouter à mon agenda pour un rendez-vous, Annuler, Modifier, Rouvrir (Terminées), Arrêter la série.
- « Tout reporter à lundi » sur les retards existe déjà : garde-le, avec « Annuler ».
- Vue Semaine : grille lundi → dimanche des rendez-vous et tâches datées, sur la page, sans défilement intérieur ; toucher un rendez-vous ouvre la tâche ; semaine précédente et suivante. Au téléphone, la semaine devient une liste par jour.
- Pagination « Afficher les 10 suivants » à la place de tout défilement intérieur.

À TESTER
- La pastille de la navigation ouvre À faire, les retards en tête.
- Cocher une relance ouvre la fenêtre Consigner à l'étape 2.
- Vue Semaine : un rendez-vous de jeudi 14 h est dans la bonne case ; semaine suivante, puis retour.
- Une tâche récurrente cochée crée la suivante.

ÉTAPE SUIVANTE
H.7 : la liste des contacts.

Applique la procédure de fin d'étape.
```

### H.7 — Contacts : la liste

```text
Lis CLAUDE.md, docs/nouvelle-interface.md, docs/maquettes/README.md (c01-Contacts), docs/design.md (« Listes ») et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.7 Contacts : un tableau paginé, les mêmes recherches
- En-tête : « Contacts » et le total, « Nouveau contact » à droite. Pas de bouton « Importer » (nouveauté non construite).
- Onglets Tous, Sans prochaine action (compteur, « Confirmé le… » sur la ligne), Archivés.
- Recherche « Nom, téléphone, courriel ou adresse » (même fonction de la base), filtres en menus Rôle, Température, Source, Étiquette, gardés pendant la session ; tri : prochaine action, nom, dernier échange.
- Ordinateur : tableau Nom (initiales colorées par rôle), Rôle, Température (jauge), Prochaine action (retard en rouge), Dernier échange (« Jamais contacté »). Pagination « 1 à 8 sur 248 ‹ Précédents Suivants › », lue 50 fiches à la fois par la base comme aujourd'hui ; la page est dans l'adresse, le retour d'une fiche y ramène, et « 12 sur 48 » sur la fiche reste juste.
- Téléphone et tablette : la liste actuelle reste (ordre A à Z avec titres de lettre et index au bord droit, retard ou température à droite du nom), avec les mêmes onglets et filtres.
- Aucune requête de plus qu'aujourd'hui ; mesure la première page sur les 30 000 contacts fictifs du projet de test.

À TESTER
- Chercher un numéro écrit « 0612 45 78 90 » trouve la fiche.
- Filtrer Vendeur + Chaud, ouvrir une fiche, revenir : filtres et page gardés.
- Au téléphone, l'index A à Z marche toujours.
- L'onglet Sans prochaine action a le même compteur qu'avant.

ÉTAPE SUIVANTE
H.8 : la fiche contact.

Applique la procédure de fin d'étape.
```

### H.8 — Fiche contact, modifier, fusionner

```text
Lis CLAUDE.md, docs/nouvelle-interface.md, docs/maquettes/README.md (c02-FicheContact, c03-FicheContactActivite, c04-ModifierContact, c05-Fusion), docs/design.md (« Fiches ») et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.8 Fiche contact : une vue d'ensemble, des onglets
- En-tête sur toute la largeur : fil d'Ariane, « 12 sur 48 ‹ › » (ordinateur, depuis la liste), initiales, nom, rôles, température (modifiable d'un clic, Annuler), « Dernier échange il y a 8 jours », SMS, Courriel, Appeler (accord respecté, avertissement et motif sinon), « Consigner un échange » (bleu, fenêtre de H.4), menu « … » (Modifier, Fusionner, Exporter la fiche, Archiver ou Restaurer, Supprimer définitivement en deux confirmations).
- Onglets : Vue d'ensemble, Activité, Projets, Tâches, Biens, avec compteurs, gardés dans l'adresse, touches 1 à 5, J et K.
- Vue d'ensemble : Prochaine action (motif, reports Demain, Dans 3 j, Lundi, Autre date, C'est fait ; avertissement « Planifier une relance » s'il n'y en a pas), Coordonnées (Copier, Itinéraire, Modifier), Origine, À savoir (étiquettes, notes), accord d'appel en une ligne avec « Détail » qui déplie tout le consentement (date, preuve, client existant, opposition, appels passés outre), Projets en cours (frise et critère), Derniers échanges (3, « Toute l'activité › »).
- Activité : champ « Consigner un échange avec Camille… » et pastilles de type qui ouvrent la fenêtre de H.4 ; À venir ; Historique par jour, filtre par type, « Liés au …, sauf mention », Corriger, Retirer, « Écrire un message » (modèles), « Afficher les échanges plus anciens » (pagination).
- Projets, Tâches, Biens : contenu actuel des onglets, création d'un projet depuis la fiche.
- Au téléphone : en-tête compact, onglets en rangée qui défile, barre d'actions du bas (Appeler, SMS, Consigner) ; plus d'onglet Infos, son contenu est dans Vue d'ensemble.
- Modifier (c04) : sections Identité, Coordonnées, Rôles et suivi, Origine, Consentement, À savoir, avec un sommaire ancré à gauche sur ordinateur ; mêmes validations (téléphones français, doublons) ; Annuler, Enregistrer.
- Fusion (c05) : tableau champ par champ, la valeur gardée choisie ligne par ligne, résumé « Fiche après fusion » ; même fonction fusionner_contacts.

À TESTER
- Ouvrir un contact : Vue d'ensemble ; changer la température, Annuler.
- Contact sans accord : Appeler demande le motif, enregistré.
- Exporter la fiche, archiver, restaurer, fusionner deux fiches fictives : tout marche comme avant.
- Ordinateur : J et K passent d'un contact au suivant de la liste.

ÉTAPE SUIVANTE
H.9 : Biens, vues Biens et Mandats.

Applique la procédure de fin d'étape.
```

### H.9 — Biens : vues Biens et Mandats

```text
Lis CLAUDE.md, docs/nouvelle-interface.md, docs/maquettes/README.md (b01-Biens, b02-Mandats), docs/design.md (« Listes ») et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.9 Biens et mandats : deux vues, des cartes ou un tableau
- En-tête « Biens et mandats », « Nouveau bien » à droite ; onglets Biens, Mandats, Archivés avec compteurs ; #/biens?vue=mandats garde son sens.
- Vue Biens : recherche par morceau d'adresse, filtres de statut en pastilles (Tous, En mandat, Sous offre, Estimation, Vendus) et les autres filtres actuels (type, type secondaire, prix) dans un menu ; affichage Cartes (photo principale ou dessin, statut en couleur, prix en chiffres alignés ou « Prix à fixer », adresse, « T4 · 86 m² · exclusif ») ou Tableau ; choix gardé sur l'appareil ; pagination « Afficher les 8 suivants » (50 lus à la fois par la base).
- Vue Mandats : tuiles cliquables (Mandats actifs, Exclusifs, Échu à traiter, Finissent dans le mois), puis tableau Bien et vendeur, N° registre, Type, Prix, Fin du mandat (jours restants en ambre ou rouge), Mise en vente (« Complète », « DPE manquant », « Photos à faire »), compte rendu dû ; une ligne ouvre la fiche mandat.
- Téléphone : la liste actuelle des biens (adresse sur deux lignes, prix, statut) et des mandats, avec les mêmes onglets.

À TESTER
- Chercher « lilas » ; filtrer En mandat ; passer en Tableau, ouvrir un bien, revenir : affichage et filtres gardés.
- La tuile « Échu à traiter » ne montre que les mandats échus.
- Un ancien lien #/plus/mandats mène à la vue Mandats.

ÉTAPE SUIVANTE
H.10 : la fiche bien.

Applique la procédure de fin d'étape.
```

### H.10 — Fiche bien et formulaire

```text
Lis CLAUDE.md, docs/nouvelle-interface.md, docs/maquettes/README.md (b03-FicheBien, b04-FicheBienAcquereurs, b05-FicheBienDetails, b06-ModifierBien), docs/design.md (« Fiches ») et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.10 Fiche bien : vue d'ensemble, acquéreurs, détails et photos
- En-tête : adresse, statut et type de mandat, « T4 · 86 m² · 289 000 € », Copier l'adresse, Itinéraire, Ouvrir le mandat (s'il y en a un), « Consigner un échange » (bleu), « … » (Modifier, Archiver, Nouveau projet de vente, Nouvelle offre) ; « 3 sur 20 ‹ › ».
- Onglets : Vue d'ensemble, Activité, Acquéreurs, Tâches, Détails et photos, compteurs, gardés dans l'adresse.
- Vue d'ensemble : Propriétaires (accord d'appel, Appeler ; quote-part seulement à plusieurs), Prochaine tâche avec reports et C'est fait, Mise en vente « 3 sur 6 » (s'il y a un mandat), Acquéreurs correspondants (deux, « Voir les 5 › »), Historique des prix, dernier échange.
- Acquéreurs : Acquéreurs correspondants (score, pastilles des critères ✓ ≈ ?, marge rappelée, Proposer, Refuser), Déjà proposé (réaction, visité), Demandes reçues pour ce bien (Qualifier), Offres sur le bien (nouvelle offre, réponse). Pas de bouton « Écarter » côté projet (nouveauté non construite).
- Détails et photos : caractéristiques selon le type, diagnostics, position sur la carte (épingle à corriger), description avec la vérification des mentions obligatoires, photos (ajout appareil ou galerie, compression, 20 au plus, principale, ordre, suppression ; « glisser pour ranger » seulement si tu le fais sans dépendance lourde, sinon garde Avancer et Reculer).
- Formulaire (b06) : sections Adresse (suggestions de la Base Adresse Nationale, rattachement à la rue), Le bien, Prix, Diagnostics, Propriétaires, Description, sommaire ancré ; mêmes champs par type et mêmes règles (changer de type vide les champs propres).
- Téléphone : en-tête compact, photo principale, barre du bas Itinéraire, Appeler (le propriétaire), Consigner.

À TESTER
- Un bien en mandat : la vue d'ensemble montre la mise en vente et les acquéreurs correspondants ; Proposer crée la tâche d'appel.
- Ajouter trois photos depuis le téléphone, choisir la principale : elle apparaît dans la liste.
- Modifier le prix : l'historique des prix s'allonge.

ÉTAPE SUIVANTE
H.11 : fiche mandat et compte rendu au vendeur.

Applique la procédure de fin d'étape.
```

### H.11 — Fiche mandat et compte rendu au vendeur

```text
Lis CLAUDE.md, docs/nouvelle-interface.md, docs/maquettes/README.md (b07-FicheMandat, b08-CompteRendu), docs/revue-design-3.md (propositions 1, 2, 13), docs/design.md et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.11 Fiche mandat et compte rendu au vendeur
- Fiche mandat : titre « Mandat exclusif n° … », état, « adresse · vendeur · signé le … · fin le … » ; actions Compte rendu au vendeur, Prolonger…, Avenant de prix…, « … » (Clôturer, Modifier) ; tuiles Mise en vente « 3/6 », Le contrat, Visites, Comptes rendus, Avenants.
- Garde tout ce que la fiche a aujourd'hui : carte ambre du compte rendu dû ou en retard (Préparer, Reporter), bandeau « Diffusion bloquée jusqu'au… » avec le délai de rétractation du vendeur et la demande expresse, checklist de mise en vente rangée par échéance (case ronde, délai relatif, « L'ajouter » vers Réglages pour la mention), le contrat en bref (prix, honoraires, signé à domicile, durée), avenants, projet de vente lié avec sa frise, prochain compte rendu.
- Compte rendu (b08) : « Compte rendu à Jeanne Bernard », SMS ou Courriel, texte prérempli qui grandit sans défilement intérieur, Ouvrir dans Messages ou la messagerie, Consigner l'envoi, « Déjà envoyé ? Consigner l'envoi », « Ce que le texte reprend » (début du mandat, visites, demandes, retours). Rien n'est envoyé par le CRM.

À TESTER
- Un mandat signé à domicile il y a 5 jours : « Diffusion bloquée jusqu'au … ».
- Cocher « Photos » dans la checklist : la tâche disparaît de Tâches.
- Préparer puis consigner un compte rendu : la carte ambre disparaît, l'historique du vendeur le montre.

ÉTAPE SUIVANTE
H.12 : Projets et fiches projet.

Applique la procédure de fin d'étape.
```

### H.12 — Projets et fiches projet

```text
Lis CLAUDE.md, docs/nouvelle-interface.md, docs/maquettes/README.md (p01-Projets, p02-ProjetVendeur, p03-ProjetAcquereur), docs/design.md (TableauPipeline, CartePipeline) et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.12 Projets : vendeurs et acquéreurs, en colonnes ou en liste
- Page Projets : onglets Vendeurs, Acquéreurs (compteurs), puis À recontacter, Perdus et Gagnés (Gagnés n'est pas dessiné mais reste) ; commande Colonnes / Liste ; filtres Température, Source, « Sans action seulement » ; « Nouveau projet vendeur » ou « Nouvelle demande entrante » à droite selon l'onglet.
- Colonnes : une par étape, titre, nombre, critère de sortie en gris, total des montants (ordinateur) ; cartes actuelles (bien ou acquéreur, valeur, température, ancienneté orange après 30 jours, prochaine action en mots, « ! » si aucune action) ; glisser-déposer par la poignée avec la fenêtre de passage si un critère manque ; au plus 6 cartes par colonne puis « + N autres », la colonne ne défile pas seule. Liste : un tableau par étape. Téléphone : la liste groupée actuelle, étapes vides repliées.
- Fiche projet vendeur (p02) : « Projet de vente · vendeur », le bien en titre, Appeler, Consigner un échange, « … » (À recontacter…, Perdu…, Remettre dans le pipeline) ; frise des étapes avec durée, « Pour passer à Suivi : » et ses critères ✓ ○, « Passer à Suivi » ; onglets Vue d'ensemble (prochaine action, contact, bien, le projet : motif, délai, source, estimation, derniers échanges), Activité, Tâches, Détails et notes ; « 2 sur 3 dans Estimation ‹ › ».
- Fiche projet acquéreur (p03) : co-acquéreur, frise et critères, « Offre acceptée… » aux visites ; onglets Vue d'ensemble, Activité, Biens proposés, Tâches, Sa recherche ; bloc Offres (nouvelle, en attente, refuser, contre-proposition, accepter : la vente s'ouvre comme aujourd'hui) ; Sélection (réaction, visité, Planifier une visite) ; Biens correspondants (score, Proposer). Pas de bouton « Écarter » (non construit).
- Toutes les règles de passage et de sortie restent celles de la base et de pipeline-vendeur.ts, pipeline-acquereur.ts.

À TESTER
- Glisser un projet de Découverte à Estimation sans fourchette : la fenêtre demande ce qui manque.
- Filtre « Sans action seulement » : seules les cartes « ! ».
- Accepter une offre depuis un projet d'achat : la fiche vente s'ouvre.

ÉTAPE SUIVANTE
H.13 : Ventes et fiche vente.

Applique la procédure de fin d'étape.
```

### H.13 — Ventes et fiche vente

```text
Lis CLAUDE.md, docs/nouvelle-interface.md, docs/maquettes/README.md (p04-Ventes, p05-FicheVente), docs/revue-design-3.md (proposition 3), docs/design.md et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.13 Ventes : la liste et la fiche en onglets
- Page Ventes : rappel « Une vente s'ouvre en acceptant une offre, depuis le projet de l'acquéreur » (pas de bouton de création) ; onglets En cours, Vendues, Annulées ; tuiles Honoraires en attente d'acte, Échéance dépassée, Échéances dans 7 jours, Pièces manquantes (cliquables, elles filtrent) ; tableau Vente (vendeur → acquéreur, adresse), Étape, Prochaine échéance (rouge dépassée), Pièces « 4 sur 6 », Honoraires. Sur ordinateur, une commande « Colonnes » garde le pipeline actuel des 5 étapes avec glisser-déposer.
- Fiche vente : titre par l'adresse, « vendeur → acquéreur », Modifier, Consigner un échange, « … » (Annuler la vente) ; frise datée, « Pour passer à Financement : » et ses critères, bouton grisé « Financement possible le … » tant que court la rétractation ; onglets Échéancier (échéances avec tâches, pastilles de délai, Appeler l'acquéreur sur un retard, conditions suspensives), Pièces du dossier (cocher avec date, modifier), Parties et notaires, Honoraires (prévus, votre part, encaissement prévu, « Honoraires encaissés… »), Activité ; vigilance sur l'origine des fonds.
- Mêmes fonctions de la base et regles-transaction.ts ; liens vers les deux projets.

À TESTER
- Une vente dont le prêt est dépassé : tuile rouge, ligne rouge, « Appeler l'acquéreur ».
- Cocher une pièce : « 5 sur 6 ».
- Noter des honoraires encaissés : ils apparaissent dans Commissions et frais.

ÉTAPE SUIVANTE
H.14 : Prospection.

Applique la procédure de fin d'étape.
```

### H.14 — Prospection

```text
Lis CLAUDE.md, docs/nouvelle-interface.md, docs/maquettes/README.md (r01 à r08), docs/design.md et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.14 Prospection : carte, zones, campagnes, mode terrain, pige
- Carte du secteur (r01) : « 64 biens placés · 3 sans position », « Placer les 3 biens », « Autour de moi » ; à gauche les filtres (situation à toucher pour isoler, avec le nombre ; type ; zone ; dernier échange) ; carte Leaflet sur le reste de la page sans double défilement ; résumé du point (Ouvrir la fiche, Itinéraire). Même fond de carte, même service d'adresses.
- Zones (r02) : « Regrouper des rues », « Nouvelle zone », recherche, onglets Secteurs, Quartiers, Rues seules, tableau Zone, Biens, Mandats, Ventes, Dernière action (« à reprendre » après 30 jours). Fiche zone (r03) : tuiles, biens par statut, rues de la zone (pagination), Nouvelle campagne ici.
- Campagnes (r04) : onglets En cours, Terminées, tableau type, effort, contacts, retour, estimations · mandats. Fiche campagne (r05) : Modifier, Mode terrain ; onglets Bilan (tuiles, résultat des portes), Rues, Contacts (Rattacher un contact), Notes.
- Mode terrain (r06) : la rue et le côté, numéro avec − et +, Impair / Pair, quatre résultats en gros boutons (Absent, Pas intéressé, À revoir, Contact créé), dernières portes ; pensé d'abord pour le téléphone dans la rue. Pas de « Annuler la dernière porte » (non construit) : garde la correction actuelle si elle existe.
- Pige (r07) : onglets Pas encore appelées, À rappeler, En cours, Closes ; lignes avec Ouvrir l'annonce, Appeler ; refus de démarchage indiqué. Fiche annonce (r08) : Noter l'appel (accord, motif obligatoire sans accord, réponse, note), l'annonce, le vendeur à chercher ou créer, appels notés ; pige_noter_appel refuse toujours un appel sans accord ni motif.

À TESTER
- Isoler « Jamais contacté » sur la carte, toucher un point, ouvrir la fiche.
- Au téléphone, noter 5 portes en mode terrain : le bilan de la campagne les compte.
- Noter un appel de pige sans accord ni motif : refusé.

ÉTAPE SUIVANTE
H.15 : Pilotage.

Applique la procédure de fin d'étape.
```

### H.15 — Pilotage

```text
Lis CLAUDE.md, docs/nouvelle-interface.md, docs/maquettes/README.md (t01, t01b, t02 à t06), docs/design.md et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.15 Pilotage : tableau de bord, revue du vendredi, objectifs, journal
- Tableau de bord : période Semaine, 12 semaines, Année ; onglets Effort, Transformation, Revenu, Sources, Hygiène (son chiffre en pastille). Chaque onglet suit le même gabarit : une question en titre (« Est-ce que je travaille assez ? », « Est-ce que je transforme bien ? »…), quatre tuiles cliquables qui ouvrent leurs dossiers, un graphique, une liste. Mêmes calculs (effort_hebdomadaire, pilotage_dossiers, sources, hygiène).
- Dossiers d'un indicateur (t02) : titre, nombre, « Doit tendre vers zéro » quand c'est le cas, une ligne par dossier avec son geste ; la page Vendeurs sans compte rendu en devient un cas (chaque ligne ouvre le compte rendu).
- Revue du vendredi (t03) : « Semaine 51 · 20 minutes », cinq étapes avec leur durée (Chiffres, Pipelines, Retards, Hygiène, Prospection), « ‹ Chiffres  Retards › », « 11 dossiers sur 19 passés en revue », « Demandent un geste d'abord » puis « Déjà revus » ; Rien à faire, Ouvrir la fiche, Prévoir une action ; étape 5 : créneaux, Bloquer, note, Terminer la revue. Revues passées (t04).
- Objectifs (t05) : honoraires visés, honoraire moyen, taux (réel proposé, Accepter), tableau « Ce qu'il vous faut » par an, mois, semaine, effort chaque semaine.
- Journal (t06) : période, filtres par type avec nombre, jours, pagination « Afficher les jours précédents ».

À TESTER
- Chaque tuile du tableau de bord ouvre une liste dont le nombre est celui de la tuile.
- Faire une revue complète : les créneaux bloqués sont dans Tâches et agenda ; la revue est dans Revues passées.
- Accepter un taux réel dans Objectifs : le calcul suit.

ÉTAPE SUIVANTE
H.16 : Mon activité.

Applique la procédure de fin d'étape.
```

### H.16 — Mon activité

```text
Lis CLAUDE.md, docs/nouvelle-interface.md, docs/maquettes/README.md (m01-Finances, m02-Formation, m03-Inactives), docs/design.md et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.16 Mon activité : trois pages au lieu d'une
- Commissions et frais (m01) : « Une aide, pas une comptabilité : votre comptable fait foi. », année, Export tableur (.csv), Nouvelle dépense ; onglets Synthèse (tuiles encaissé, frais, encaissé moins frais, kilomètres ; commissions prévu, encaissé, reste, écart ; « Honoraires à préciser » ; frais par catégorie ; tableau par mois), Commissions, Frais (photo du ticket), Trajets (Nouveau trajet, rendez-vous du jour en un clic, aller et retour).
- Formation et échéances (m02) : la partie formation et échéances de l'actuelle page Mon activité, sans changement de règle (objectif réglable, attestation en photo, alerte 60 jours, rappel à 30, rouge dépassée). Le résumé des commissions de l'ancienne page vit désormais dans la Synthèse.
- Fiches inactives (m03) : « Tri du trimestre · dernier tri le … », seuil, « J'ai fait le tri » ; onglets Prospects et contacts, Clients avec une vente ; Relancer, Anonymiser…, Supprimer… ; pagination. Pas d'onglet « Historique des tris » (non construit).
- #/plus/activite redirige vers Formation et échéances.

À TESTER
- Exporter le tableur de l'année : mêmes colonnes qu'avant.
- Ajouter un trajet aller-retour : kilomètres doublés.
- Anonymiser une fiche fictive : nom et coordonnées effacés, statistiques gardées.

ÉTAPE SUIVANTE
H.17 : Réglages en onglets.

Applique la procédure de fin d'étape.
```

### H.17 — Réglages en six onglets

```text
Lis CLAUDE.md, docs/nouvelle-interface.md, docs/maquettes/README.md (g01 à g06), docs/design.md (BarreEnregistrement, ConfirmationDepart) et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.17 Réglages : Général, Automatisations, Modèles, Agenda, Données, Apparence
- Une page à onglets (adresse /reglages/<onglet>), une seule BarreEnregistrement par onglet, ConfirmationDepart inchangée.
- Général : votre nom, mention d'agent commercial (le lien « L'ajouter » de la fiche mandat y mène, curseur dans le champ), marge au-dessus du budget, seuil des fiches inactives, compte (version, déconnexion).
- Automatisations : les 9 règles en une ligne avec interrupteur, délais dépliés, « Modifié · conseillé … », rythme des relances selon la température ; les modèles de checklists (mise en vente, pièces du dossier) sous la règle « Mise en vente », absents des maquettes mais gardés.
- Modèles de messages : liste à gauche, éditeur à droite (nom, canal, texte, variables, Rétablir le texte conseillé), « Nouveau modèle ».
- Agenda du téléphone : lien secret, Copier, S'abonner sur cet appareil, dernière lecture, Régénérer, Couper le flux, aide par appareil.
- Données et sauvegarde : export complet, dates, usage Supabase avec seuil de 80 %, projet TEST ou RÉEL ; le contrôle d'accès sans connexion (absent des maquettes, gardé) ; sur le projet de test seulement, données fictives, activité simulée, vider le projet.
- Apparence : mode et zoom de l'appareil, thèmes du compte (créer, modifier, rétablir chaque réglage, contraste vérifié), aperçu.
- Les anciennes adresses (/plus/reglages, /plus/reglages/automatisations, /plus/reglages/modeles, /plus/apparence, /plus/apparence/themes/…) redirigent vers le bon onglet.

À TESTER
- Changer un délai d'automatisation puis quitter : la confirmation de départ apparaît.
- S'abonner à l'agenda sur l'iPhone depuis l'onglet Agenda.
- Sur le projet réel, aucun outil de test n'apparaît.

ÉTAPE SUIVANTE
H.18 : thème Forêt (facultatif), sinon H.19.

Applique la procédure de fin d'étape.
```

### H.18 — Thème Forêt (facultatif)

```text
Lis CLAUDE.md, docs/nouvelle-interface.md, docs/maquettes/README.md (page « Thème Forêt » : f00 à f1t01), src/features/apparence et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.18 Thème Forêt
- Un thème du compte de plus, à côté d'Origine et Prune : fond #EFEAE0, texte #0F2E27, accent #D4F25A, navigation #0F2E27, surface #FFFCF6, et sa version sombre ; arrondis 12 px.
- L'éditeur de thème gagne deux polices : « Police des titres » et « Police du texte ». Forêt utilise Bricolage Grotesque (titres) et Figtree (texte), servies avec le site (paquets @fontsource), chargées seulement quand le thème est choisi. Les thèmes existants gardent une seule police pour les deux.
- Vérifie le contraste de chaque paire (l'accent vert clair n'est jamais du texte sur fond clair : il porte un texte foncé) ; rouge, vert et orange des états ne changent pas.
- Vérifie les écrans dessinés en Forêt (Aujourd'hui, fiche contact, Projets, fiche vente, Consigner étape 3, tableau de bord, Apparence).

À TESTER
- Choisir Forêt : polices et couleurs changent partout, au téléphone et à l'ordinateur, en clair et en sombre.
- Revenir à Origine : tout revient, sans rechargement.

ÉTAPE SUIVANTE
H.19 : recette de la nouvelle interface.

Applique la procédure de fin d'étape.
```

### H.19 — Recette de la nouvelle interface

```text
Lis CLAUDE.md, docs/nouvelle-interface.md, docs/maquettes/README.md, docs/recette-interface-v3.md (pour la méthode), docs/guide-utilisateur.md et docs/avancement-design.md avant de commencer.

ÉTAPE EN COURS — H.19 Recette de la nouvelle interface
Écris docs/recette-nouvelle-interface.md, sur le modèle de recette-interface-v3.md.
- Inventaire : chaque ligne de docs/nouvelle-interface.md vérifiée dans l'application (fait, écart corrigé, ou écart accepté avec sa raison). Aucune fonctionnalité de la version 3.x ne doit manquer.
- Les cinq règles écran par écran : un seul défilement (aucun élément qui défile seul, sauf la colonne de navigation sur un écran peu haut et les rangées d'onglets au téléphone), onglets, Consigner en 3 étapes partout, une action principale à droite du titre, aucune page « Plus ».
- Redirections : chaque ancienne adresse du plan des adresses ouvre la bonne page (test automatique de la fonction de correspondance, plus un parcours au navigateur).
- Parcours au navigateur sur une base montée avec les migrations du dépôt et les données fictives : chaque écran aux trois tailles, clair et sombre (et Forêt si H.18 est faite) ; aucun défilement de côté, aucun contraste sous le seuil, aucune erreur dans la console.
- Mesures : première page des contacts sur 30 000 fiches, Aujourd'hui, tableau de bord : pas plus lent qu'à la recette v3.
- Nettoyage : code mort retiré (page Plus, hub Prospection, anciens blocs de saisie, composants remplacés), docs/design.md et la page Composants à jour, docs/guide-utilisateur.md réécrit pour la nouvelle navigation (les trois rituels restent).
- Version 4.0.0 dans package.json. Puis indique que l'étape 4.7 (recette finale et migration d'hébergement) peut commencer.

À TESTER
- Une journée type sur le téléphone : Aujourd'hui, appeler, consigner, reporter, ouvrir une fiche, créer un contact, consigner une visite.
- Le vendredi : faire la revue complète.
- Ouvrir trois anciens favoris.

ÉTAPE SUIVANTE
4.7 : recette finale et migration d'hébergement.

Applique la procédure de fin d'étape.
```

## Recette finale et suites

La refonte est acquise quand H.19 est fusionnée et que ces vérifications, faites par vous sur le site publié, passent toutes :

- [ ] Chaque ligne de l'inventaire est cochée dans `docs/recette-nouvelle-interface.md`.
- [ ] Une matinée réelle au téléphone : Aujourd'hui, trois appels consignés, un report, une demande entrante qualifiée.
- [ ] Un échange consigné depuis l'ordinateur en trois étapes, au clavier seul (Entrée, ⌘ Entrée).
- [ ] Une revue du vendredi complète, créneaux bloqués compris.
- [ ] Trois anciens favoris `#/plus/…` et un rendez-vous de l'agenda du téléphone ouvrent la bonne page.
- [ ] L'export complet des données fonctionne depuis Réglages, onglet Données.

Nouveautés dessinées dans les maquettes mais hors de cette refonte, à décider plus tard, chacune comme une étape à part : importer des contacts (fichier), historique des tris de fiches inactives, écarter un bien correspondant sur un projet d'achat (et refuser un acquéreur correspondant sur un bien). La liste complète, avec les petits écarts relevés à l'étape H.0, est dans `docs/nouvelle-interface.md`. « Annuler la dernière porte » existe déjà dans le mode terrain : elle est gardée (étape H.14).
