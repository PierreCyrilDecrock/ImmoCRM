# ImmoCRM — Recette de la nouvelle interface (version 4.0.0)

Faite le 19 décembre 2026 (étape H.19). Elle clôt la phase H : la nouvelle interface, d'après les maquettes « ImmoCRM, nouvelles maquettes » (étapes H.0 à H.18, dont le thème Forêt et le menu à trois états). Le site porte désormais le numéro **4.0.0**.

Ce document reprend chaque ligne de l'[inventaire](nouvelle-interface.md) avec son état, puis rend compte des vérifications : les cinq règles écran par écran, les anciennes adresses, le parcours au navigateur aux trois tailles (clair, sombre et Forêt), une journée type jouée au téléphone, les temps avec 30 000 contacts, le nettoyage du code et des documents. Il se termine par les écarts corrigés, ce qui reste et ce que vous devez vérifier vous-même. Il suit la méthode de la [recette de l'interface version 3](recette-interface-v3.md).

États : **fait** (conforme), **corrigé en recette** (un écart trouvé et réparé à cette étape), **accepté** (un écart connu, gardé pour une raison donnée), **à décider** (un choix qui vous revient).

## En bref

- Les **131 lignes** de l'inventaire sont en place : 112 sont conformes telles quelles (dont 17 vérifiées dans le code et ses tests seulement, parce que l'état qu'elles demandent n'a pas pu être provoqué à l'écran : voir la section 2), et **19 ont demandé une correction** pendant la recette. Aucune fonctionnalité de la version 3.x ne manque (section 3).
- La recette a trouvé et corrigé **12 écarts**, aucun bloquant (section 9). Les plus visibles : des cartes plus larges que l'écran au téléphone (fiche zone, fiche contact, formation), le texte des liens et des pastilles rouges illisible en thème Forêt, l'attribution de la carte illisible en sombre, une action principale repoussée sous le titre sur la page Zones.
- Sur **876 vues** en thème Standard et **876** en thème Forêt (45 adresses et leurs onglets, aux trois tailles, en clair et en sombre) et **142 vues de fenêtres** : aucun défilement de côté de la page, aucun texte sous le seuil de contraste, aucune erreur dans la console.
- Les cinq règles sont tenues, avec les exceptions écrites à la section 4.
- Les **34 anciennes adresses** ouvrent la bonne page, au test automatique (49 tests) et au navigateur.
- Avec 30 000 contacts, la première page des contacts, la fiche et le tableau de bord s'affichent en 0,07 à 0,12 s sur un bon réseau et en 0,4 à 0,7 s avec 150 ms par requête. **Aujourd'hui est un peu plus lent qu'à la recette v3** (0,17 s au lieu de 0,1 s, et 0,74 s au lieu de 0,55 s) : voir la section 8 et ce qui reste à décider en section 11.
- L'étape **4.7 (recette finale et migration d'hébergement) peut commencer**.

## 1. Comment la recette a été faite

Supabase n'est pas joignable depuis l'environnement de Claude Code pour l'application elle-même. Comme à la recette de l'interface version 3, la recette a monté **une vraie base PostgreSQL 16** dans l'environnement de travail, avec **les 47 migrations du dépôt** appliquées telles quelles (règles d'accès par ligne comprises, sauf les deux extensions de planification `pg_cron` et `pg_net`, qui n'existent pas hors de Supabase), servie par PostgREST (le même moteur que Supabase). Un petit relais remplace seulement la connexion : le formulaire de connexion est joué pour de bon, mais c'est lui qui répond « connecté ». Tout le reste, les lectures, les écritures et les règles d'accès, passe par la vraie base.

- **Données fictives** : celles de l'application elle-même (« Simuler une activité » de Réglages, Données et sauvegarde : 48 contacts, 20 biens, 95 tâches, 159 échanges, projets de vente et d'achat, mandats, ventes), complétées par quelques lignes (trois campagnes, deux annonces de pige, des dépenses, des trajets, une formation, des échéances professionnelles). Pour les mesures, les 30 000 contacts fictifs de `supabase/tests/contacts-fictifs-volume.sql`. Noms inventés, téléphones dans la tranche 06 39 98, courriels en `exemple.invalid`. Aucune donnée réelle, aucun accès au projet réel.
- **Navigateur** : Chromium piloté par un automate. Téléphone 390 × 844 (tactile), tablette 820 × 1180 (tactile), ordinateur 1440 × 900 (souris) ; clair et sombre ; thème Standard puis thème Forêt. Quelques essais à 1024 × 560 et 1440 × 600 pour la colonne de navigation.
- **Contrôles faits sur chaque vue** : largeur de la page et de chaque élément, contraste de chaque texte contre son fond réel (calques et transparences compris : 4,5:1, ou 3:1 pour un grand texte), hauteur et largeur de chaque cible tactile, éléments qui défilent seuls, erreurs de la console.
- **Les chiffres de la base** : mesurés avec les scripts du dépôt (`supabase/tests/mesures-contacts-h7.sql`, `mesures-v3.sql`) sur cette base locale, donc pas sur le projet de test de Supabase.

### Ce que la recette n'a pas pu voir

Dites-le franchement : cette recette ne remplace pas votre essai, et voici ce qu'elle n'a **pas** vu.

- **Le vrai téléphone** : le doigt, le clavier du système, la dictée, les gestes de glissement sur écran tactile (la recette a simulé des écrans tactiles, pas des doigts), la composition d'un numéro (« Appeler » ouvre bien le compte rendu, mais aucun numéro n'est composé), l'ouverture de l'application de SMS ou de courriel.
- **Le réseau réel et le projet réel** : le réseau lent est simulé par un retard de 150 ms sur chaque requête ; le projet réel n'a pas été touché.
- **Les images** : les photos (biens, tickets, attestations) sont remplacées par un carré gris. Les vignettes, la galerie de photos et la compression d'un ticket n'ont pas été jugées à l'œil.
- **La carte** : les tuiles de la carte ne se chargent pas (hôte non autorisé) ; les bulles, les boutons et l'attribution ont été vus, pas le fond de carte.
- **L'abonnement à l'agenda** depuis un vrai téléphone (Android, iPhone), le téléchargement du fichier d'export JSON, l'installation sur l'écran d'accueil.
- **Les états rares** qu'il faut provoquer : le bandeau « Connexion perdue », l'écran « Configuration manquante », l'expiration de la session, la fermeture d'un compte rendu avec brouillon. Ils sont lus dans le code et ses tests (marqués « C » à la section 2).
- **Le glisser-déposer** des cartes d'un pipeline à la souris.
- Je n'ai pas lu à l'œil toutes les captures : les contrôles sont mesurés par l'automate. J'ai regardé les écrans suivants : le menu à ses trois états, Aujourd'hui et le tableau de bord en Forêt sombre, la fiche contact et le tableau de bord à la tablette, les pages Zones, Formation et Revues passées, la fenêtre Consigner au téléphone.

## 2. L'inventaire, ligne par ligne

Les 131 lignes de [nouvelle-interface.md](nouvelle-interface.md), dans leur ordre. **Vu par** : **É** = relevé à l'écran (texte et mise en page, aux trois tailles) ; **A** = action essayée dans le navigateur (ouverture, saisie, enregistrement) ; **C** = lu dans le code et ses tests, non vu à l'écran. Un « fait, lu dans le code » est une ligne dont l'état demandé n'a pas pu être provoqué ici : elle figure dans les vérifications à faire vous-même (section 12).

### Coquille, recherche et création

