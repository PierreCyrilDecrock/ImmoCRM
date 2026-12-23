# ImmoCRM — Recette finale (version 4)

Faite le 23 décembre 2026 (étape 4.7). La version 4 porte le numéro **4.2.0**.

Ce document rend compte de la version 4, des vérifications finales et des défauts corrigés. La confrontation au cadrage, ligne par ligne, est dans [couverture-cadrage.md](couverture-cadrage.md) ; le changement d'hébergeur dans [migration-hebergeur.md](migration-hebergeur.md).

## 1. Ce que la version 4 devait contenir

| Point du cadrage | État | Où, ou pourquoi |
| --- | --- | --- |
| Notes vocales transcrites | annulé (13/12/2026) | Décision de l'utilisateur. On dicte avec le micro du clavier du téléphone |
| Résumé automatique d'une fiche avant un appel | annulé (13/12/2026) | Décision de l'utilisateur ; l'ébauche a été retirée sans fusion |
| Envois groupés ciblés | annulé (13/12/2026) | Décision de l'utilisateur |
| Suivi des commissions et des frais | fait | Mon activité → Commissions et frais (étape 4.4) |

Ajoutés au plan en version 4 : obligations personnelles (étape 4.5, Mon activité → Formation et échéances) et hygiène des données (étape 4.6, Mon activité → Fiches inactives, usage de Supabase dans Réglages). Le rappel du matin par courriel, prévu à l'étape 4.6, a été retiré le 13/12/2026 : l'application n'envoie aucun courriel.

## 2. Vérifications

L'application a tourné sur une copie locale de la base, construite avec les migrations du dépôt et remplie de données inventées, dans Chrome aux tailles téléphone, tablette et ordinateur, en clair et en sombre.

| Vérification | Résultat |
| --- | --- |
| Qualité du code et mise en forme (`npm run lint`) | sans erreur |
| Tests automatiques (`npm run test`) | tous réussis (2 256) |
| Construction du site (`npm run build`) | réussie |
| Dépendances (`npm audit`) | 0 alerte après mise à jour des outils de développement |
| Parcours des écrans | aucune erreur de l'application ; le fond de carte ne s'affichait pas, le service étant bloqué dans l'environnement de recette |

## 3. Défauts trouvés et corrigés

| N° | Défaut | Taille | Correction |
| --- | --- | --- | --- |
| 1 | Liste des zones illisible, les noms s'écrivant lettre par lettre | téléphone | La dernière action passe sous le nom, les chiffres sont nommés (« 8 biens · 0 mandat ») |
| 2 | Nom de la zone écrit à la verticale dans le tableau des campagnes | tablette, ordinateur | Colonnes rééquilibrées ; la miniature n'apparaît qu'à partir de 1280 px |
| 3 | Prix et « aujourd'hui » coupés dans le tableau des mandats | tablette | Marges et texte réduits (`serreTablette`) |
| 4 | Bouton « + » sous « Abandonner » pendant un tracé | téléphone | Le « + » est masqué pendant le tracé |
| 5 | Le mot « Fait » de « Ma journée » ne réagissait pas | toutes | Le mot et le rond sont cliquables |
| 6 | Double point dans « 28 tâches reportées au lun. 28 déc.. » | toutes | Un seul point final |
| 7 | Mots coupés au milieu dans la vue Semaine | tablette | Césure en français, texte un peu plus petit |

Au passage : le fichier d'avancement annonçait encore la nouvelle interface « à faire » et les zones « en cours » ; il est à jour.

## 4. Sécurité

| Point | Résultat |
| --- | --- |
| Règles d'accès par ligne | actives sur les 35 tables des projets de test et réel |
| Lecture et écriture par un inconnu ou un autre compte | refusées (`securite-acces.sql` et `securite-ecriture.sql`, sur la copie locale). Le test d'écriture n'a pas été relancé sur le projet de test hébergé pendant cette recette |
| Espaces de stockage | privés, réservés au propriétaire |
| Fonctions Supabase | une seule, `agenda`, protégée par un jeton secret |
| Historique complet du dépôt (381 commits, toutes branches) | aucune clé, aucun mot de passe, aucun fichier `.env`, export ou sauvegarde ; courriels et téléphones des fichiers fictifs |
| Base réelle | hébergée en Irlande (Union européenne) |

À connaître :

- **L'adresse de courriel de l'auteur des commits est visible** dans l'historique public du dépôt. Pour les commits à venir : GitHub → Settings → Emails → « Keep my email addresses private ». L'historique passé n'est pas réécrit.
- La **protection contre les mots de passe divulgués** est désactivée : Supabase la réserve aux offres payantes. Un mot de passe long et unique la remplace.
- Les deux autres remarques de Supabase sont voulues : une table interne sans règle, et la fonction de remise à zéro réservée au projet de test.
- L'historique des migrations du projet réel ne mentionne pas les migrations 0013 à 0015, collées à la main. Leurs effets sont en place (0015 confirmée par une requête le 23/12/2026).

## 5. Temps de saisie

Critère du cadrage : moins de 15 minutes par jour. **Non mesuré** : il faut le chronométrer sur une vraie journée. D'après les gestes comptés à l'étape 1.12 (6 à 9 touchers par compte rendu), une journée de 15 échanges à 30 à 45 secondes chacun demanderait 8 à 11 minutes. C'est un calcul, pas une mesure.

## 6. Ce qui reste

À vérifier par vous, sur vos appareils :

- sur l'iPhone : tracer une zone, créer une campagne, noter trois portes, ouvrir le bilan ;
- ajouter deux photos à un bien, les réordonner, en supprimer une ;
- créer un rendez-vous et le voir arriver dans l'agenda abonné du téléphone ;
- chronométrer la saisie d'une journée.

Non vérifiés ici : un vrai iPhone avec Safari, le fond de carte, l'envoi réel de photos, les gestes au doigt, le mode hors ligne.

Écarts au cadrage laissés en l'état : sauvegarde chaque semaine et non chaque jour ; lettre d'information de secteur non construite ; « déléguer une tâche » sans objet pour une personne seule. L'hébergement reste sur GitHub Pages : le guide de migration est écrit, rien n'est déplacé.
