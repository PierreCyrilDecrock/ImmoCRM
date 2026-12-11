# ImmoCRM — Revue de design n° 3, du 11 décembre 2026

Troisième revue de l'interface, faite le jour de la livraison de la version 2 (2.0.0), avec le même regard de designer produit que les deux premières ([revue n° 1](revue-design.md), [revue n° 2](revue-design-2.md)). Elle porte d'abord sur ce que la version 2 a ajouté : mandats, ventes, checklists, automatisations, compte rendu au vendeur, alertes et nouveautés de l'écran Aujourd'hui. Elle a relevé **16 propositions**. La phase G du [plan de développement](plan-developpement.md) les réalise en sept étapes (G.1 à G.7), après la version 2 et avant la version 3.

Les captures « avant » et les maquettes « après » sont dans l'artefact « Revue d'interface ImmoCRM n° 3 » (privé). Si une session a besoin de les voir, collez-lui son lien. L'artefact se termine par le prompt à utiliser pour refaire ce type de revue.

## Comment la revue a été faite

Comme pour la recette de l'interface (D.8), l'application a tourné sur une vraie base PostgreSQL 16 locale, avec les 34 migrations du dépôt appliquées telles quelles, servie par PostgREST et une connexion simulée. Elle a été remplie par Réglages → « Simuler une activité » : 48 contacts, 20 biens, 17 projets de vente, 13 projets d'achat, 4 mandats, 1 vente au compromis, 95 tâches et 159 échanges, tous fictifs. Dix-neuf écrans ont été capturés au téléphone (390 px, tactile) et à l'ordinateur (1440 px), en clair et en sombre, ainsi que le menu de création, la saisie d'un échange et une fiche ouverte sur un réseau lent, puis relus un par un.

Deux écarts vus sur ces données ne sont pas retenus, car ils venaient de la simulation et non de l'application : un bien sous compromis dont le projet de vente montre encore « Signature de la promesse » pour aujourd'hui, et deux tâches de compte rendu au vendeur presque identiques sur la même fiche.

## Le diagnostic

Les phases E et F tiennent : les relances, l'agenda, les listes de contacts et de biens, les pipelines et les fiches Contact et Projet n'appellent pas de nouvelle correction. Les écrans de la version 2, eux, n'ont pas encore reçu ce soin. Leur matière est la plus précieuse de l'outil (un mandat qui expire, un délai de rétractation, une demande qui arrive), et c'est là que l'interface est la moins lisible, en trois familles :

- **Les échéances se cachent.** Le compte rendu au vendeur dû aujourd'hui s'écrit en gris en bas de la fiche du mandat ; une fiche Bien en mandat ne dit rien de son mandat ; les demandes reçues il y a deux heures arrivent au cinquième écran d'Aujourd'hui ; les mandats sont rangés dans « Plus ».
- **Les échéances se répètent ou se coupent.** La fin du délai de rétractation est écrite quatre fois sur la fiche de la vente ; « Finit dans 47 j… » est coupé dans la liste des mandats ; le titre de la fiche mandat se casse en cinq lignes au téléphone.
- **Des signes sans mot.** Un éclair et une boucle suivent certaines tâches, sans légende ; « Chaud » s'affiche dans le même rouge que les retards ; un bouton bleu propose une étape que la base refusera.

## Les règles qui en découlent