| N° | Fonctionnalité | Écran | Étape | État | Vu par | Remarque |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Navigation à 6 entrées + page « Plus » | Navigation en 4 familles, menu à trois états | H.2 | fait | É |  |
| 2 | Pastilles rouges : alertes urgentes sur Aujourd'hui, retards sur Tâches (« 9+ »), lues par les lecteurs d'écran | Navigation | H.2 | corrigé en recette | É C | Les chiffres rouges sont vus (3 et 8) ; le plafond « 9+ » n’est que dans le code. Écart n° 7 (section 9). |
| 3 | Consultés récemment (12 fiches, par appareil) | Navigation, « Consultés récemment » | H.2, H.3 | fait | É |  |
| 4 | État des enregistrements, version, bandeau « Connexion perdue » | Bas de la navigation | H.2 | fait | É C | « Tout est enregistré » et la version 4.0.0 sont vus ; le bandeau « Connexion perdue » n’a pas été provoqué. |
| 5 | Recherche des contacts (/, Ctrl K) | q04 | H.3 | fait | A | ⌘K ouvert, recherche « fictif » tapée, résultats vus, Échap pour fermer. |
| 6 | Loupe ronde de recherche sur téléphone et tablette, une seule recherche par écran + | q04 | H.3 | fait | A | Loupe du téléphone et de la tablette essayée. |
| 7 | Menu Créer (N) et créations C, A, T, B, D, F | q04 | H.3 | fait | A | Menu ouvert aux trois tailles ; les six créations ouvertes une à une (échange, contact, demande entrante, tâche, bien, dépense, projet vendeur). |
| 8 | « Créer autre chose » dans chaque fenêtre de création + | s05 | H.3 | fait | É | Le lien est dans l’en-tête de la fenêtre « Nouveau contact » ouverte par le menu Créer. |
| 9 | Contact express (alerte de doublon, prochaine action proposée) | s05 | H.3 | fait | A | Un contact créé de bout en bout au téléphone (prénom, nom, téléphone) : « Contact enregistré. Prochaine action … ». |
| 10 | Demande entrante (contact nouveau ou existant, portail, bien, message, heure de réception) | s05 | H.3 | fait | A |  |
| 11 | Nouvelle dépense avec photo du ticket (compressée) | s05 | H.3 | fait | A |  |
| 12 | Création de la page en cours (« + » contextuel au téléphone) | Bouton d'action en haut à droite | H.2 | fait | É |  |
| 13 | Raccourcis clavier globaux (/, ⌘K, N, lettres de création, Échap) + | q04 | H.3 | fait | A | ⌘K et Échap essayés ; les lettres N, C, A, T, B, D, F, la touche « / » et les flèches seulement dans le code et leurs tests. |
| 14 | Messages de confirmation avec « Annuler » (et Ctrl Z sur ordinateur) + | hors maquette : composant commun de messages, inchangé dans son… | H.1 | fait | A | « Annuler » vu après un report ; Ctrl Z seulement dans le code. |
| 15 | Silhouettes de chargement des fiches sur réseau lent + | hors maquette : composant commun, repris par chaque gabarit de… | H.1 | fait, lu dans le code | C | Silhouettes lues dans le code ; le réseau local est trop rapide pour les voir. |
| 16 | Connexion, mot de passe oublié, nouveau mot de passe, session expirée | x01 | H.2 | fait | A |  |
| 17 | Écran d'attente de la session et écran « Configuration manquante » + | hors maquette : même mise en page que x01 | H.2 | fait, lu dans le code | C | Écran de configuration manquante : lu dans le code (le site de la recette est configuré). |
| 18 | Installation sur l'écran d'accueil (icône, nom, couleur de barre) + | hors maquette : inchangée | H.2 | fait, lu dans le code | C | `manifest.webmanifest` et couleur de barre lus dans le code et `index.html`. |
| 19 | Page « Composants de l'interface » | hors maquette : adresse `#/composants`, hors navigation, trouvée… | H.2 | corrigé en recette | É | Page « Composants » à jour (menu à trois états). Écart n° 11 (section 9). |

### Saisir une activité

