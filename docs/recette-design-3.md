# ImmoCRM — Vérification de la phase G (corrections de design n° 3)

Vérification faite le 11 décembre 2026, à la fin de l'étape G.7, comme la recette de l'interface D.8 ([recette-interface-v3.md](recette-interface-v3.md)). Elle porte sur les 16 propositions de la [revue de design n° 3](revue-design-3.md) et sur les règles d'interface 13 à 17.

## En bref

- Les **16 propositions** sont faites ; trois ont été **adaptées** en chemin (3, 7 et 15, détail plus bas et dans la revue).
- Les **règles 13 à 17** sont respectées sur tous les écrans parcourus.
- **Mesures** sur 18 écrans × 3 tailles × 2 thèmes, soit 108 pages : aucun défilement de côté, aucun texte sous le contraste requis, aucune cible sous 44 px, aucune erreur dans la console. Quatre cibles trop petites ont été corrigées en chemin.
- Aucune migration.

## Comment la vérification a été faite

Comme pour la revue n° 3 et la recette D.8 : **une base PostgreSQL 16 montée dans l'environnement de travail**, avec les 34 migrations du dépôt appliquées telles quelles (règles d'accès par ligne comprises), servie par PostgREST (le moteur de Supabase) et une connexion simulée. Le site construit a été parcouru par un navigateur automatisé (Chromium, Playwright) ; aucune requête ne partait vers Supabase.

La base a été remplie par Réglages → **« Simuler une activité »** : 48 contacts, 20 biens, 4 mandats (3 en cours), 1 vente au compromis, 95 tâches, toutes fictives. Pour l'index des lettres, 600 contacts fictifs de plus ont été ajoutés le temps de l'essai, puis retirés.

Tailles : **téléphone 390 × 844** (tactile), **tablette 820 × 1180** (tactile), **ordinateur 1440 × 900** ; chacune en **clair et en sombre**. Écrans : Aujourd'hui, Contacts, Biens, Mandats, Pipelines, Tâches, Plus, Réglages, Automatisations, Journal, fiches Contact, Bien, Mandat, Vente, projet de vente, projet d'achat, compte rendu au vendeur, page « Composants de l'interface ».

## Les 16 propositions