Elles prolongent les règles 1 à 8 de la [première revue](revue-design.md#les-règles-qui-en-découlent), les règles 9 à 12 de la [deuxième](revue-design-2.md#les-règles-qui-en-découlent) et [design.md](design.md), et valent pour tous les écrans à venir.

13. **Un titre se lit en mots.** L'adresse d'un bien ou le nom d'une personne d'abord ; un numéro de registre, une référence ou un montant viennent dessous.
14. **Un bouton principal ne propose pas un geste que la base refusera.** Quand une condition manque encore (un délai qui court), il devient un état qui dit quand le geste sera possible.
15. **Une échéance due se voit là où on la traite** : sur la fiche concernée, dans sa liste et sur l'accueil, avec le geste pour la traiter.
16. **Une couleur, un sens.** Le rouge dit un retard ou un risque, l'ambre une échéance proche ; jamais une température ni une priorité.
17. **Un symbole a toujours son mot.** Un dessin seul (éclair, boucle, horloge) s'accompagne d'un texte court ou d'un nom lu, et dit d'où il vient quand on le touche.

## Les 16 propositions

| N° | Proposition | Écran | Priorité | Étape |
| --- | --- | --- | --- | --- |
| 1 | Fiche mandat au téléphone : le titre tient sur une ligne | Fiche mandat | D'abord | G.1 |
| 2 | Le compte rendu dû aujourd'hui se voit sur le mandat | Fiche mandat | D'abord | G.1 |
| 3 | Vente : chaque échéance écrite une fois, un bouton qui dit quand (adapté) | Fiche de la vente | D'abord | G.3 |
| 4 | Aujourd'hui : les nouvelles demandes ne sont plus au cinquième écran | Aujourd'hui | D'abord | G.4 |
| 5 | Le mandat apparaît sur la fiche du bien | Fiche Bien | D'abord | G.2 |
| 6 | Aujourd'hui sur ordinateur : deux colonnes, rien sous le pli | Aujourd'hui, ordinateur | Important | G.4 |
| 7 | Alertes : l'urgent d'abord, la sauvegarde à part (adapté) | Aujourd'hui | Important | G.4 |
| 8 | Mandats : sortis de « Plus », délais lisibles en entier | Biens, Mandats | Important | G.2 |
| 9 | Automatisations : une règle par ligne, les réglages à la demande | Réglages | Important | G.5 |
| 10 | La température n'est plus rouge | Contacts, fiches | Important | G.6 |
| 11 | Historique : l'adresse n'est plus répétée sur chaque échange | Fiches Contact et Bien | Important | G.6 |
| 12 | Les symboles ⚡ et ↻ ont leur mot | Tâches, fiches, Aujourd'hui | Important | G.6 |
| 13 | Checklist de mise en vente : la case ronde des tâches | Fiche mandat | Finition | G.1 |
| 14 | Compte rendu au vendeur au téléphone : le texte entier, un geste à la fois | Compte rendu au vendeur | Finition | G.5 |
| 15 | Contacts : des repères de A à Z (adapté) | Contacts | Finition | G.7 |
| 16 | Chargement : des silhouettes plutôt qu'un rond qui tourne | Toutes les fiches | Finition | G.7 |

## État à la fin de la phase G

Les 16 propositions sont faites (étapes G.1 à G.7) et vérifiées ensemble le 11 décembre 2026 ([recette-design-3.md](recette-design-3.md)). Treize le sont telles que décrites ci-dessous ; trois ont été **adaptées** en chemin :

- **3 — Adapté.** La date à partir de laquelle le financement est possible proroge un délai de rétractation qui finit un week-end ou un jour férié, comme l'échéancier ; le déclencheur de la base, lui, ne le proroge pas.
- **7 — Adapté.** Les gestes des alertes gardent leurs ronds avec un nom lu au téléphone **et à la tablette** ; ils ne s'écrivent en entier que sur ordinateur.
- **15 — Adapté.** Les lettres de l'index se partagent la hauteur (44 px au plus chacune) : avec beaucoup de lettres, chacune fait moins de 44 px de haut, mais la colonne entière, de 44 px de large, répond au doigt et au glisser. Les lettres pas encore lues sont connues par une petite requête comptée par lettre (aucune quand la liste est toute lue). Les lettres s'affichent aussi pour les contacts archivés, dans l'ordre alphabétique ; pas dans la vue « Sans prochaine action », qui est un filtre.

### 1. Fiche mandat au téléphone : le titre tient sur une ligne

- **Constat.** Le titre de la fiche est le type et le numéro au registre (« Exclusif n° SIMUL-011-A269 »). Au téléphone, serré par trois boutons (« Compte rendu », Modifier, « … »), il se casse en cinq lignes (« Exclusif / n° / SIMUL- / 011- / A269 ») et repousse la fiche sous le pli. Les tuiles coupent aussi leurs libellés (« Jours / restants », « Comptes / rendus »). La liste des mandats, elle, titre déjà par l'adresse.
- **Décision.** L'adresse du bien en titre, sur deux lignes au plus. Dessous, en gris : « Mandat exclusif · fin le 27 janv. » au-dessus du titre (avec la pastille d'état), puis « N° SIMUL-011-A269 · Noa Brouillon · 315 000 € » sous le titre. Au téléphone, les boutons passent sous le titre, sur une ligne. Tuiles à libellés courts : « Restent 47 j », « Visites 1 », « Compte rendu » (voir 2). Sur ordinateur, les boutons restent à droite du titre.
- **Où.** `FicheMandat.tsx`, `Page` (en-tête), `regles-mandat.ts` pour le titre et le sous-titre (fonction pure testée).

