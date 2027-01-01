# ImmoCRM — Consignes du projet

Ce fichier est lu par Claude Code au début de chaque session. Il résume ce qu'il faut savoir pour travailler sur le dépôt. Il est écrit pour rester compréhensible sans être développeur.

## Le projet en deux phrases

ImmoCRM est le CRM personnel d'un mandataire immobilier : un seul utilisateur, sur téléphone, tablette et ordinateur. Il répond chaque matin à la question « qui dois-je contacter aujourd'hui, et pourquoi ? ».

Documents de référence :

- [docs/cadrage.md](docs/cadrage.md) — ce que l'outil doit faire (référence fonctionnelle).
- [docs/plan-developpement.md](docs/plan-developpement.md) — les 73 étapes de construction et leurs prompts (dont la phase D, l'interface version 3, et les phases E et F, les corrections de design, livrées avant la version 2 ; puis la phase G, les corrections de design n° 3, terminée avant la version 3).
- [docs/avancement.md](docs/avancement.md) — où en est le projet, étape par étape.
- [docs/plan-developpement-design.md](docs/plan-developpement-design.md) — la nouvelle interface (phase H, étapes H.0 à H.19) : inventaire des fonctionnalités, écran cible de chacune et prompts, d'après les maquettes « ImmoCRM, nouvelles maquettes ».
- [docs/avancement-design.md](docs/avancement-design.md) — où en est la phase H, étape par étape.
- [docs/nouvelle-interface.md](docs/nouvelle-interface.md) — la référence de la phase H : les règles, l'inventaire complet (fonctionnalité actuelle → écran cible → étape), le plan des adresses et leurs redirections, l'adaptation au téléphone et à la tablette, les nouveautés des maquettes non construites.
- [docs/plan-developpement-zones.md](docs/plan-developpement-zones.md) — la prospection par zones dessinées (phase I, étapes I.0 à I.7) : principes, décisions, inventaire et prompts de chaque étape.
- [docs/zones-dessinees.md](docs/zones-dessinees.md) — la référence de la phase I (deux types de zone seulement, `rue` et `zone`, depuis la migration 0050) : les règles, l'inventaire complet, le modèle de données (contour, `zone_biens`, règle des bords), les écrans cibles, le téléphone et la tablette, ce qu'on ne construit pas et les sources de données de la couche des découpages.
- [docs/carte-deux-onglets.md](docs/carte-deux-onglets.md) — la page « Carte du secteur » en deux onglets (Prospection ; Données et statistiques) : ce que fait chaque onglet, où est le code, comment ajouter une couche, et la proposition pour les parcelles cadastrales.
- [docs/avancement-zones.md](docs/avancement-zones.md) — où en est la phase I, étape par étape.
- [docs/plan-developpement-historique.md](docs/plan-developpement-historique.md) — l'historique et les listes de propositions (phase J, étapes J.0 à J.12) : décisions, étapes et prompts.
- [docs/inventaire-historique.md](docs/inventaire-historique.md) — l'inventaire de la phase J : les 57 endroits du CRM où garder un historique, avec l'existant et l'évolution, et les listes ajoutées au lot.
- [docs/historique.md](docs/historique.md) — la référence de la phase J : les règles, les 57 lignes et leurs étapes, les tables et colonnes suivies, le modèle de la table `historique`, ce qu'on n'enregistre pas, les écarts relevés et les décisions à confirmer.
- [docs/avancement-historique.md](docs/avancement-historique.md) — où en est la phase J, étape par étape.
- [docs/recette-historique.md](docs/recette-historique.md) — la recette de l'historique (étape J.12, version 4.3.0) : les 57 lignes et les trois listes, le dossier fictif, la vie privée, la sécurité et la restauration, la non-régression, les mesures et la place sur trois ans, ce qui reste à décider et la liste à dérouler au téléphone.
- [docs/maquettes/README.md](docs/maquettes/README.md) — les maquettes « ImmoCRM, nouvelles maquettes » copiées dans le dépôt (53 écrans, variantes Forêt) : la liste des écrans et le texte visible de chacun, lisibles sans ouvrir l'artefact.
- [docs/design.md](docs/design.md) — les composants d'interface disponibles, à réutiliser dans chaque écran.
- [docs/revue-design.md](docs/revue-design.md) — la revue de design du 23/11/2026 : ses 19 corrections (phase E) et les règles d'interface 1 à 8 qui en découlent.
- [docs/revue-design-2.md](docs/revue-design-2.md) — la revue de design n° 2 du 24/11/2026 : ses 16 propositions (phase F) et les règles d'interface 9 à 12.
- [docs/revue-design-3.md](docs/revue-design-3.md) — la revue de design n° 3 du 11/12/2026 : ses 16 propositions sur les écrans de la version 2 (phase G) et les règles d'interface 13 à 17.
- [docs/donnees.md](docs/donnees.md) — les conventions des tables, la couche d'accès aux données, les données fictives et le test de sécurité.
- [docs/sauvegarde.md](docs/sauvegarde.md) — l'export, la sauvegarde automatique chiffrée et la restauration, pas à pas.
- [docs/guide-utilisateur.md](docs/guide-utilisateur.md) — les trois rituels (matin, après chaque échange, vendredi), en une page.
- [docs/recette-v1.md](docs/recette-v1.md) — la recette de la version 1 : ce qui est fait, les vérifications, le scénario d'une journée type.
- [docs/recette-interface-v3.md](docs/recette-interface-v3.md) — la recette de l'interface version 3 (étape D.8) : les phases D, E et F vérifiées, les douze règles, les mesures et les écarts corrigés.
- [docs/recette-v4.md](docs/recette-v4.md) — la recette finale (étape 4.7, version 4.2.0).
- [docs/couverture-cadrage.md](docs/couverture-cadrage.md) — chaque ligne du cadrage et l'écran qui y répond.
- [docs/migration-hebergeur.md](docs/migration-hebergeur.md) — passer de GitHub Pages à un hébergeur web, et quand payer Supabase.
- [docs/recette-v2.md](docs/recette-v2.md) — la recette de la version 2 : mandats, ventes, automatisations, le dossier complet déroulé, la sécurité et le scénario manuel.
- [docs/recette-design-3.md](docs/recette-design-3.md) — la vérification de la phase G (étape G.7) : les 16 propositions de la revue n° 3 et les règles 13 à 17, les mesures et les écarts corrigés.
- [docs/recette-nouvelle-interface.md](docs/recette-nouvelle-interface.md) — la recette de la nouvelle interface (étape H.19, version 4.0.0) : les 131 lignes de l'inventaire, les cinq règles, les anciennes adresses, les parcours aux trois tailles et en Forêt, les mesures avec 30 000 contacts et les écarts corrigés.
- [docs/recette-zones-dessinees.md](docs/recette-zones-dessinees.md) — la recette des zones dessinées (étape I.7, version 4.1.0) : l'inventaire de la phase I, la non-régression, la cohérence des chiffres, la couche des découpages, les mesures avec 30 000 biens et 50 zones, la sécurité, et ce qui reste à vérifier à l'écran.

## Les trois règles du dépôt public

Le dépôt GitHub est public : tout ce qui y entre est visible par tous, pour toujours.

1. **Aucune donnée réelle de client.** Ni dans le code, ni dans un fichier d'exemple, ni dans une capture d'écran, ni dans un message de commit ou une pull request.
2. **Aucune clé d'administration Supabase** (clé `service_role`) dans le dépôt. Elle ne doit jamais être demandée ni collée dans une conversation. Les secrets vivent dans les réglages de GitHub ou de Supabase.
3. **Des données fictives pour les tests**, clairement fausses (noms, adresses et téléphones inventés).

**Seule la clé publique de Supabase est utilisée dans le code** (clé `anon` ou `publishable`). Elle est visible par tous dans le site publié, c'est normal : **la sécurité repose sur les règles d'accès par ligne** de chaque table, jamais sur le secret d'une clé ni sur un contrôle fait dans le navigateur. Une table sans règle d'accès est une faille.

L'adresse et la clé publique ne sont pas écrites dans le code : elles viennent des variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_CLE_PUBLIQUE` (fichier `.env.local` en développement pour le projet de test, variables du dépôt GitHub à la publication pour le projet réel ; modèle dans `.env.example`).

Les fichiers `.env` ne sont jamais suivis par git (voir `.gitignore`), à l'exception du modèle `.env.example`, qui ne contient aucune valeur.

## Choix techniques

Fixés par le plan de développement. Ne pas les changer sans accord explicite.

| Brique | Choix | Raison |
| --- | --- | --- |
| Application | React, TypeScript, Vite | Standard, produit un site statique |
| Interface | Tailwind CSS, composants maison simples | Trois tailles d'écran sans dépendance lourde |
| Navigation | Routage par ancre (`HashRouter`, adresses en `#/contacts`) | Fonctionne sur GitHub Pages sans configuration serveur |
| Données | Supabase (`supabase-js`), règles d'accès par ligne sur chaque table | La sécurité est portée par la base, pas par le site |
| Environnements | Deux projets Supabase : test (données fictives) et réel | Tester sans toucher aux vraies fiches |
| Connexion | Courriel et mot de passe (Supabase Auth), un seul compte, aucune inscription | Sans session, seul l'écran de connexion s'affiche |
| Tests | Vitest pour la logique, vérifications manuelles pour l'interface | Proportionné à un outil personnel |
| Déploiement | GitHub Actions vers GitHub Pages à chaque fusion dans `main` | Automatique, gratuit |
| Sauvegardes | Workflow GitHub Actions hebdomadaire, chiffré par 7-Zip avec une phrase secrète ; export JSON dans Réglages | L'offre gratuite de Supabase ne sauvegarde rien ; le dépôt est public |

Principes qui en découlent :

- **Pas de serveur.** Tout le code s'exécute dans le navigateur ; il est lisible par tous.
- **Mobile d'abord.** Chaque écran est conçu pour le téléphone, puis adapté à la tablette et à l'ordinateur.
- **Peu de dépendances.** Avant d'ajouter une bibliothèque, vérifier qu'un composant maison simple ne suffit pas.
- **Périmètre.** Ne rien construire de ce que le cadrage exclut : rédaction des mandats et compromis, diffusion des annonces, signature électronique, facturation, location et gestion.

## Commandes

| Commande | Effet |
| --- | --- |
| `npm install` | Installe les dépendances (à faire une fois, après avoir récupéré le dépôt) |
| `npm run dev` | Lance le site en local, avec rechargement automatique |
| `npm run lint` | Vérifie la qualité du code (ESLint) et sa mise en forme (Prettier) |
| `npm run test` | Lance les tests automatiques (Vitest) |
| `npm run build` | Vérifie les types puis construit le site dans `dist/`, pour le chemin `/ImmoCRM/` de GitHub Pages (`BASE_PATH=/ npm run build` pour un autre chemin) |
| `npm run preview` | Montre en local le site construit, tel qu'il sera publié |
| `npm run format` | Remet en forme le code automatiquement |

## Organisation des dossiers

| Dossier | Contenu |
| --- | --- |
| `src/pages` | Une page par écran de l'application |
| `src/components` | Composants d'interface réutilisables, sans logique métier |
| `src/lib` | Outils transverses : accès aux données (`supabase.ts`), dates, formatage |
| `src/features/<domaine>` | Tout ce qui est propre à un domaine métier (`contacts`, `biens`, `taches`…) |
| `supabase/migrations` | Fichiers SQL numérotés, appliqués par Claude Code via le connecteur Supabase |
| `supabase/tests` | Test de sécurité à lancer dans Supabase après chaque migration |
| `supabase/sauvegarde` | Scripts de sauvegarde chiffrée, de restauration et de maintien en activité, lancés par GitHub Actions (guide : `docs/sauvegarde.md`) |
| `.claude/skills` | Procédures que Claude Code suit (par exemple pour agir sur Supabase) |
| `docs` | Cadrage, plan, avancement et guides |

## Conventions de code

- **Langue.** L'interface est entièrement en français, messages d'erreur compris, sans jargon. Les termes métier gardent leur nom français dans le code, sans accent (`contact`, `bien`, `tache`, `projetVendeur`). Les commentaires sont en français.
- **TypeScript strict.** Pas de `any` ; les cas « valeur absente » sont traités explicitement.
- **Composants.** Fonctions React, un composant par fichier, fichier en `PascalCase.tsx`. Les autres fichiers sont en `kebab-case.ts`.
- **Logique séparée de l'affichage.** Les calculs (dates, relances, scores, validations) sont des fonctions pures dans `src/lib` ou `src/features/<domaine>`, chacune accompagnée de tests.
- **Données.** Toute table suit `docs/donnees.md` ; tout accès passe par `src/lib/donnees.ts`, jamais par un appel direct à Supabase dans une page.
- **Tests.** Fichier `nom.test.ts` placé à côté du fichier testé. Toute règle métier calculée a son test.
- **Styles.** Classes Tailwind dans les composants ; pas de feuille de style séparée, sauf nécessité. Couleurs par leur nom (`bg-surface`, `text-encre`…), jamais en dur : voir `docs/design.md`.
- **Mise en forme.** Prettier décide (sans point-virgule, guillemets simples, 100 caractères). Ne pas en débattre : lancer `npm run format`.
- **Version.** Le numéro affiché par l'application vient de `package.json`.
- **Commits.** Messages en français, à l'impératif ou au présent, qui disent ce que le changement apporte.

## Procédure de fin d'étape

À appliquer à la fin de chaque étape du plan, dans cet ordre :

1. Lancer `npm run lint`, `npm run test` et `npm run build`. Les trois doivent passer sans erreur ; sinon, corriger avant d'aller plus loin.
2. Mettre à jour `docs/avancement.md` : état de l'étape, date, une ligne de notes. Pour une étape de la phase H (nouvelle interface), c'est `docs/avancement-design.md`, avec aussi le numéro de la pull request. Pour une étape de la phase I (zones dessinées), c'est `docs/avancement-zones.md`, avec aussi le numéro de la pull request. Pour une étape de la phase J (historique), c'est `docs/avancement-historique.md`, avec aussi le numéro de la pull request.
3. Faire un commit avec un message clair en français.
4. Pousser la branche de travail (`git push`).
5. Ouvrir une pull request vers `main`, qui résume ce qui a été fait.
6. Terminer la réponse par **la liste des vérifications que l'utilisateur doit faire lui-même** (la rubrique « À tester » de l'étape, plus toute action manuelle dans GitHub ou Supabase), en termes simples.

Rappel : une étape = une session = une pull request.

## Actions sur Supabase

Claude Code agit sur Supabase par le connecteur Supabase, en suivant la procédure de [.claude/skills/supabase/SKILL.md](.claude/skills/supabase/SKILL.md), à lire avant toute action.

- **Projet de test** : Claude Code applique lui-même les migrations et vérifie le résultat.
- **Projet réel** : Claude Code n'applique une migration qu'après un accord explicite de l'utilisateur, redonné à chaque fois, une fois l'étape validée sur le test. Il n'y lit jamais le contenu des fiches.
- Si le connecteur n'est pas disponible dans la session, l'utilisateur colle le SQL à la main dans l'éditeur SQL de Supabase.