| N° | Proposition | Étape | État | Vérifié |
| --- | --- | --- | --- | --- |
| 1 | Fiche mandat : le titre tient sur une ligne | G.1 | fait | « 80 avenue du Test » en titre, « Mandat exclusif · fin le 27 janv. » au-dessus, « N° … · Noa Brouillon · 315 000 € » dessous ; boutons sous le titre au téléphone ; tuiles « Restent 47 j », « Visites 1 », « Compte rendu » |
| 2 | Le compte rendu dû se voit sur le mandat | G.1 | fait | Carte ambre « à envoyer aujourd'hui » sous l'en-tête (période, visites, demandes), « Préparer le compte rendu » en bleu et « Reporter » ; tuile « 0 · dû » en ambre ; bouton d'en-tête blanc |
| 3 | Vente : chaque échéance une fois, un bouton qui dit quand | G.3 | adapté | Un seul « Échéancier », délais en pastille ; « Financement possible le 19 déc. » en gris, non cliquable, avec la phrase de rétractation ; titre par l'adresse, parties dessous. Adapté : un délai qui finit un week-end ou un jour férié est prorogé |
| 4 | Aujourd'hui : les nouvelles demandes ne sont plus au cinquième écran | G.4 | fait | « 2 nouvelles demandes » en premier compteur ; bloc juste après « Maintenant », ancienneté en rouge, « Appeler » ; visible dès le premier écran au téléphone |
| 5 | Le mandat apparaît sur la fiche du bien | G.2 | fait | Carte « Mandat exclusif » (numéro, fin, « Restent 47 j », « Mise en vente 0 sur 6 », compte rendu « Aujourd'hui · Préparer », « Ouvrir le mandat ») ; sous la prochaine tâche au téléphone |
| 6 | Aujourd'hui sur ordinateur : deux colonnes | G.4 | fait | À 1440 px : la journée à gauche, demandes et alertes à droite ; les alertes urgentes se voient sans défiler |
| 7 | Alertes : l'urgent d'abord, la sauvegarde à part | G.4 | adapté | « 2 urgentes » en rouge et « 7 à surveiller » en gris ; même nombre que la pastille de la navigation ; gestes écrits sur ordinateur ; export en pied de page. Adapté : la tablette garde, comme le téléphone, les ronds avec leur nom lu |
| 8 | Mandats : sortis de « Plus », délais lisibles | G.2 | fait | Vue « Mandats » de la page Biens ; « Restent 47 j » entier en pastille ; « Compte rendu auj. » en ambre, « Mise en vente 0/6 », « Sous compromis » |
| 9 | Automatisations : une règle par ligne | G.5 | fait | Nom, « quand → alors », interrupteur ; barre d'enregistrement en bas à la première modification |
| 10 | La température n'est plus rouge | G.6 | fait | Jauge de trois barres en encre et le mot, dans la liste, les fiches et les cartes de pipeline |
| 11 | Historique : l'adresse n'est plus répétée | G.6 | fait | « Liés à 3 rue de l'Exemple, 00000 Villefictive, sauf mention. » une fois sous le titre |
| 12 | Les symboles ⚡ et ↻ ont leur mot | G.6 | fait | « Auto · Mise en vente », « Tous les mois » dans la ligne de détail, avec la bulle d'origine |
| 13 | Checklist : la case ronde des tâches | G.1 | fait | Cases rondes, lignes par échéance, « dans 3 j » en ambre |
| 14 | Compte rendu au vendeur au téléphone | G.5 | fait | Loupe à droite du titre, texte entier dans un champ qui grandit, barre du bas « SMS · Courriel · Autre », « Copier », « Ouvrir dans Messages » |
| 15 | Contacts : des repères de A à Z | G.7 | adapté | Lettres collées en haut en défilant ; index à droite au téléphone et à la tablette, au toucher et au glisser, lettre en grand sous le doigt ; « Z » touché avec 648 contacts : la suite lue d'un coup (une requête), puis la page y descend ; avec une recherche ou un filtre, pas de lettres. Adapté : voir plus bas |
| 16 | Chargement : des silhouettes | G.7 | fait | Mandat ouvert depuis la liste avec 3 s par requête : « 80 avenue du Test » tout de suite, silhouettes (en-tête, trois tuiles, deux cartes), lu « Chargement… » ; pulsation absente quand l'appareil demande moins de mouvement ; adresse collée : « Mandat » |

**Proposition 15, adaptée.** Les lettres de l'index ont chacune une part de la hauteur, 44 px au plus : avec beaucoup de lettres sur un petit écran, une lettre fait moins de 44 px de haut (31 px pour 26 lettres à la tablette). La colonne entière, de 44 px de large, répond au doigt et suit le glisser : c'est elle la cible, comme l'index d'un répertoire de téléphone. Pour connaître les lettres pas encore lues, la page fait une petite requête comptée par lettre (26 au plus, une fois par visite) ; une liste déjà toute lue n'en fait aucune. La liste laisse 28 px à droite au téléphone pour que l'index ne cache pas la température.

## Les règles 13 à 17

| Règle | Vérifié |
| --- | --- |
| 13. Un titre se lit en mots | Fiches Mandat, Vente et Bien titrées par l'adresse, numéro et montant dessous ; pendant le chargement, le titre transmis est déjà l'adresse ou le nom |
| 14. Pas de bouton principal pour un geste refusé | « Financement possible le 19 déc. » non cliquable tant que la rétractation court |
| 15. Une échéance due se voit là où on la traite | Compte rendu dû : carte sur le mandat, ligne de la liste des mandats, carte Mandat de la fiche Bien, tâche sur Aujourd'hui ; chaque fois avec « Préparer » |
| 16. Une couleur, un sens | Température en encre ; rouge pour les retards (relances, demandes de plus d'une heure, alertes urgentes), ambre pour les échéances proches (compte rendu, délais à 15 j) |
| 17. Un symbole a toujours son mot | Éclair et boucle avec leur texte ; gestes ronds des alertes avec un nom lu ; lettres de l'index lues « Aller aux noms en M » |

## Mesures

| Mesure | Comment | Résultat |
| --- | --- | --- |
| Défilement de côté | Largeur du document et de la zone de page comparée à l'écran | Aucun |
| Contrastes | Couleur de chaque texte affiché comparée à son fond réel (calques, transparences et opacités compris) : 4,5:1, ou 3:1 pour un grand texte | Aucun texte sous le seuil, dans les deux thèmes. Les textes révélés au survol (« Copier », reports rapides) sont transparents au repos et ne comptent pas |
| Cibles tactiles | Hauteur et largeur de chaque bouton, lien, onglet, case et champ, zones invisibles (`::before`, `::after`) comprises | Aucune sous 44 px après correction (voir l'exception de l'index, plus haut) |
| Erreurs | Console du navigateur et réponses en erreur | Aucune |

## Écarts corrigés

| N° | Écart | Correction | Où |
| --- | --- | --- | --- |
| 1 | Le mot de l'éclair et de la boucle (« Auto · Mise en vente ») : 20 px de haut | Zone invisible de 44 px autour du mot | `MarqueTache` |
| 2 | « Préparer » de la carte Mandat (fiche Bien) : 41 px | Zone des liens de texte portée de 3 à 3,5 en haut et en bas (plus de 44 px pour un texte de 17 px) | `CLASSES_LIEN` |
| 3 | Noms des notaires de la vente : 20 px | Le lien prend la classe commune des liens de texte | `FicheTransaction` |
| 4 | Adresse d'un bien à proposer (Aujourd'hui) : 20 px | Zone invisible de 44 px | `BiensAProposer` |

## Remarques

- Le texte du compte rendu au vendeur affiche « {signature} » tant que le nom à afficher n'est pas renseigné dans Réglages (comportement de la version 2, hors de la revue n° 3) : à renseigner une fois sur le projet réel.
- Les vérifications au toucher réel (téléphone, tablette) restent à faire par vous : voir « À tester » dans `docs/avancement.md`.