### 2. Le compte rendu dû aujourd'hui se voit sur le mandat

- **Constat.** Le compte rendu au vendeur est dû le jour même, mais la fiche ne le dit qu'au dernier bloc, en gris : « Prochain compte rendu : 11 décembre 2026 ». La tuile « Comptes rendus 0 » est neutre. Seul le bouton bleu de l'en-tête y mène, sans dire qu'il est urgent.
- **Décision.** Quand un compte rendu est dû aujourd'hui ou en retard, une carte ambre monte sous l'en-tête : « Compte rendu au vendeur à envoyer aujourd'hui » (ou « en retard de 3 j », en rouge), avec ce que le texte reprendra (période, visites, demandes) et deux gestes, « Préparer le compte rendu » (bleu) et « Reporter ». La tuile passe en ambre (« 0 · dû »). Le bouton bleu de l'en-tête redevient blanc tant que la carte est là (règle 2). Le bloc du bas dit « Aujourd'hui », « Dans 4 jours » ou « En retard de 3 j » plutôt que la date seule. Sans échéance proche, rien ne change.
- **Où.** `FicheMandat.tsx`, `suivi-vendeur.ts` (état du compte rendu : à venir, dû, en retard ; testé).

### 3. Vente : chaque échéance écrite une fois, un bouton qui dit quand