| N° | Fonctionnalité | Écran | Étape | État | Vu par | Remarque |
| --- | --- | --- | --- | --- | --- | --- |
| 20 | Consigner un échange (type, texte, résultat d'appel, clôture de la relance, « Ensuite ») | Fenêtre en 3 étapes | H.4 | fait | A | Ouverte depuis la fiche contact, le menu Créer, la carte « Maintenant » et la fiche bien ; trois étapes, aucun défilement. |
| 21 | Compte rendu express | Même fenêtre, étape 1 sans contact choisi | H.4 | fait | A | Étape 1 avec « Sans contact » ; fenêtre ouverte, pas enregistrée. |
| 22 | Boucle de relance (cocher une tâche liée à un contact) et `boucler_tache` | Même fenêtre, ouverte sur l'étape 2 avec la… | H.4 | fait | A | Compte rendu d’un appel avec la relance cochée « Marquer comme faite », enregistré. |
| 23 | « Appeler » d'une relance : compose le numéro puis ouvre le compte rendu + | Même fenêtre, ouverte après l'appel sur l'étape 2 | H.4, H.5 | fait | A | « Appeler » compose le numéro puis ouvre le compte rendu sur l’étape 2 (le numéro lui-même ne se compose pas dans un navigateur sans téléphone). |
| 24 | Compte rendu de visite (intérêt, positifs, négatifs, suite, réaction au bien) | s03 | H.4 | fait | A | Une visite enregistrée de bout en bout (intérêt, positifs, négatifs, suite). |
| 25 | « Avec » (autre propriétaire, co-acquéreur, autre contact, sans contact) | s01 | H.4 | fait | A |  |
| 26 | Types d'échange : appel, rendez-vous, visite, message, courriel, estimation, porte-à-porte, document envoyé, note ; date, heure, durée (pas de date future) + | s01 | H.4 | fait | A |  |
| 27 | Brouillon gardé 2 semaines sur l'appareil | Fenêtre | H.4 | fait, lu dans le code | C | Le brouillon est lu dans le code et son test ; la fermeture avec « Garder le brouillon » n’a pas été rejouée. |
| 28 | Température modifiable à la clôture, « Ne rien prévoir », « Déjà prévu », « Ajouter une relance quand même » | s04 | H.4 | fait | A | « Déjà prévu pour … » et « Ajouter une relance quand même » vus à l’étape 3. |
| 29 | Accord d'appel respecté, date du dernier contact mise à jour + | Étape 3, « Enregistrer l'échange » | H.4 | fait | A | Un appel et une visite enregistrés : « Ajouté au journal … Prochaine action … » ; l’accord d’appel n’a pas été testé. |
| 30 | Corriger ou retirer une activité | Onglet Activité | H.8 | fait | É |  |

### Quotidien

| N° | Fonctionnalité | Écran | Étape | État | Vu par | Remarque |
| --- | --- | --- | --- | --- | --- | --- |
| 31 | En-tête (date, semaine, Bonjour, anneau « 3 sur 11 faits », fin du dernier rendez-vous) | q01 | H.5 | fait | É |  |
| 32 | Compteurs de la journée qu'on touche pour descendre au bloc + | Chiffres des onglets d'Aujourd'hui | H.5 | fait | É |  |
| 33 | Blocs repliables, état gardé sur l'appareil + | q01 | H.5 | fait | É A | Les cinq onglets cliqués ; l’onglet choisi reste dans l’adresse. |
| 34 | Carte « Maintenant » (À préparer, Appeler, Itinéraire) | q01 | H.5 | corrigé en recette | É | Écart n° 7 (section 9). |
| 35 | Trois actions du jour | q01 | H.5 | fait | É |  |
| 36 | Agenda du jour en frise, trait rouge, ligne dépliée (Itinéraire, Fiche), case ronde, Ajouter à mon agenda | q01 | H.5 | fait | É |  |
| 37 | À rappeler (filtre Tous/Vendeurs/Acquéreurs gardé sur l'appareil, reports, glisser, dix lignes puis la suite) | q01 | H.5 | fait | É |  |
| 38 | Nouvelles demandes (ancienneté rouge après 1 h) | Onglet « Nouvelles demandes » | H.5 | fait | É |  |
| 39 | Autres tâches (sans répéter « À préparer », messages vides justes) | Onglet « Tâches » | H.5 | fait | É |  |
| 40 | Alertes urgentes / à surveiller (rétractations, ventes, mandats, mises en vente, vendeurs sans nouvelles, projets sans activité, sans prochaine action, export, formation, échéances pro, fiches inactives) | q02 | H.5 | fait | É |  |
| 41 | Gestes des alertes : Reporter (Demain, Dans 3 jours, Lundi, date), Appeler, Ouvrir, Renouveler, Clôturer, Planifier, « Voir les 4 dans Contacts », « Afficher les 2 autres » + | q02 | H.5 | fait | É C | Onglet Alertes vu ; reports, « Renouveler » et « Ouvrir » lus dans le code. |
| 42 | Biens à proposer | Onglet « Biens à proposer » | H.5 | fait | É |  |
| 43 | Ligne « Dernier export… Exporter » | q01 | H.5 | fait | É |  |
| 44 | Ligne d'effort compacte (étape 3.2) | hors maquette : une ligne sous l'en-tête, à garder | H.5 | fait | É |  |
| 45 | Tâches : À faire (En retard, Aujourd'hui), Semaine, Plus tard, Terminées ; ajout rapide ; reports ; récurrences ; modifier, annuler, rouvrir | q03 | H.6 | fait | É A | Report d’une tâche (« Demain »), avec « Annuler » ; les autres vues vues à l’écran. |
| 46 | Formulaire complet d'une tâche (« Plus de détails » : date, heure, durée, contact, bien, projet, catégorie, motif, récurrence) + | q03 | H.6 | fait | É |  |
| 47 | Marques « ⚡ Auto · règle » (bulle avec lien vers la règle) et « ↻ Tous les 15 jours » + | q03 | H.6 | fait | É |  |
| 48 | « Ajouter à mon agenda » d'un rendez-vous (fichier .ics) + | q03 | H.6 | fait | É |  |
| 49 | « Écrire le message » depuis une tâche (modèle) | q03 | H.6 | fait | É |  |
| 50 | La tâche « Revue de la semaine » ouvre la revue du vendredi + | q03 | H.6 | fait, lu dans le code | C | Aucune tâche « Revue de la semaine » dans les données fictives : lu dans le code. |
| 51 | Agenda de la semaine | Tâches et agenda, vue « Semaine » en grille | H.6 | fait | É |  |

### Portefeuille : contacts

| N° | Fonctionnalité | Écran | Étape | État | Vu par | Remarque |
| --- | --- | --- | --- | --- | --- | --- |
| 52 | Liste : recherche par la base (nom, téléphone sous tous formats, courriel, adresse), filtres rôle, étiquette, source, température gardés pendant la session | c01 | H.7 | fait | É |  |
| 53 | Vues Tous, Sans prochaine action (compteur, « Confirmé le… »), Archivés | c01 | H.7 | corrigé en recette | É | Écart n° 3 (section 9). |
| 54 | Ordre A à Z, titres de lettre, index des lettres au bord droit | hors maquette : gardé au téléphone et à la tablette | H.7 | fait, lu dans le code | C | L’index des lettres n’a pas été relevé au téléphone : lu dans le code. |
| 55 | « Jamais contacté », retard en rouge, jauge de température | c01 | H.7 | fait | É |  |
| 56 | Parcours de la liste gardé pour « 12 sur 48 » et J / K (recherche et filtres compris) + | c01, c02 | H.7, H.8 | fait, lu dans le code | C | « 12 sur 48 » n’a pas été relevé en venant de la liste : lu dans le code. |
| 57 | Profil : rôles, température d'un clic avec Annuler, dernier échange, Appeler (accord respecté), SMS, Courriel, Itinéraire | c02 | H.8 | corrigé en recette | É | Écart n° 1, 6 (section 9). |
| 58 | Prochaine action avec C'est fait et reports | c02 | H.8 | fait | É |  |
| 59 | Coordonnées avec Copier, origine, à savoir, étiquettes, notes | c02 | H.8 | corrigé en recette | É | Écart n° 6 (section 9). |
| 60 | Consentement : accord, date et preuve, client existant, opposition, appel passé outre avec motif | c02 | H.8 | fait | É |  |
| 61 | Onglets Activité, Projets, Tâches, Biens, avec compteurs et touches 1 à 4, J et K | Onglets de la fiche | H.8 | corrigé en recette | É A | Écart n° 3 (section 9). |
| 62 | Historique par jour, filtre par type en pastilles, « Liés au …, sauf mention » | c03 | H.8 | fait | É |  |
| 63 | « À venir » : les tâches qui suivent la prochaine action + | c03 | H.8 | fait | É |  |
| 64 | Projets de vente et d'achat, frise et « Passer à … » depuis la fiche, création depuis la fiche | c02 | H.8 | fait | É |  |
| 65 | Biens dont le contact est propriétaire + | c02 | H.8 | fait | É |  |
| 66 | Écrire un message (modèle, `sms:` / `mailto:`, Consigner) | c03 | H.8 | fait, lu dans le code | C | Menu de l’onglet Activité non ouvert : lu dans le code. |
| 67 | Menu « … » : fusionner, exporter la fiche, archiver, restaurer, supprimer définitivement (2 confirmations) | c02 | H.8 | fait | A | Menu de la fiche contact (Modifier, Fusionner, Exporter, Archiver, Supprimer définitivement) ; menus du bien, du mandat et du projet aussi. |
| 68 | « 12 sur 48 » et flèches précédent / suivant | c02 | H.8 | fait, lu dans le code | C | Idem 56 pour la fiche. |
| 69 | Formulaire Contact (civilité, rôles, téléphones, adresse, source, campagne, recommandé par, consentement, étiquettes, notes) et alerte de doublon | c04 | H.8 | fait | É |  |
| 70 | Fusion de deux fiches, champ par champ | c05 | H.8 | fait, lu dans le code | C | « Fusionner avec une autre fiche » est dans le menu ; l’écran de fusion n’a pas été parcouru. |

### Portefeuille : biens et mandats

| N° | Fonctionnalité | Écran | Étape | État | Vu par | Remarque |
| --- | --- | --- | --- | --- | --- | --- |
| 71 | Liste des biens : recherche par morceau d'adresse, filtres type, statut, prix, vignette, archivés | b01 | H.9 | fait | É |  |
| 72 | Vue Mandats (jours restants, compte rendu, diffusion, mise en vente) et `#/biens?vue=mandats` | b02 | H.9 | fait | É |  |
| 73 | Fiche Bien : photo principale, adresse avec Copier et Itinéraire, prix, propriétaires à appeler, prochaine tâche, carte du mandat | b03 | H.10 | corrigé en recette | É | Écart n° 6 (section 9). |
| 74 | Galerie des photos (Précédente, Suivante, flèches du clavier) + | b03, b05 | H.10 | fait, lu dans le code | C | Galerie de photos : les images de la recette sont remplacées par un carré, non vérifiable. |
| 75 | « 3 sur 20 » et J / K depuis la liste des biens + | b03 | H.10 | fait, lu dans le code | C | Idem 56 pour la liste des biens. |
| 76 | Onglets Activité (consigner, à venir, historique) et Tâches de la fiche Bien + | b03 | H.10 | fait | É |  |
| 77 | Acquéreurs correspondants (score, critères ✓ ≈ ?), proposer, demandes reçues, offres sur le bien | b04 | H.10 | fait | É |  |
| 78 | Projets de vente du bien, avec leurs étapes + | b03 | H.10 | fait, lu dans le code | C | Lu dans le code. |
| 79 | Détails par type, DPE, GES, copropriété, description, mentions obligatoires, position sur la carte, photos (20, ordre, principale, suppression) | b05 | H.10 | fait | É |  |
| 80 | Historique des prix | b03 | H.10 | fait | É |  |
| 81 | Archiver, restaurer un bien + | b03 | H.10 | fait | É | « Archiver » est dans le menu du bien ; pas cliqué. |
| 82 | Formulaire Bien (champs selon le type, propriétaires et quote-part, suggestions d'adresse) | b06 | H.10 | fait | É |  |
| 83 | Fiche mandat : en-tête, carte du compte rendu dû, rétractation et diffusion bloquée, checklist de mise en vente, avenants, prolonger, clôturer, projet lié | b07 | H.11 | fait | É | Fiche mandat vue aux trois tailles ; rétractation et diffusion bloquée lues dans le code. |
| 84 | Modifier un mandat en cours (sauf son prix) ; clôture vendu, expiré, résilié + | b07 | H.11 | fait | É | « Modifier le mandat… » et « Clôturer le mandat… » dans le menu ; pas cliqués. |
| 85 | Ligne « Annonce rédigée » : « L'ajouter » ouvre Réglages sur la mention d'agent commercial + | b07 | H.11 | fait | É |  |
| 86 | Liste des comptes rendus envoyés + | b07 | H.11 | fait | É |  |
| 87 | Compte rendu au vendeur (texte prérempli, SMS ou courriel, consigner l'envoi, reporter) | b08 | H.11 | fait | É | Écran « Compte rendu au vendeur » parcouru aux trois tailles ; « Consigner l’envoi » vu, pas enregistré. |

### Portefeuille : projets et ventes

| N° | Fonctionnalité | Écran | Étape | État | Vu par | Remarque |
| --- | --- | --- | --- | --- | --- | --- |
| 88 | Pipelines vendeur et acquéreur : colonnes par étape, glisser-déposer, totaux, liste groupée au téléphone, vues À recontacter, Perdus, Gagnés | p01 | H.12 | fait | É |  |
| 89 | Onglet et vue du pipeline gardés pendant la session + | p01 | H.12 | fait, lu dans le code | C | Lu dans le code. |
| 90 | Nouveau projet vendeur (le bien se crée au passage) ; nouvelle demande d'acquéreur + | p01 | H.12 | fait | É |  |
| 91 | Fiche projet de vente : frise, critères de passage, sorties À recontacter / Perdu, contact et bien, prochaine action | p02 | H.12 | fait | É |  |
| 92 | Passage à « Mandat signé » : saisie du mandat (type, numéro, dates, prix, honoraires, signé à domicile) + | p02 | H.12 | fait, lu dans le code | C | Saisie du mandat au passage « Mandat signé » : lue dans le code. |
| 93 | Modifier un projet (formulaire du projet ou de la recherche) ; toucher une étape de la frise pour y passer, sur écran tactile + | p02, p03 | H.12 | fait | É |  |
| 94 | « 2 sur 5 » et J / K depuis une colonne du pipeline + | En-tête | H.12 | fait, lu dans le code | C | Idem 56 pour le pipeline. |
| 95 | Fiche projet d'achat : recherche, financement, sélection, biens correspondants, planifier une visite, offres (nouvelle, refuser, contre-proposition, accepter) | p03 | H.12 | fait | É |  |
| 96 | Pipeline des transactions (5 étapes), vues Vendues et Annulées | p04 | H.13 | fait | É |  |
| 97 | Fiche vente : frise datée, échéancier, pièces du dossier, parties et notaires, vigilance origine des fonds, honoraires et encaissement, modifier, annuler | p05 | H.13 | corrigé en recette | É | Écart n° 5 (section 9). |
| 98 | Chaque échéance se modifie avec sa tâche ; « Corriger l'encaissement » ; annuler la vente remet le bien en mandat et rouvre le projet d'achat + | p05 | H.13 | fait, lu dans le code | C | Correction d’un encaissement : lue dans le code. |
| 99 | Liens de la vente (projets, contacts) + | p05 | H.13 | fait | É |  |

### Prospection

| N° | Fonctionnalité | Écran | Étape | État | Vu par | Remarque |
| --- | --- | --- | --- | --- | --- | --- |
| 100 | Carte du secteur (Leaflet, statuts, filtres, autour de moi, placer les biens sans position) | r01 | H.14 | corrigé en recette | É | Écrans vus ; l’attribution de la carte passait sous le seuil de contraste en sombre et les boutons de zoom faisaient 30 px. Écart n° 2, 4 (section 9). |
| 101 | Zones (secteur, quartier, rue), regrouper, fiche zone | r02, r03 | H.14 | corrigé en recette | É | Écart n° 1, 9 (section 9). |
| 102 | Nouvelle zone, ranger une rue dans un quartier ou un secteur, notes de la zone + | Zones | H.14 | corrigé en recette | É | Écart n° 1, 9 (section 9). |
| 103 | Campagnes, bilan, contacts rattachés, mode terrain (portes) | r04, r05, r06 | H.14 | corrigé en recette | É | Écart n° 5 (section 9). |
| 104 | Nouvelle campagne (porte-à-porte, boitage, appels, pige ; zone, dates, support et exemplaires), modifier, « Rattacher un contact » + | r04, r05 | H.14 | fait | É |  |
| 105 | Mode terrain : rue, côté (impairs, pairs, tous), numéro, quatre gestes, saisie qui n'attend pas la base avec « Réessayer », « Contact créé » qui ouvre le contact express prérempli, **« Annuler la porte »** + | r06 | H.14 | corrigé en recette | É | Page vue aux trois tailles, champ du numéro à 56 px ; saisie d’une porte non rejouée, « Annuler la dernière porte » lu dans le code. Écart n° 4 (section 9). |
| 106 | Pige, fiche annonce, appel refusé sans accord ni motif | r07, r08 | H.14 | fait | É |  |
| 107 | Noter une annonce (adresse, prix, lien), rappels dus en tête, suivi d'appels, vendeur lié à sa fiche + | r08 | H.14 | corrigé en recette | É | Écart n° 5 (section 9). |

### Pilotage et Mon activité

| N° | Fonctionnalité | Écran | Étape | État | Vu par | Remarque |
| --- | --- | --- | --- | --- | --- | --- |
| 108 | Tableau de bord : Effort, Transformation, Revenu, Sources, Hygiène ; chaque chiffre ouvre ses dossiers | t02 | H.15 | corrigé en recette | É | Écart n° 3 (section 9). |
| 109 | Période gardée dans l'adresse (`?periode=`), entrée de la revue du vendredi en tête + | t01 | H.15 | fait | É |  |
| 110 | Vendeurs sans compte rendu | t02 | H.15 | fait | É |  |
| 111 | Revue du vendredi en 5 étapes, créneaux bloqués, revues passées | t03, t04 | H.15 | fait | É A | Les cinq étapes parcourues (« Suivant »). |
| 112 | Revue reprise où on l'a laissée, « Tout reporter à lundi » (étape Retards), case « Me rappeler la revue chaque vendredi », note de la semaine + | t03 | H.15 | fait | É A | « Tout reporter à lundi » vu à l’étape des retards. |
| 113 | Objectifs (calcul inverse, taux réels à accepter) | t05 | H.15 | fait | É |  |
| 114 | Journal (période, filtres par type) | t06 | H.15 | fait | É |  |
| 115 | Commissions et frais : synthèse, commissions, frais, trajets, export CSV | m01 | H.16 | fait | É |  |
| 116 | Nouveau trajet (rendez-vous du jour d'un toucher, aller et retour) ; année et vue dans l'adresse (`?annee=`, `?vue=`) + | m01 | H.16 | fait | É A | Onglet Trajets ouvert, « Nouveau trajet » vu. |
| 117 | Formation continue, échéances professionnelles | m02 | H.16 | corrigé en recette | É | Écart n° 1 (section 9). |
| 118 | Ajouter une formation (heures, organisme, photo de l'attestation), modifier l'objectif ; ajouter, renouveler une échéance + | m02 | H.16 | fait | É |  |
| 119 | Résumé des commissions de l'année | m01 | H.16 | fait | É |  |
| 120 | Fiches inactives : relancer, anonymiser, supprimer, « J'ai fait le tri », clients avec une vente à part | m03 | H.16 | fait | É |  |

### Réglages

| N° | Fonctionnalité | Écran | Étape | État | Vu par | Remarque |
| --- | --- | --- | --- | --- | --- | --- |
| 121 | Votre nom, mention d'agent commercial, marge au-dessus du budget, seuil des fiches inactives, déconnexion, version | g01 | H.17 | fait | É |  |
| 122 | Automatisations (9 règles, délais, rythme des relances selon la température, barre d'enregistrement, confirmation de départ) | g02 | H.17 | fait | É |  |
| 123 | Modèles de checklists (mise en vente, pièces du dossier) | hors maquette : onglet Automatisations, sous la règle « Mise en… | H.17 | fait | É |  |
| 124 | Modèles de messages (8 modèles, variables, aperçu, rétablir) | g03 | H.17 | fait | É |  |
| 125 | Agenda du téléphone (lien secret, s'abonner, régénérer, couper, dernière lecture, aide par appareil) | g04 | H.17 | fait | É A | « Créer mon lien d’agenda » essayé, « Régénérer » et « Couper » vus ; l’abonnement depuis un vrai téléphone non essayé. |
| 126 | Export JSON complet, dates d'export et de sauvegarde, usage Supabase, projet TEST ou RÉEL | g05 | H.17 | fait | É | Boutons et dates vus ; le fichier JSON n’a pas été téléchargé. |
| 127 | Contrôle d'accès sans connexion | hors maquette : onglet Données et sauvegarde | H.17 | fait | É |  |
| 128 | Données fictives, activité simulée, vider le projet de test (projet de test seulement) | Onglet Données et sauvegarde, projet de test… | H.17 | corrigé en recette | A | « Simuler une activité » a servi à remplir la base de la recette ; « Vider le projet de test » vu, pas utilisé. Écart n° 7 (section 9). |
| 129 | Apparence : mode, zoom par appareil, thèmes du compte (police, taille, arrondis, couleurs, contraste vérifié) | g06 | H.17 | fait | É | Thème « Forêt » proposé et choisi (le parcours Forêt de la section 5) ; création d’un thème : page « Nouveau thème » parcourue. |
| 130 | Créer, modifier un thème avec aperçu + | g06 | H.17 | fait | É | Création : écran parcouru ; la modification d’un thème existant n’a pas été essayée (aucun thème créé dans la base). |
| 131 | Thème Forêt | Thème Forêt | H.18 | corrigé en recette | A | Forêt parcouru aux trois tailles en clair et en sombre (876 vues). Écart n° 6, 7, 8 (section 9). |

## 3. Rien de la version 3.x ne manque

Les douze points que la [recette de la version 3](recette-v3.md) promettait (section 1 : tableau de bord, objectifs, suivi des sources, zones, campagnes et carte) ont chacun leur place dans la nouvelle interface, vérifiée à l'écran sur les écrans suivants.

| Point de la version 3 | Où il est maintenant | État |
| --- | --- | --- |
| Effort : appels, portes, contacts, estimations par semaine, répartition du temps | Tableau de bord, onglet Effort ; ligne d'effort sous l'en-tête d'Aujourd'hui | fait |
| Transformation : estimations, mandats, ventes, exclusifs, délai de vente, étape où l'on perd | Tableau de bord, onglet Transformation | fait |
| Revenu : attente d'acte, portefeuille, encaissé, trésorerie à 3 et 6 mois | Tableau de bord, onglet Revenu | fait |
| Sources : mandats et ventes par origine, prescripteurs, demandes entrantes sans réponse | Tableau de bord, onglet Sources (chaque chiffre ouvre ses dossiers) | fait |
| Hygiène : contacts sans action, tâches en retard, vendeurs sans compte rendu | Tableau de bord, onglet Hygiène (chiffre rouge sur l'onglet) | fait |
| Objectifs : calcul inverse, taux réels proposés un par un | Objectifs | fait |
| Zones (rue, quartier, secteur) | Zones, fiche zone | fait |
| Campagnes : porte-à-porte, boitage, pige, bilan ; mode terrain | Campagnes, fiche campagne, mode terrain | fait |
| Carte du secteur : en mandat, vendu, propriétaire en veille, jamais contacté | Carte du secteur | fait |
| Compteur d'effort hebdomadaire à côté des résultats | Aujourd'hui et tableau de bord | fait |
| Revue du vendredi dans le CRM : cinq étapes, revues passées | Revue du vendredi, Revues passées (les cinq étapes parcourues) | fait |
| Pige : annonces notées, appel refusé sans accord | Pige, fiche annonce | fait |

Les calculs eux-mêmes (indicateurs, taux, arrondis) n'ont pas été touchés par la phase H et gardent leurs tests ; le jeu fictif qui les vérifiait à la main est celui de la recette v3.

## 4. Les cinq règles, écran par écran

Vérifiées sur les 45 adresses de l'application (et leurs onglets) aux trois tailles ; le nombre et la place des boutons bleus ont été relevés par l'automate sur chaque écran.

| Règle | Résultat | Remarque |
| --- | --- | --- |
| 1. **Un seul défilement** : aucun élément ne défile seul, sauf la colonne de navigation sur un écran peu haut et les rangées d'onglets au téléphone | fait, avec des exceptions écrites | Le document ne défile jamais (0 vue sur 1 752). La page seule défile (`main`). La colonne de navigation défile seule à 1024 × 560, et pas à 1440 × 600. Les rangées d'onglets et de pastilles défilent de côté au téléphone, avec leur fondu. **Quatre exceptions** hors de la règle : le kanban des projets à la tablette (accepté, section 11), la feuille « Menu » du téléphone, la fenêtre « Nouveau contact » au téléphone et à la tablette, et quelques rangées de pastilles à la tablette (Journal, fiche vente). |
| 2. **Onglets** à la place des blocs repliables | fait | Vingt et un écrans portent des onglets (Aujourd'hui 5, Tâches, Contacts 3, fiche contact 5, Biens 3, fiche bien 5, Projets, fiches projet 4 et 5, Ventes, fiche vente 5, fiche mandat 5, Zones 3, fiche zone 3, Campagnes, fiche campagne 3, Pige 4, Tableau de bord 5 et 3 périodes, Commissions et frais 4, Fiches inactives 2, Réglages 6). Les blocs repliables d'Aujourd'hui et des fiches sont remplacés par des onglets. Chaque onglet a été cliqué et contrôlé. Les segments font 44 px au moins (écart n° 3). |
| 3. **Consigner en trois étapes partout** | fait | Une seule fenêtre (`FenetreEchange`), ouverte depuis le bouton « Consigner » de la colonne, le menu Créer, la touche E, les fiches contact, bien, projet de vente, projet d'achat et vente, la carte « Maintenant » (« Appeler » compose puis l'ouvre), la case d'une relance. Les trois étapes (Qui et quoi, Ce qui s'est dit, Et ensuite) ont été parcourues sans défilement de la fenêtre aux trois tailles, en clair et en sombre, en Standard et en Forêt. Les anciens blocs (compte rendu express, boucle de relance, curseur) n'existent plus dans le code. |
| 4. **Une action principale, à droite du titre** | corrigé en recette | Relevé par l'automate : sur chaque écran qui crée ou enregistre, **un seul bouton plein dans l'en-tête, à droite du titre, sur la même ligne** à l'ordinateur. Quelques cas ne la suivaient pas : la page **Zones** (le sous-titre long repoussait les boutons sous le titre : écart n° 9, corrigé) et, à la tablette en hauteur, la fiche contact et la fiche bien (quatre actions : SMS, Courriel, Appeler, Consigner) ainsi que le tableau de bord (sélecteur de période et bouton) passent sous le titre (accepté, section 11). Au téléphone le titre a sa ligne et les actions dessous, comme prévu. Écrans **sans** bouton plein dans l'en-tête, par construction : Aujourd'hui (l'action principale est « Appeler » dans la carte « Maintenant »), Ventes (une vente naît d'une offre acceptée), fiche campagne, Réglages (la barre d'enregistrement apparaît au premier changement), pages de lecture. |
| 5. **Aucune page « Plus »** | fait | Aucune entrée « Plus » dans la colonne ni dans la barre du bas (relevé sur les trois tailles). Au téléphone et à la tablette, « Menu » ouvre une feuille (l'adresse ne change pas) qui montre les quatre familles (Portefeuille, Prospection, Pilotage, Mon activité) et 14 entrées. `#/plus` mène à Aujourd'hui. Le code de la page Plus et du hub Prospection est supprimé. |

Les règles d'interface des revues précédentes (1 à 17, dans [design.md](design.md)) n'ont pas été reprises une à une : les contrôles automatiques de la section 5 en couvrent les parties mesurables (contraste, cibles de 44 px, débordement, défilement).

## 5. Parcours au navigateur : trois tailles, clair, sombre et Forêt

| Parcours | Vues | Erreurs console | Défilement de côté | Hors écran | Contraste sous le seuil | Document qui défile |
| --- | --- | --- | --- | --- | --- | --- |
| Thème Standard, 45 adresses et leurs onglets, 3 tailles, clair et sombre | 876 | 0 | 0 | 0 | 0 | 0 |
| Thème Forêt, mêmes vues | 876 | 0 | 0 | 0 | 0 | 0 |
| Fenêtres en Standard (recherche ⌘K avec résultats, menu Créer, feuille Menu, Consigner en 3 étapes, les sept créations du menu Créer, Nouveau contact) | 70 | 0 | 0 | 0 | 0 | 0 |
| Fenêtres en Forêt | 72 | 0 | 0 | 0 | 0 | 0 |
| Écran de connexion (et « Mot de passe oublié » ouvert), 3 tailles, clair et sombre | 6 | 0 | 0 | — | 0 | — |

**Avant les corrections**, le premier passage en Standard avait relevé : trois pages avec un défilement de côté au téléphone (cartes trop larges, écart n° 1), quatre textes sous le seuil de contraste (l'attribution de la carte en sombre, écart n° 2) et 88 cibles tactiles sous 44 px ; le premier passage en Forêt, 36 familles de textes sous le seuil (écarts n° 6, 7 et 8). Tout est corrigé, sauf les cibles de la liste ci-dessous.

**Zones qui défilent seules** (relevées sur chaque vue) : la page (`main`), les rangées d'onglets et de pastilles au téléphone, le kanban des projets à la tablette, et c'est tout. À 1024 × 560 la colonne de navigation défile aussi, comme prévu par la règle 1.

**Cibles tactiles sous 44 px** : 26 familles restent, toutes acceptées (section 11) : l'attribution et les liens de la carte (obligation de licence de Leaflet), les noms dans les lignes de tableau et les cartes du pipeline (toute la ligne se touche), les puces de la semaine à la tablette (32 px de haut), quelques liens du fil d'Ariane (44 px de haut, 29 à 42 px de large) et les liens des chiffres de la page Sources du tableau de bord (34 px de large).

Les fenêtres qui défilent (12 vues sur 142) sont la feuille « Menu » du téléphone (21 entrées ne tiennent pas en 844 px) et la fenêtre « Nouveau contact » (téléphone et tablette) : la page derrière reste immobile.

## 6. Les anciennes adresses

La fonction qui fait correspondre une ancienne adresse à la nouvelle a son test (`src/lib/redirections-plan.test.ts`, **49 tests**), qui lit le tableau « Pages de l'application » de [nouvelle-interface.md](nouvelle-interface.md) : les 44 lignes, chaque ancienne adresse et sa cible, les paramètres gardés (`periode`, `annee`, `vue`, `champ`, `onglet`), les lignes « Aucune » qui ne bougent pas, une cible qui existe vraiment dans les routes de `src/App.tsx`, aucune cible redirigée une seconde fois.

Au navigateur, chacune des **34 anciennes adresses** a été ouverte (avec un identifiant d'une fiche fictive) : 34 sur 34 arrivent sur la bonne page, avec le bon titre. Le passage a pris la forme de `#/plus/tableau-de-bord?periode=12-semaines`, `#/plus/finances?vue=kilometres&annee=2026`, `#/plus/reglages?champ=mention_agent`, `#/pipelines/transactions/…`, `#/plus/prospection/campagnes/…/terrain`, `#/plus/mandats` (qui garde `?vue=mandats`) et les autres. Une adresse inconnue, y compris un `#/plus/…` inconnu, mène à Aujourd'hui.

## 7. Une journée type au téléphone, jouée au navigateur

Jouée à 390 × 844, sur la base de la recette, avec les mêmes gestes que votre essai (section 12) :

| Geste | Résultat |
| --- | --- |
| Ouvrir Aujourd'hui | « Bonjour … », carte « Maintenant », onglets avec leurs chiffres |
| « Appeler » la relance | La fenêtre Consigner s'ouvre sur l'étape 2 : « Appel avec Alix Modèle », résultat de l'appel (le numéro lui-même ne se compose pas dans un navigateur) |
| Consigner l'appel (Joint, une phrase, Continuer, Enregistrer l'échange) | « Ajouté au journal d'Andréa Brouillon. Prochaine action : mar. 19 janv. 2027. », la tâche du jour comptée (« 2 tâches faites sur 19 prévues ») ; l'échange est dans la base |
| Reporter une tâche (horloge, Demain) | « Reportée au dim. 20 déc., dans « Cette semaine » » avec « Annuler » |
| Ouvrir une fiche depuis la liste des contacts | La fiche s'ouvre, adresse `#/contacts/…` |
| Créer un contact (« + », prénom, nom, téléphone, Créer le contact) | « Contact enregistré. Prochaine action : mar. 19 janv. 2027. » ; la fiche du nouveau contact s'ouvre |
| Consigner une visite depuis la fiche d'un bien (type Visite, une phrase, Enregistrer) | « Ajouté au journal de Camille Fictif. » ; l'étape 3 montrait « Déjà prévu pour Camille … Rien de plus ne sera ajouté » avec « Ajouter une relance quand même » |

Aucune erreur dans la console. Un essai de saisie au clavier juste après un clic sur le lien « Appeler » n'a rien écrit dans le navigateur de la recette : c'est le navigateur sans téléphone qui reste bloqué sur le lien `tel:` (le même geste par le bouton « Consigner » de la même carte écrit normalement). Ce point est à regarder sur votre téléphone : taper une phrase dans le compte rendu juste après avoir appelé.

## 8. Mesures avec 30 000 contacts

Sur la base de la recette (30 049 contacts fictifs, 366 lignes d'activité simulée), au nom du compte de connexion, règles d'accès par ligne actives.

**Côté base**, médiane de cinq essais (scripts du dépôt) :

| Lecture | Temps |
| --- | --- |
| Contacts, première page (50 fiches et le total) par prochaine action | 23 ms |
| par nom, par dernier échange, page 3 | 17 ms, 22 ms, 20 ms |
| Vendeurs chauds, recherche par téléphone, sans prochaine action, archivés, étiquettes | 7 ms, 10 ms, 19 ms, 2 ms, 19 ms |

| Fonction (écran) | Recette v3, base locale volumineuse | Maintenant |
| --- | --- | --- |
| `effort_hebdomadaire` (tableau de bord, Aujourd'hui) | 114 ms | 38 ms |
| `objectifs_donnees_reelles` | 21 ms | 24 ms |
| `pilotage_dossiers` | 22 ms | 25 ms |
| `sources_prospection` | 22 ms | 26 ms |
| `demandes_entrantes_delais` | 24 ms | 21 ms |
| `recommandations` | 24 ms | 14 ms |
| `vendeurs_sans_compte_rendu` | 2 ms | 1 ms |
| `revue_dossiers` | 24 ms | 22 ms |
| `zones_synthese`, `campagnes_bilan`, `carte_biens` | 15, 1 et 35 ms | 2, 1 et 1 ms (20 biens ici, 5 200 à la recette v3 : non comparable) |

Les jeux de données ne sont pas les mêmes (ici 20 biens et 3 campagnes, à la recette v3 5 200 biens) : retenez que **rien ne dépasse 40 ms**, comme avant.

**À l'écran**, sur le site construit comme en production, au téléphone, moyenne de cinq essais, du changement de page à l'affichage complet (plus de silhouette de chargement ni de message d'attente) ; deuxième colonne avec 150 ms ajoutées à chaque requête (réseau mobile moyen) :

| Écran | Réseau local | 150 ms par requête | Recette v3 (local, 150 ms) |
| --- | --- | --- | --- |
| Aujourd'hui | 0,17 s | 0,74 s | 0,1 s, 0,55 s |
| Contacts, première page (50 sur 30 000) | 0,12 s | 0,37 s | — |
| Fiche Contact | 0,07 s | 0,66 s | 0,1 s, 1,0 s |
| Tableau de bord, onglet Effort | 0,10 s | 0,39 s | — |
| Tableau de bord, onglet Sources | 0,11 s | 0,39 s | — |

Les objectifs (Aujourd'hui sous deux secondes, une fiche ou une liste sous une seconde avec un réseau correct) sont tenus. **Mais Aujourd'hui n'est pas « pas plus lent » qu'à la recette v3** : il y gagne 0,07 s en local et 0,19 s à 150 ms. Raisons : l'écran lit plus de choses qu'alors (échéances professionnelles, formations, mandats à échéance ou sans nouvelles, tri des fiches inactives, ajoutés aux étapes 4.x) et une partie des lectures attend la fin des premières. La fiche Contact est plus rapide qu'à la recette v3 (0,66 s contre 1,0 s à 150 ms).

Deux observations, détaillées en section 11 : la base de la recette avait par défaut la compilation à la volée de PostgreSQL (JIT) activée, qui ajoutait 0,3 s à la fonction `fiches_inactives` appelée par Aujourd'hui (0,46 s en local et 1,02 s à 150 ms au lieu de 0,17 s et 0,74 s) ; les mesures ci-dessus sont faites avec elle coupée (je ne connais pas la valeur de ce réglage chez Supabase : à vérifier). Et chaque lecture d'Aujourd'hui part deux fois (la colonne de navigation relit ses pastilles pendant que la page charge) : 56 requêtes à l'arrivée sur la page pour 28 lectures différentes.

## 9. Écarts corrigés pendant la recette

| N° | Écart | Correction | Où |
| --- | --- | --- | --- |
| 1 | Au téléphone, des cartes plus larges que l'écran faisaient défiler la page de côté (fiche zone : 708 px, fiche contact : 403 px, formation : 394 px). Une grille sans colonne de base prenait la largeur de son contenu | `grid-cols-1` ajouté à 37 grilles de 29 fichiers | `FicheZone`, `FicheContact`, `Formation`, `FeuilleMenu` et d'autres |
| 2 | Carte du secteur : le fond blanc de Leaflet gardait l'attribution à 2,1:1 en sombre, et les boutons de zoom faisaient 30 px | Attribution aux couleurs du thème, boutons de 44 px | `index.css` (`.carte-secteur`) |
| 3 | Onglets aux libellés courts (« Tous », « Bilan ») de 37 à 38 px de large | Largeur minimale de 44 px | `Onglets` |
| 4 | Mode terrain : champ du numéro de porte trop bas ; bulles de la carte de 40 px | 56 px et 44 px | `Terrain`, `CarteSecteur` |
| 5 | Liens de 20 px de haut dans la fiche vente (parties, « Commissions et frais »), la fiche campagne (zone) et la fiche annonce (contact) | Zone invisible de 44 px, sans changer la mise en page | `FicheTransaction`, `FicheCampagne`, `FicheAnnonce` |
| 6 | **Forêt** : les liens de texte (numéro, courriel, contact ou bien lié, adresse) étaient en vert anis sur crème (1,2:1) | Vert profond du thème (`accent-texte`) | `CLASSES_LIEN` (`coordonnees.ts`) |
| 7 | **Forêt** : texte foncé sur fond rouge à 2,9:1 (pastilles de la navigation, « En retard de 6 jours » de la carte « Maintenant », bouton « Danger ») | Nouvelle couleur `sur-danger` (blanc en clair, foncé en sombre), indépendante de l'accent | `couleurs.ts`, `index.css`, `Bouton`, `CarteMaintenant`, navigation |
| 8 | **Forêt sombre** : le gris des cartes « Prochaine action » passait à 3,9:1 sur la teinte douce | Le gris est calculé aussi contre la teinte douce ; test ajouté pour chaque paire de couleurs de Forêt | `couleurs.ts`, `themes.test.ts` |
| 9 | Sur ordinateur, la page **Zones** repoussait ses deux boutons sous le titre quand le sous-titre était long | Le bloc du titre cède la place aux actions (`flex-1`, largeur de départ 18 rem) | `EnTetePage` |
| 10 | `nouvelle-interface.md` annonçait 45 routes (le tableau en compte 44) et décrivait encore la colonne à familles repliables | Corrigé : menu à trois états, familles en grille de deux par deux, favoris, Réglages près du compte | `nouvelle-interface.md` |
| 11 | La page « Composants » décrivait l'ancien menu repliable | Bloc « Navigation » refait : les trois états, la grille, un bouton qui change la taille de la colonne | `ExemplesNavigation`, `Composants` |
| 12 | Aucun test ne vérifiait le tableau des anciennes adresses lui-même | `redirections-plan.test.ts` : 49 tests | `src/lib` |

Chaque calcul ajouté a ses tests ; aucune migration.

## 10. Nettoyage

Le code mort a été cherché avec un outil de détection des fichiers jamais importés (`knip`), puis vérifié à la main : la page Plus, le hub Prospection, `ConsignerEchange`, `CompteRenduExpress`, `BoucleRelance` et le curseur de la fenêtre Consigner avaient déjà disparu aux étapes précédentes. Retirés à cette étape :

- les composants remplacés : `OngletsFiche`, `ProfilFiche`, `FriseEtapes`, `LiensProjet` et `FichesRecentes` ;
- dans `frise-etapes.ts`, tout ce qui ne servait plus (il ne reste que `annonceFrise`), dans `fiche.ts` la grille `GRILLE_FICHE`, et leurs tests ;
- la démonstration de la frise dans la page « Composants ».

Gardés parce qu'ils servent aux tests ou à la construction : `faux-client.ts`, `chemin-base.ts`, `jeu-pilotage-essai.ts`. 86 exports restent sans appelant à l'extérieur de leur fichier (des constantes et des types partagés) ; ils ne pèsent rien et sont laissés tels quels.

Documents à jour : [design.md](design.md) (menu à trois états, composants retirés, règles) ; la page « Composants » ; [guide-utilisateur.md](guide-utilisateur.md) **réécrit pour la nouvelle navigation** (les trois rituels restent : le matin, après chaque échange, le vendredi) ; [nouvelle-interface.md](nouvelle-interface.md) (menu, nombre de routes) ; `CLAUDE.md` (liste des documents).

## 11. Ce qui reste, accepté ou à décider

| Sujet | État | Pourquoi |
| --- | --- | --- |
| **Aujourd'hui est un peu plus lent qu'à la recette v3** (0,17 s au lieu de 0,1 s en local ; 0,74 s au lieu de 0,55 s à 150 ms) | accepté | Tous les objectifs sont tenus ; l'écran lit plus de choses que lors de la recette v3. Une piste sans risque : regrouper les lectures en moins de vagues, hors de cette étape |
| `fiches_inactives` (appelée par Aujourd'hui pour le « tri à faire ») : 300 ms avec la compilation JIT de PostgreSQL, 14 ms sans, à 30 000 contacts. Le plan estime à tort un million de lignes à cause de la jointure latérale sur `contact_ventes` | à décider | À vérifier sur le projet de test Supabase (réglage `jit`, temps de la fonction). Si le problème s'y retrouve, une petite migration (filtrer et limiter les fiches **avant** de joindre leurs ventes) le règle ; elle n'a pas sa place dans une phase qui n'a aucune migration, et le projet réel exigerait votre accord. |
| Les lectures d'Aujourd'hui partent deux fois (la colonne de navigation relit ses pastilles pendant que la page charge) | à décider | Aucun effet visible, mais le double de travail pour la base. À regrouper si la base paraît sollicitée |
| Kanban des projets à la tablette en hauteur (820 px) : défile de côté | accepté | Cinq ou six colonnes ne tiennent pas ; voulu depuis la recette V1 ; la page elle-même ne défile pas |
| Feuille « Menu » du téléphone et fenêtre « Nouveau contact » (téléphone, tablette) : elles défilent | accepté | Vingt et une entrées, ou un formulaire avec la prochaine action proposée, ne tiennent pas en 844 px ; la page derrière reste fixe. « Consigner » ne défile pas, c'est la règle 3 |
| Tablette en hauteur : les quatre actions de la fiche contact et de la fiche bien, et le sélecteur de période du tableau de bord, passent sous le titre | accepté | Une ligne de 772 px n'en porte pas quatre ; il reste un seul bouton plein |
| 26 cibles tactiles sous 44 px (liens de la carte, noms dans les tableaux, puces de la semaine à la tablette, liens étroits du fil d'Ariane et de la page Sources) | accepté | L'attribution de Leaflet est une obligation de licence ; les lignes de tableau et de pipeline se touchent entières ; les autres ont 44 px de haut |
| Aujourd'hui, Ventes, fiche campagne, Réglages sans bouton plein dans l'en-tête | accepté | Section 4, règle 4 : rien à créer ou à enregistrer à cet endroit |
| 17 lignes de l'inventaire lues dans le code seulement (« C » de la section 2) | accepté | L'état demandé n'a pas pu être provoqué ; elles sont dans votre liste d'essais |
| Nouveautés des maquettes non construites (importer des contacts, historique des tris, écarter un bien correspondant, filtres des projets) | accepté | Décision de la phase H, notée dans [avancement-design.md](avancement-design.md) ; hors du périmètre de la refonte |

## 12. À vérifier vous-même

Sur le site publié, avec le projet réel (après fusion de la pull request) :

1. **Une journée type, sur téléphone** : Aujourd'hui ; appeler une relance (le téléphone compose, puis le compte rendu s'ouvre), puis taper une phrase juste après l'appel ; consigner, reporter une tâche avec l'horloge et « Annuler » ; ouvrir une fiche ; créer un contact avec le « + » ; consigner une visite depuis la fiche d'un bien.
2. **Le vendredi** : faire la revue complète (les cinq étapes, « Tout reporter à lundi » aux retards, la case de rappel, les revues passées), puis le tableau de bord (chaque chiffre ouvre ses dossiers).
3. **Trois anciens favoris** : ouvrir `#/plus/tableau-de-bord`, `#/plus/prospection/campagnes` et `#/plus/reglages` (ou ceux que vous aviez enregistrés) : chacun doit mener à la nouvelle page.
4. **Les trois états du menu** (ordinateur) : ouvert, réduit, minimum ; la grille des quatre familles ; les favoris ; Réglages par le bouton à curseurs près de votre nom.
5. **Ce que la recette n'a pas pu voir** : un rendez-vous ajouté à l'agenda du téléphone (« Ajouter à mon agenda », puis l'abonnement de Réglages, Agenda du téléphone) ; le fichier d'export JSON (Réglages, Données et sauvegarde) ; les photos d'un bien ; le glisser d'une carte d'un pipeline à l'autre.
6. **Le thème Forêt** (Réglages, Apparence), en clair et en sombre, le soir sur le téléphone.
7. **Les états rares**, si vous les croisez : le bandeau « Connexion perdue » (mettre le téléphone en mode avion), la fermeture d'un compte rendu avec le brouillon gardé, l'écran d'une session expirée.

## 13. Étape suivante

**4.7 : recette finale et migration d'hébergement** peut commencer. Elle vérifiera la nouvelle interface sur le projet réel, avec vos essais ci-dessus, et décidera de ce qui reste en section 11 (en particulier la mesure de `fiches_inactives` sur Supabase).