- **Constat.** Sur la fiche de la vente, la fin du délai de rétractation de l'acquéreur (18 décembre) est écrite quatre fois : ligne « Prochaine échéance » de l'en-tête, « Chronologie du dossier », « Échéancier » et « Le dossier ». La signature de l'acte, trois fois. « Passer à Financement » est en bleu alors que la base refuse cette étape avant la fin du délai. Le titre (« Vente à 210 000 € ») ne nomme ni le bien ni les parties, et les liens « Projet de vente » et « Projet d'achat » sont sans nom. La frise compte l'ancienneté depuis la saisie de l'étape (« Compromis · 0 j ») : pour une vente, la date de signature parle mieux.
- **Décision.** Un seul bloc « Échéancier » réunit la chronologie et les échéances : étapes faites (rond vert, date), trait « Aujourd'hui », échéances à venir avec un délai relatif en pastille (« dans 7 j » en ambre sous 15 jours, gris au-delà ; rouge si dépassée), « Ajouter une condition suspensive » en bas. « Le dossier » ne garde que ce qui n'est pas une date (prix, honoraires, financement, notaires, notes). La ligne « Prochaine échéance » de l'en-tête disparaît. Dans la frise : « Compromis · signé le 8 déc. ». Tant que le délai court, le bouton devient un état gris non cliquable : « Financement possible le 19 déc. », avec dessous « L'acquéreur peut se rétracter jusqu'au 18 décembre inclus. » Titre : l'adresse du bien ; dessous, « Vente à 210 000 € » et « Camille Exemple, vendeur → Noa Fictif, acquéreur » ; les liens des projets portent le nom de la personne.
- **Où.** `FicheTransaction.tsx`, `ChronologieVente.tsx` et `EcheancierVente.tsx` (fusionnés), `changement-etape-transaction.tsx`, `regles-transaction.ts` et `echeancier.ts` (date à partir de laquelle l'étape suivante est possible, délais relatifs ; testés).

### 4. Aujourd'hui : les nouvelles demandes ne sont plus au cinquième écran

- **Constat.** Au téléphone, la page fait plus de quatre écrans. Le bloc « Nouveautés » (demandes de portail reçues il y a 2 h, biens à proposer) arrive en dernier, après les alertes, dont celle de la sauvegarde. Les compteurs du haut comptent rendez-vous, relances et tâches, mais ni les demandes ni les alertes.
- **Décision.** Les demandes entrantes forment un bloc « Nouvelles demandes » placé juste après la carte « Maintenant » (avant l'agenda), avec l'ancienneté en rouge au-delà d'une heure (« Reçue il y a 2 h ») et « Appeler ». « Biens à proposer » reste un bloc séparé, en bas, après les alertes. Les compteurs du haut ajoutent « 2 nouvelles demandes » (en bleu, en premier) et « 2 alertes » (le nombre d'alertes urgentes, voir 7), chacun menant à son bloc (règle 9). Un bloc vide ne s'affiche pas.
- **Où.** `Aujourdhui.tsx`, `CompteursJournee.tsx`, `LigneNouveaute.tsx`, `BiensAProposer.tsx`, `lecture-journee.ts` (compteurs, testés).

### 5. Le mandat apparaît sur la fiche du bien

- **Constat.** Un bien « En mandat » n'affiche rien de son mandat dans le profil : ni type, ni fin, ni avancement de la mise en vente. La carte du mandat est dans l'onglet « Acquéreurs ». Dans le bloc Propriétaires, le libellé « Quote-part », en bleu à côté du nom, ressemble à un lien.
- **Décision.** Une carte « Mandat » dans le profil, sous le prix et avant les propriétaires : « Mandat exclusif », « N° … · fin le 27 janv. » et les jours restants en pastille (ambre sous 30 jours, rouge échu) ; « Mise en vente : 0 sur 6 » ; « Compte rendu au vendeur » avec son état (voir 2) ; « Ouvrir le mandat › ». Au téléphone, la même carte s'affiche sous la prochaine tâche. Sans mandat actif, rien. La carte de l'onglet reste pour l'historique des mandats. « Quote-part » en gris, et seulement quand le bien a plusieurs propriétaires.
- **Où.** `FicheBien.tsx`, `CarteMandat.tsx` (variante de profil), `mandats-lies.ts`, `regles-mandat.ts`.

### 6. Aujourd'hui sur ordinateur : deux colonnes, rien sous le pli

- **Constat.** Sur un écran de 1440 px, tout tient dans une colonne de 730 px : la page fait 3 400 px de haut et la moitié droite reste vide sous « Choisir mes trois actions du jour ». Il faut défiler deux écrans pour voir une alerte.
- **Décision.** À partir de 1200 px de large, deux colonnes. À gauche, la journée qui se déroule : carte « Maintenant », agenda, « À rappeler ». À droite, ce qui arrive et ce qui menace : trois actions, nouvelles demandes, alertes, autres tâches, biens à proposer. Les compteurs du haut restent sur toute la largeur. L'ordre de lecture au clavier et pour les lecteurs d'écran suit l'ordre du téléphone. Téléphone et tablette ne changent pas (hormis la proposition 4).
- **Où.** `Aujourdhui.tsx`, `MiseEnPage` ou `Page` (largeur de la page), `BlocJournee.tsx`.

### 7. Alertes : l'urgent d'abord, la sauvegarde à part

- **Constat.** Le bloc mélange un vrai risque (projets laissés 24 jours), une date légale (fin de rétractation), un rappel technique (export) et une liste de contacts. Son compteur rouge « 10 » ne correspond pas à la pastille « 2 » de l'entrée Aujourd'hui (les alertes en retard). Les gestes sont des ronds sans texte (téléphone, horloge, calendrier) ou un bouton « Exporter ».
- **Décision.** L'en-tête du bloc dit deux nombres : « 2 urgentes » en rouge (le même calcul que la pastille de la navigation) et « 7 à surveiller » en gris. Les groupes urgents d'abord, puis « À surveiller ». Gestes nommés sur ordinateur (« Appeler », « Reporter », « Planifier ») ; au téléphone, les ronds gardent leur dessin, avec un nom lu et le texte dans la ligne dépliée. La sauvegarde sort du bloc : une ligne calme en pied de page (« Dernier export de vos données : il y a 3 jours · Exporter »), qui ne revient dans les alertes « à surveiller » qu'après 7 jours sans export (ou jamais, une fois la base utilisée depuis 7 jours).
- **Où.** `alertes.ts` (deux niveaux, compte commun avec `pastilleAlertes` ; testé), `LigneAlerte.tsx`, `Aujourdhui.tsx`, `reports-alertes.ts`, `App.tsx`.

### 8. Mandats : sortis de « Plus », délais lisibles en entier

- **Constat.** Les mandats, cœur de la version 2, sont au même rang que « Apparence » dans le menu « Plus ». Dans la liste, au téléphone, le délai qui sert à décider est coupé (« Fin le 27 janvier 2027 · Finit dans 47 j… ») et le nom du vendeur aussi ; rien ne dit qu'un compte rendu est dû ou que la mise en vente n'a pas commencé (règle 11).
- **Décision.** La page Biens reçoit deux vues, « Biens » et « Mandats » (commande segmentée, gardée dans l'adresse : `#/biens?vue=mandats`). La vue Mandats reprend la liste actuelle, la fin la plus proche d'abord, avec les onglets En cours et Terminés. Chaque ligne : l'adresse ; dessous, le type, le vendeur et le prix ; à droite, les jours restants en pastille, jamais coupés ; en troisième ligne, seulement ce qui demande un geste (« Compte rendu auj. » en ambre, « Mise en vente 0/6 », « Sous compromis »). `#/plus/mandats` mène à la nouvelle vue ; l'entrée du menu « Plus » reste, pour ceux qui l'y cherchent.
- **Où.** `Biens.tsx`, `Mandats.tsx` (liste réutilisée), `Plus.tsx`, `App.tsx` (adresses), `regles-mandat.ts` et `suivi-vendeur.ts` (ce qui demande un geste ; testé).

### 9. Automatisations : une règle par ligne, les réglages à la demande

- **Constat.** Chaque règle dit son état deux fois (pastille « Active » et case « Activer ») et ouvre tous ses champs, chacun suivi de « Conseillé : 30 jours. Actuel : 30 jours. », qui répète la valeur du champ. La page fait plus de 5 200 px au téléphone, avec un seul « Enregistrer les automatisations » tout en bas, et un second pour « Rythme des relances » : une modification faite en haut peut être perdue.
- **Décision.** Une ligne par règle : nom, « quand → alors » en une phrase courte, interrupteur à droite (nom lu « Activer … »). Toucher la ligne déplie ses délais. Sous un champ, rien quand la valeur est la valeur conseillée ; sinon « Modifié · conseillé 15 j », et une pastille « Modifié » sur la ligne repliée. Une barre collée en bas apparaît dès qu'une valeur change (« 1 réglage modifié · Annuler · Enregistrer », bleu seulement à ce moment-là, règle 2) et sert aussi au rythme des relances. Quitter la page avec une modification non enregistrée demande confirmation. « Revenir aux réglages conseillés » reste, en bas.
- **Où.** `Automatisations.tsx`, `regles.ts` (phrase « quand → alors », écart au conseil ; testé), un composant commun d'interrupteur s'il n'existe pas (`docs/design.md`).

### 10. La température n'est plus rouge

- **Constat.** « Chaud » s'affiche avec un point rouge, le même rouge que « relance en retard de 4 j » sur la même ligne : à droite le rouge dit « bonne nouvelle », à gauche « problème ». « Tiède » est en ambre, la couleur des avertissements.
- **Décision.** La température devient une petite jauge de trois barres, en encre, suivie du mot : trois barres pour Chaud (mot en gras), deux pour Tiède, une pour Froid, aucune pour Veille (mot seul, en gris). Partout où elle s'affiche : liste des contacts, en-tête des fiches, menu de choix, carte de pipeline. Le rouge et l'ambre restent réservés aux retards et aux échéances (règle 16). Le texte lu ne change pas.
- **Où.** `PuceTemperature.tsx`, `TemperatureContact.tsx`, `LigneContact.tsx`, page « Composants de l'interface ».

### 11. Historique : l'adresse n'est plus répétée sur chaque échange

- **Constat.** Sur la fiche d'un contact qui n'a qu'un bien, chaque carte de l'historique répète « 80 avenue du Test, 00000 Villefictive ». Sur la fiche du bien, chaque carte répète le nom du propriétaire. Une ligne sur trois de l'historique n'apprend rien.
- **Décision.** Une carte ne montre le bien (ou la personne) que s'il diffère de celui de la fiche ouverte, ou si la fiche en a plusieurs. Quand tous les échanges affichés portent sur le même bien (ou la même personne), une ligne grise sous le titre « Historique » le dit une fois : « Liés à 80 avenue du Test, sauf mention. » Le Journal (Plus) garde toutes ses lignes.
- **Où.** `HistoriqueParJour.tsx`, `historique.ts` (ce qu'une carte doit montrer selon la fiche ; testé), `SectionJournal.tsx`.

### 12. Les symboles ⚡ et ↻ ont leur mot

- **Constat.** Un éclair suit le titre des tâches créées par une automatisation, deux flèches en boucle celui des tâches récurrentes. Aucun texte, aucune légende ; l'éclair évoque plutôt « urgent ». La page Automatisations promet pourtant que « chaque tâche créée automatiquement porte le nom de la règle qui l'a créée ».
- **Décision.** Les dessins quittent le titre et passent dans la ligne de détail, avec leur mot : « ⚡ Auto · Mise en vente », « ↻ Tous les 15 jours ». Dans la fenêtre d'une tâche, une ligne dit « Créée par la règle « Checklist de mise en vente », au mandat signé le 27 octobre », avec un lien vers la page Automatisations. Partout où une tâche s'affiche : Tâches, Aujourd'hui, « À venir » et prochaine action des fiches.
- **Où.** `LigneTache.tsx`, `ligne-tache.ts` (ligne de détail ; testée), `FormulaireTache.tsx`, `regles.ts` (nom de la règle d'après la clé de la tâche).

### 13. Checklist de mise en vente : la case ronde des tâches

- **Constat.** Les lignes de la checklist sont aussi des tâches (« Diagnostics commandés » apparaît avec une case ronde dans Tâches et sur les fiches), mais sur la fiche du mandat elles ont une case carrée. Les échéances sont absolues et dans le désordre (14, 28, 18, 21, 18, 28 décembre). « L'annonce n'est pas prête : il manque la mention de votre statut d'agent commercial (Réglages). » : « Réglages » n'est pas un lien.
- **Décision.** La case ronde, comme partout (règle 5) ; cocher la ligne clôt la tâche, comme aujourd'hui. Lignes rangées par échéance, avec un délai relatif à droite (« dans 3 j », ambre sous 7 jours, rouge dépassé). Le manque se corrige d'un toucher : « L'ajouter » ouvre Réglages au bon champ. Les pièces du dossier de vente gardent leur case carrée : ce sont des documents reçus, pas des tâches.
- **Où.** `ChecklistMiseEnVente.tsx`, `AvancementMiseEnVente.tsx`, `regles-checklist.ts` (ordre et délais ; testés), `CaseTache.tsx`, `Reglages.tsx` (ancre du champ).

### 14. Compte rendu au vendeur au téléphone : le texte entier, un geste à la fois

- **Constat.** La loupe occupe seule une ligne sous le titre. Le texte est dans un champ de hauteur fixe qui défile à l'intérieur d'une page qui défile : la fin du message est coupée. Choix du canal, « Ouvrir dans Messages », « Copier le texte » et « Consigner l'envoi » s'empilent en quatre étages.
- **Décision.** La loupe à droite du titre, comme sur les autres pages. Un champ qui grandit avec le texte. Au téléphone, une barre collée en bas : canal (SMS, Courriel, Autre), « Copier », « Ouvrir dans Messages » (ou « Ouvrir dans Mail »). Au retour dans l'application après l'ouverture, la barre devient une question : « Message envoyé ? Consigner l'envoi » (bleu) ou « Pas encore ». « Ce que le texte reprend » reste dessous, replié au téléphone. Sur ordinateur, la disposition actuelle reste, sans la ligne de loupe.
- **Où.** `CompteRenduVendeur.tsx`, `ChampTexteLong.tsx` (hauteur automatique), `comptes-rendus.ts`.

### 15. Contacts : des repères de A à Z

- **Constat.** La liste est rangée par nom de famille, mais rien ne le montre : ni lettre, ni index. Avec 48 contacts il faut trois écrans de défilement ; avec quelques centaines, la recherche devient le seul chemin.
- **Décision.** Quand la liste est dans l'ordre alphabétique, une lettre au-dessus de chaque groupe (la première lettre du nom, sans accent ; « É » rangé sous « E »), collée en haut pendant le défilement. Au téléphone et à la tablette, sur le bord droit, l'index des lettres présentes, à toucher ou à glisser du pouce. Avec un autre tri ou un filtre, pas de lettres. La lecture par pages actuelle est conservée : toucher une lettre pas encore lue charge la suite jusqu'à elle.
- **Où.** `Contacts.tsx`, `liste-contacts.ts` (groupes par lettre ; testé), `Liste.tsx` ou `LigneListe.tsx`, `liste-paginee.ts`. Fait : `IndexLettres.tsx`, lecture dans `lecture-contacts.ts` (les crochets de l'ancien `liste-contacts.ts`, devenu pur).

### 16. Chargement : des silhouettes plutôt qu'un rond qui tourne

- **Constat.** Sur un réseau lent, une fiche affiche un titre générique (« Mandat », « Transaction », « Contact »), un rond qui tourne et « Chargement… », puis tout le contenu apparaît d'un coup et pousse la page.
- **Décision.** Le titre est repris de la ligne touchée (l'adresse, le nom), passé avec la navigation ; sans lui (adresse collée, rechargement), le titre générique reste. Les blocs prennent tout de suite leur place en silhouettes grises à la taille du contenu attendu (en-tête, tuiles, une carte de trois lignes), sans animation si l'appareil demande moins de mouvement. Le texte lu reste « Chargement… ».
- **Où.** `EtatChargement.tsx` (variante en silhouettes), `Page.tsx`, les quatre fiches et les fiches Mandat et Vente, `src/lib/navigation.ts` (titre passé avec la navigation).
