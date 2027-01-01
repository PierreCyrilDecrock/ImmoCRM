# ImmoCRM — Données et sécurité

Ce document fixe le cadre dans lequel toutes les tables sont créées, et la façon dont l'application y accède. Il s'applique à chaque étape qui touche à la base.

## L'essentiel

- La base vit dans Supabase, en deux exemplaires : le projet **de test** (données fictives) et le projet **réel** (vraies fiches).
- Le site est public et son code lisible par tous : **la sécurité est portée par la base**. Chaque table n'accepte que les requêtes du propriétaire des lignes.
- Rien ne se supprime : une fiche s'**archive**. La suppression définitive est réservée aux demandes RGPD.

## Migrations

Toute modification de la base est un fichier SQL dans `supabase/migrations/`, numéroté sur quatre chiffres et nommé d'après ce qu'il apporte : `0001_fondations_reglages.sql`, `0002_contacts.sql`…

| Règle | Détail |
| --- | --- |
| Le fichier du dépôt est la référence | On n'applique jamais de SQL qui n'y figure pas. |
| Projet de test | Claude Code applique la migration lui-même, par le connecteur Supabase, puis vérifie le résultat. |
| Projet réel | Seulement après votre accord explicite, redonné pour chaque migration, une fois l'étape validée sur le test. |
| Un fichier appliqué ne change plus | Une correction est un nouveau fichier numéroté. |
| Même ordre partout | Le projet réel reçoit les mêmes fichiers, dans le même ordre que le test. |

La procédure pas à pas est dans `.claude/skills/supabase/SKILL.md`.

## Ce que toute table contient

| Colonne | Type | Rôle |
| --- | --- | --- |
| `id` | `uuid`, clé primaire, `gen_random_uuid()` par défaut | Identifiant de la ligne |
| `user_id` | `uuid`, obligatoire, `auth.uid()` par défaut, lié à `auth.users` | Propriétaire : le compte connecté au moment de la création |
| `created_at` | `timestamptz`, `now()` par défaut | Date de création |
| `updated_at` | `timestamptz`, `now()` par défaut | Date de dernière modification, tenue à jour par un déclencheur |
| `archived_at` | `timestamptz`, vide par défaut | Date d'archivage ; vide = fiche active |

L'application n'envoie jamais ces cinq colonnes : la base les remplit. `archived_at` ne change que par les fonctions `archiver` et `restaurer`.

Exceptions : une table qui n'a qu'une ligne par utilisateur (`reglages`, `agenda_flux`), ou par utilisateur et par jour (`priorites_du_jour`), et ne s'archive pas n'a pas de colonne `archived_at` ; les photos (`biens_photos`) non plus, car elles se suppriment vraiment pour libérer la place ; les tours d'une offre (`offres_tours`) non plus, car ils suivent leur offre. Une photo des chiffres (`photos_chiffres`) n'a ni `archived_at` ni `updated_at` : elle ne change jamais.

Nommage : tables et colonnes en français, sans accent, en minuscules avec des tirets bas (`projets_vendeurs`, `date_naissance`). Tables au pluriel. Les cinq colonnes communes gardent leur nom anglais, par habitude de l'outil.

## Sécurité de chaque table

Chaque migration qui crée une table fait ces quatre choses, sans exception :

1. **Active les règles d'accès par ligne** (`enable row level security`).
2. **Retire tous les droits** aux visiteurs sans session, puis ne donne au compte connecté que le nécessaire : lire, créer, modifier. Pas de droit de suppression.
3. **Écrit une règle par action** (lecture, création, modification), réservée aux comptes connectés, avec la condition `(select auth.uid()) = user_id` : chacun ne voit et ne touche que ses lignes.
4. **Branche le déclencheur** `maj_updated_at()` avant chaque modification.

Modèle à recopier (remplacer `exemples`) :

```sql
create table public.exemples (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
  -- … colonnes propres à la table
);

create index exemples_user_id_idx on public.exemples (user_id);

create trigger exemples_maj_updated_at
  before update on public.exemples
  for each row execute function public.maj_updated_at();

revoke all on table public.exemples from public, anon, authenticated;
grant select, insert, update on table public.exemples to authenticated;

alter table public.exemples enable row level security;

create policy exemples_lecture_proprietaire on public.exemples
  for select to authenticated using ((select auth.uid()) = user_id);
create policy exemples_creation_proprietaire on public.exemples
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy exemples_modification_proprietaire on public.exemples
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
```

Une table liée à une autre (un bien et son propriétaire) porte elle aussi son `user_id` et ses propres règles : on ne compte jamais sur la table voisine pour la protéger. Toute fonction SQL fixe son `search_path` (`set search_path = ''`).

Exception : la table `historique` est en **lecture seule**. Le compte connecté n'a que le droit de lire, avec une seule règle ; la base seule y écrit, par des déclencheurs. La table `photos_chiffres` se lit et se complète, sans droit de modification : une photo prise ne change plus.

## Archivage et suppression

- **Archiver** inscrit la date dans `archived_at`. La fiche disparaît des listes, reste consultable et peut être restaurée.
- **Supprimer définitivement** n'existe pas par défaut : aucune table ne donne le droit de suppression. Seule exception, pour le droit à l'effacement : la table `contacts` a un droit et une règle de suppression réservés au propriétaire (migration 0005), utilisés uniquement par la fonction `supprimer_contact_definitivement`, après une double confirmation dans l'application.

Seconde exception, pour la place : la table `biens_photos` (migration 0008) donne un droit de suppression au propriétaire, et n'autorise à modifier que le rang d'une photo.

Règle pour toute table liée aux contacts : sa clé étrangère vers `contacts` porte `on delete cascade`, pour que la suppression définitive d'une fiche emporte tout ce qui lui est lié sans donner de droit de suppression sur la table elle-même. Voir « Consentement et RGPD » plus bas.

## Accès depuis l'application

Toutes les pages passent par `src/lib/donnees.ts`. Aucune page n'appelle Supabase directement.

| Fonction | Effet |
| --- | --- |
| `lister(client, table, options)` | Lit les lignes ; écarte les archivées sauf `archives: 'avec'` ou `'seulement'` ; tri et limite facultatifs |
| `listerPage(client, table, options)` | Lit une page de lignes filtrées et triées par la base, avec le total si demandé : pour toute liste qui peut grossir. Filtres possibles : `egal`, `contient`, `comprend` (tableau), `parmi` (liste de valeurs), `min` et `max` (nombres ou dates `AAAA-MM-JJ`), `vide` (colonne sans valeur), `nonVide` (colonne renseignée) |
| `listerValeurs(client, table, colonne, options)` | Lit une seule colonne des lignes filtrées et triées (mêmes filtres que `listerPage`), au plus `limite` lignes (1 000 au plus) : une requête légère pour compter des valeurs sans lire des lignes entières (les nombres des pastilles « Appels 3 » de l'historique, quand le fil n'est pas déjà lu en entier) |
| `compter(client, table, options)` | Compte les lignes qui remplissent les conditions (mêmes filtres que `listerPage`), sans en lire aucune : une seule requête légère (pastille des tâches en retard) |
| `lire(client, table, id)` | Lit une ligne |
| `creer(client, table, valeurs)` | Crée une ligne et la renvoie complète |
| `creerPlusieurs(client, table, lignes)` | Crée plusieurs lignes en une seule requête et les renvoie (réservé aux lots fictifs, pour l'activité simulée) |
| `modifier(client, table, id, valeurs)` | Modifie une ligne et la renvoie à jour |
| `archiver` / `restaurer(client, table, id)` | Archive une ligne, ou annule l'archivage |
| `supprimer(client, table, id)` | Supprime une ligne pour de bon. Réservé aux photos (`biens_photos`) : voir « Photos des biens » |
| `enregistrerUnique(client, table, valeurs, colonne)` | Crée ou met à jour la ligne unique (réglages ; colonne, ou liste de colonnes : `['user_id', 'jour']` pour une ligne par jour) |
| `ajouterSiAbsentes(client, table, lignes, colonnes)` | Ajoute les lignes qui manquent ; celles qui existent déjà restent telles quelles. Réservé aux relevés pris en coulisse (`photos_chiffres`) : n'affiche pas « Enregistrement… » |
| `appeler(client, fonction, parametres)` | Appelle une fonction de la base (doublons, fusion, étiquettes, suppression définitive, clôture d'une tâche, remise à zéro du projet de test, boucle de relance, sortie d'un projet du pipeline, planification d'une visite) |

Chaque fonction renvoie soit `{ ok: true, donnees }`, soit `{ ok: false, erreur }`, sans jamais lever d'erreur. `erreur.message` est une phrase en français, affichable telle quelle ; `erreur.genre` permet à un écran de réagir (`reseau`, `session`, `droits`, `doublon`, `lien`, `invalide`, `introuvable`, `inconnue`). La traduction est dans `src/lib/erreurs-donnees.ts`.

Quand une fonction de la base refuse une action, elle l'explique : `raise exception 'Proposez au moins un bien avant de passer aux visites.' using errcode = '22023'` (ou `23514` pour une règle métier, `P0002` pour une ligne introuvable). Ce texte est affiché tel quel ; il doit donc être une phrase française complète, compréhensible sans jargon, **terminée par un point** (c'est ainsi que l'application le distingue des messages techniques de PostgreSQL, en anglais, qui ne sont jamais montrés). Un refus qui trahit un défaut de l'application plutôt qu'une erreur de saisie s'ajoute à `MESSAGES_INTERNES` : le message générique le remplace.

```ts
const resultat = await lister(exigerSupabase(), 'reglages', { limite: 1 })
if (!resultat.ok) notifier('erreur', resultat.erreur.message)
```

Une valeur choisie dans une liste fermée (type, rôle, source, température) est une colonne de texte, bornée par une contrainte dans la migration ; ses libellés français sont dans le code du domaine (`src/features/contacts/contacts.ts`). Un téléphone est enregistré au format international sans espace (`+33612345678`) et affiché à la française (`src/features/contacts/telephone.ts`).

**Écritures en cours.** `creer`, `creerPlusieurs`, `modifier`, `archiver`, `restaurer`, `supprimer`, `enregistrerUnique`, l'envoi et la suppression d'un fichier (`src/lib/stockage.ts`) et l'appel d'une fonction qui écrit tiennent un compteur, le temps de la requête (`pendantEcriture`). La colonne de navigation en tire « Enregistrement… » (`useEtatEnregistrement`, `src/lib/etat-enregistrement.ts`) ; la pastille des tâches en retard se recompte quand il retombe à zéro (`suivreEcritures`). Chaque fonction de la base est classée dans `FONCTIONS` (`ecrit: true` ou `false`) : TypeScript refuse de construire le site si une nouvelle fonction y manque.

Supabase renvoie au plus 1 000 lignes par lecture : `lister` ne va pas au-delà. Il est réservé aux petites tables. Une liste qui peut grossir (contacts, biens…) se lit avec `listerPage`, 50 lignes à la fois : l'application ne charge jamais toute une table.

### Recherche, doublons et fusion des contacts

La recherche est faite par la base, pas par le navigateur.

| Élément | Rôle |
| --- | --- |
| Colonne `recherche` | Tout le texte cherchable d'une fiche (nom, prénom, société, courriels, adresse), sans accent ni majuscule, suivi de chaque téléphone en chiffres seuls sous deux écritures : `0612345678` et `33612345678` |
| Colonne `nom_tri` | Nom de classement (« nom prénom » ou raison sociale), sans accent ni majuscule : c'est l'ordre de la liste |
| Colonne `fusionne_dans_id` | Sur une fiche fusionnée : la fiche qui a tout repris |
| Fonction `normaliser_recherche(texte)` | La mise en forme commune (minuscules, sans accent, tirets et apostrophes en espaces) |
| Fonction `etiquettes_contacts()` | Les étiquettes utilisées, pour le filtre |
| Fonction `doublons_contact(…)` | Les fiches au même téléphone, au même courriel ou au nom très proche |
| Fonction `fusionner_contacts(garde, absorbe, valeurs)` | Réunit deux fiches en une seule opération : tout réussit ou rien ne change |

Les colonnes `recherche` et `nom_tri` sont calculées par un déclencheur à chaque enregistrement : l'application ne les envoie jamais. Côté application, `src/lib/recherche.ts` applique la même mise en forme à ce qui est tapé et réunit les morceaux d'un téléphone (« 06 12 » devient `0612`, « +33 6 12 » devient `33612`) ; chaque mot tapé doit figurer dans la fiche. Les deux mises en forme (SQL et TypeScript) doivent rester identiques.

Ces fonctions s'exécutent avec les droits du compte connecté : les règles d'accès par ligne s'y appliquent comme ailleurs, et un visiteur sans session ne peut pas les appeler. Aucune fonction ne contourne ces règles.

Conséquence à connaître : avec les règles d'accès par ligne, la base ne peut pas s'appuyer sur un index pour une recherche « contient ». Elle lit les fiches du compte une à une (20 ms pour 30 000 fiches, mesures dans `docs/avancement.md`). Inutile donc de créer ce type d'index.

**Fusion.** Rien ne se perd : téléphones, courriels, rôles et étiquettes sont réunis ; là où les deux fiches se contredisent, l'utilisateur choisit et la valeur écartée est recopiée dans les notes ; la fiche absorbée est archivée telle quelle, avec un lien vers la fiche gardée. Les règles sont dans `src/features/contacts/fusion.ts`. Toute nouvelle table liée aux contacts doit ajouter, dans sa migration, le transfert de ses lignes à la fonction `fusionner_contacts` (c'est fait pour `appels_sans_accord`, `biens_proprietaires`, `taches`, `activites`, `projets_vendeurs` et `projets_acquereurs`) ; toute nouvelle colonne des contacts doit y être ajoutée aussi. Le consentement est réuni par prudence (`reunirConsentement`) : la réponse la plus récente sur l'accord l'emporte, un refus l'emporte si les dates ne départagent pas, une opposition notée sur l'une des fiches vaut pour la fiche réunie.

### Biens, propriétaires et historique des prix

Un bien est un logement, un local ou un terrain (table `biens`). Il a deux types, qui décident ensemble des champs utilisés : le **type principal** (`type` : `appartement`, `maison`, `terrain`, `commerce`), ce qu'est le bien, et le **type secondaire** (`categorie` : `ancien`, `neuf`, `viager`), comment il se vend. Un appartement peut être ancien, neuf ou en viager ; un terrain n'a pas de type secondaire (la base le refuse). Le type secondaire est facultatif.

| Élément | Rôle |
| --- | --- |
| Colonnes communes | Adresse (`adresse`, `complement`, `code_postal`, `ville`), `type`, `categorie`, `statut`, `prix` (euros, sans centimes), `description` |
| Colonnes d'un bâtiment (tout sauf un terrain) | `surface`, `pieces`, `annee_construction`, `etat`, DPE et GES (`classe`, `valeur`, `date`) ; `chambres` pour un appartement ou une maison ; `etage` (0 = rez-de-chaussée) pour un appartement ou un commerce |
| Colonnes propres à un type principal | Commerce : `commerce_nature`, `commerce_bail`, `commerce_loyer` (par an), `commerce_activite`. Terrain : `surface_terrain`, `constructible`, `viabilise` |
| Colonnes propres à un type secondaire | Ancien : `copropriete`, `charges_annuelles`, `taxe_fonciere`. Neuf : `programme`, `lot`, `date_livraison`. Viager : `viager_bouquet`, `viager_rente` (par mois), `viager_occupation`, `viager_ages` |
| Colonne `recherche` | Adresse, complément, code postal, ville et programme, sans accent ni majuscule ; calculée par un déclencheur, jamais envoyée par l'application |
| Table `biens_proprietaires` | Un lien par propriétaire (contact), avec sa `quote_part` facultative. Un seul lien actif par bien et par contact |
| Table `biens_prix` | Une ligne par prix affiché, datée par `created_at`, avec depuis `0063` son `origine` (`bien`, `mandat`, `avenant`), son `motif` et `motif_detail`. Remplie par un déclencheur à la création d'un bien qui a un prix, puis à chaque changement : l'application n'y écrit jamais |

**Champs par type.** La règle est dans `CHAMPS_PAR_TYPE` (type principal) et `CHAMPS_PAR_CATEGORIE` (type secondaire), réunies par `champUtilise` (`src/features/biens/biens.ts`) : le formulaire et la fiche n'affichent que les champs des deux types ; à l'enregistrement, `preparerBien` vide les autres. La base, elle, accepte tous les champs quel que soit le type : c'est l'application qui fait le tri. Ajouter un champ propre à un type, c'est une colonne dans une migration, une entrée dans l'une des deux règles, un champ dans `FormulaireBien` et une ligne sur la fiche. Le libellé des deux types ensemble (« Appartement ancien », « Maison en viager ») vient de `libelleTypes`. La liste des biens se filtre par l'un et l'autre.

**Liste.** Les biens sont lus 50 à la fois, les plus récemment créés d'abord, avec la recherche par morceau d'adresse et les filtres (type, statut, fourchette de prix) faits par la base (`src/features/biens/filtres.ts`). Avec une borne de prix, les biens sans prix ne sont pas listés.

**Propriétaires.** Retirer un propriétaire archive le lien ; ni le contact ni le bien ne changent. Lors d'une fusion de contacts, les biens de la fiche absorbée passent à la fiche gardée (si les deux possédaient le même bien, le lien en double est archivé). La suppression définitive d'un contact emporte ses liens, pas les biens : le bien reste dans la base, sans ce propriétaire. Les biens d'une personne figurent dans son export.

**Historique des prix.** Un prix effacé ne crée pas de ligne ; un prix remis à la même valeur non plus. L'âge des crédirentiers d'un viager est celui noté le jour de la saisie : il ne se met pas à jour tout seul.

### Photos des biens

L'offre gratuite de Supabase limite la place réservée aux fichiers (1 Go, chiffre à vérifier) : chaque photo est allégée dans le navigateur avant l'envoi, et leur nombre est plafonné.

| Élément | Rôle |
| --- | --- |
| Espace de stockage `photos-biens` | **Privé** : aucun fichier n'est lisible par son adresse seule. N'accepte que des JPEG de 500 Ko au plus (limite posée par Supabase, pas par le site) |
| Emplacement d'un fichier | `<identifiant du compte>/<identifiant du bien>/<nom>.jpg`, et `<nom>-vignette.jpg` pour la vignette |
| Règles d'accès du stockage | Lire, envoyer, supprimer : seulement dans le dossier de son propre compte, et seulement pour un bien qui existe. Pas de modification : un fichier ne se remplace pas |
| Table `biens_photos` | Une ligne par photo : `bien_id`, `chemin`, `chemin_vignette`, `rang`, `taille` (octets). Pas de colonne `archived_at` |
| Colonne `rang` | Place de la photo, à partir de 0, sans trou. **La photo de rang 0 est la photo principale.** Tenue par la base : placée à la fin à l'ajout, resserrée après une suppression |
| Fonction `ordonner_photos_bien(bien, ids)` | Range toutes les photos d'un bien dans l'ordre donné, en une seule opération |
| Fonction `espace_photos()` | Nombre de photos et poids réel des fichiers du compte, pour la page Réglages |

**Compression.** `src/lib/image.ts` ramène chaque photo à 1 600 px au plus sur son grand côté, en JPEG de moins de 300 Ko : la qualité baisse d'abord, puis la taille si cela ne suffit pas. Une vignette de 400 px (quelques Ko) est fabriquée en même temps : c'est elle qu'affichent la liste des biens et la grille de la fiche, pour ne pas télécharger les grandes photos.

**Plafond.** 20 photos par bien. L'application l'annonce, la base le vérifie (déclencheur à l'ajout).

**Affichage.** Par adresses signées, valables 15 minutes (`DUREE_ADRESSE_PHOTO`), demandées à l'ouverture de l'écran ; la grande photo en redemande une à chaque ouverture. Passé ce délai, l'adresse ne donne plus rien : seul le compte connecté peut en obtenir une nouvelle.

**Suppression.** Une photo se supprime pour de bon, après confirmation : les deux fichiers d'abord, puis la ligne. Si la seconde étape échoue, la photo reste dans la liste et la suppression peut être relancée. Archiver un bien ne supprime pas ses photos.

**Accès.** Les fichiers passent par `src/lib/stockage.ts` (`envoyerFichier`, `supprimerFichiers`, `signerAdresses`), bâti comme `donnees.ts` : un `Resultat`, jamais d'erreur levée. Les fonctions du domaine sont dans `src/features/biens/photos.ts`.

### Tâches et rendez-vous

Une tâche est toute action à venir, avec une date et un motif (table `taches`). **Un rendez-vous est une tâche qui a une heure** : il n'y a pas d'objet séparé. Le temps de prospection se bloque de la même façon : une tâche de catégorie « Prospection » avec une heure et une durée.

| Élément | Rôle |
| --- | --- |
| `titre`, `motif` | Ce qu'il faut faire, et pourquoi. Seul le titre est obligatoire |
| `categorie` | `relance`, `rendez_vous`, `visite`, `estimation`, `administratif`, `prospection`, `autre` |
| `priorite` | Un nombre, pour que la base trie dans l'ordre : 1 haute, 2 normale (par défaut), 3 basse |
| `echeance` | Le jour de la tâche (obligatoire) |
| `heure`, `duree` | Heure de début (heure de Paris, telle qu'affichée) et durée en minutes, facultatives ; pas de durée sans heure |
| `lieu` | Texte libre ; proposé d'office à l'adresse du bien choisi |
| `etat`, `cloturee_le` | `a_faire`, `faite` ou `annulee`, et le moment de la clôture. Une tâche ne se supprime pas : elle est faite ou annulée, et peut être rouverte |
| `contact_id`, `bien_id`, `projet_vendeur_id`, `projet_acquereur_id` | Liens facultatifs, vers des fiches du même compte ; un seul projet à la fois (de vente ou d'achat) |
| `recurrence`, `recurrence_ancre`, `recurrence_rang` | Fréquence (`jour`, `semaine`, `deux_semaines`, `mois`, `an`), date de la première occurrence de la série, place de cette occurrence dans la série |
| Fonction `cloturer_tache(id, etat, suivante_echeance, suivante_rang)` | Marque la tâche faite ou annulée et, si une date est donnée, crée l'occurrence suivante, en une seule opération. Refuse une tâche déjà close : un double appui ne crée pas deux suites |

**Dates.** Une échéance est un jour du calendrier, sans heure ni fuseau ; « aujourd'hui » est le jour à Paris (`dateDuJour`). Les calculs sur les jours (`src/lib/dates.ts` : `ajouterJours`, `ajouterMois`, `finDeSemaine`…) se font sur la date seule, en temps universel : un changement d'heure ne peut décaler aucun jour. L'heure d'un rendez-vous est l'heure affichée sur la montre : un rendez-vous hebdomadaire de 10 h reste à 10 h après le passage à l'heure d'été.

**Vues** (`src/features/taches/echeances.ts`). En retard : avant aujourd'hui. Aujourd'hui. Semaine (« Cette semaine » jusqu'à l'étape E.7) : de demain à dimanche (vide le dimanche). Plus tard : après dimanche. Terminées : faites et annulées, les plus récentes d'abord. Dans une journée, les rendez-vous viennent par heure, puis les tâches sans heure, par priorité.

**Report** : demain, dans 3 jours, dans une semaine (toujours comptés depuis aujourd'hui), ou une date libre. Reporter ne déplace que cette occurrence, pas sa série.

**Récurrence** (`src/features/taches/recurrence.ts`). Les dates d'une série se calculent toujours depuis la première : une tâche mensuelle du 31 janvier tombe le 28 (ou 29) février, puis le 31 mars. Clôturer une occurrence (faite, ou annulée « cette fois seulement ») crée la suivante : la première date de la série qui tombe après l'occurrence close et pas avant aujourd'hui. Une occurrence close en retard ne crée donc pas une suite déjà en retard. « Arrêter la série » annule sans créer de suite. Changer la date ou la fréquence dans le formulaire fait repartir la série de la nouvelle date. Le calcul est fait par l'application (fonctions pures testées) ; la base vérifie seulement que la date proposée est après l'occurrence close.

**Contacts.** La suppression définitive d'un contact emporte ses tâches (même liées aussi à un bien) ; la fusion les transfère à la fiche gardée ; l'export d'un contact les liste toutes, closes comprises. Une tâche n'est pas un échange : elle n'entre pas dans la date du dernier contact ; c'est le journal d'activité qui l'alimente.

### Journal d'activité

Une activité est tout événement passé : appel, message, visite, note, document envoyé (table `activites`). **Activité (le passé) et tâche (le futur) sont deux objets distincts** : cocher une tâche liée à un contact les relie : la boucle de relance consigne l'activité et prévoit la tâche suivante (voir « Boucle de relance »).

| Élément | Rôle |
| --- | --- |
| `type` | `appel`, `sms`, `courriel`, `rendez_vous`, `visite`, `estimation`, `porte_a_porte`, `note`, `document` (document envoyé), `autre` |
| `resultat` | Pour un appel seulement : `joint`, `messagerie`, `pas_de_reponse`, `rappeler`. La base refuse un résultat sur un autre type |
| `compte_rendu` | Ce qui a été dit ou fait (5 000 caractères au plus). Obligatoire pour une note seulement, vérifié par l'application |
| `date_activite`, `heure` | Jour et heure de l'activité, à l'heure de Paris (heure affichée sur la montre). Valent maintenant si rien n'est envoyé. L'application refuse une date à venir : pour l'avenir, on crée une tâche |
| `duree` | Minutes, facultative |
| `contact_id`, `bien_id`, `projet_vendeur_id`, `projet_acquereur_id` | Liens facultatifs, vers des fiches du même compte ; un seul projet à la fois. Une visite liée au contact, au bien et au projet apparaît sur les trois fiches |
| `visite_points_positifs`, `visite_points_negatifs`, `visite_interet`, `visite_suite` | `visite_points_negatifs_choix` (depuis `0063`) : ce qui a déplu, choisi dans la liste ; `visite_points_negatifs` en est la précision. Compte rendu structuré d'une visite : ce qui a plu, ce qui a déplu, intérêt (`fort`, `moyen`, `faible`, `aucun`), suite envisagée (`offre`, `contre_visite`, `reflexion`, `autres_biens`, `abandon`). La base refuse ces champs sur un autre type que `visite` |

**Ordre.** Du plus récent au plus ancien : par date, puis par heure, puis par ordre de saisie. Les fils (fiches et page Journal) sont lus 50 activités à la fois, regroupés par jour.

**Correction.** Une activité se modifie (toucher la ligne). Une saisie en double ou faite sur la mauvaise fiche se **retire du journal** : elle est archivée, pas supprimée, et ne compte plus dans la date du dernier contact.

**Date du dernier contact.** Toute activité liée à un contact compte comme un échange, **sauf une note** (une remarque pour soi). La base recalcule la date dès qu'une activité est ajoutée, redatée, change de type, change de fiche ou est retirée (déclencheur `activites_maj_contact`) ; modifier seulement le compte rendu ne touche pas à la fiche. Recalculer la date met à jour la date « modifiée le » de la fiche, comme pour les appels sans accord.

**Contacts.** La suppression définitive d'un contact emporte son journal (même les activités liées aussi à un bien) ; la fusion le transfère à la fiche gardée ; l'export d'un contact le contient en entier, activités retirées comprises.

Code : `src/features/activites/` (règles de saisie, lecture, périodes de la page Journal, testées) ; les fiches liées sont lues par `src/features/liens/fiches-liees.ts`, commun aux tâches et au journal.

### Boucle de relance

Deux règles du cadrage : **clôturer une tâche crée une activité et propose aussitôt la suivante** ; **aucun contact sans prochaine action datée**.

| Élément | Rôle |
| --- | --- |
| Colonnes `relance_chaud`, `relance_tiede`, `relance_froid`, `relance_veille` (table `reglages`) | Délai de relance par défaut de chaque température : un nombre de 1 à 99 suivi de `j`, `s` ou `m` (`1s`, `1m`, `3m`, `6m` par défaut). Modifiables dans Réglages, « Rythme des relances » |
| Colonne `contacts.prochaine_action_le` | Échéance de la plus proche des tâches à faire liées au contact ; vide : rien n'est prévu. **Calculée par la base** (déclencheurs `contacts_maj_prochaine_action` et `taches_maj_contact`) ; l'application ne l'envoie jamais |
| Colonne `contacts.sans_prochaine_action_le` | Moment où l'absence de prochaine action a été confirmée. Vidée par la base dès qu'une tâche est de nouveau prévue |
| Fonction `boucler_tache(...)` | Une tâche liée à un contact est faite : clôture (et occurrence suivante d'une série, avec les contrôles de `cloturer_tache`), activité au journal (liée au contact, au bien et au projet de la tâche ; pour une visite, avec son compte rendu structuré), température mise à jour si elle a changé, puis prochaine action créée (même contact, même bien) ou refus confirmé. Tout ou rien. Sans prochaine action ni refus, la base exige qu'une autre tâche reste prévue pour le contact |

**Fiche archivée** (déclencheur `contacts_archivage_taches`, migration `0059`). Archiver une fiche annule ses tâches à faire ; les tâches faites restent, et les annulées se retrouvent dans « Terminées ». Aucun compte rendu au vendeur n'est prévu tant que la fiche est archivée ; la restaurer reprévoit celui de ses mandats en cours, sans rouvrir les autres tâches. La fusion déplace les tâches avant d'archiver la fiche absorbée.

**Série rouverte** (déclencheur `taches_rouverte_defaire`, migration `0058`). Rouvrir une tâche récurrente annule les occurrences nées de sa clôture et encore à faire : la série ne continue pas en double.

**Date proposée** (`src/features/relances/delais.ts`, testé) : aujourd'hui plus le délai de la température du contact ; les semaines comptent 7 jours, les mois suivent le calendrier (le 31 janvier + 1 mois = le 28 ou 29 février). Sans température, le délai d'un contact tiède. La date se change au cas par cas dans l'écran (champ Date, raccourcis, ou changement de température). L'écran et ses règles sont dans `src/features/relances/` (`boucle.ts`, testé).

**Quelles tâches ?** Cocher une tâche liée à un contact ouvre la boucle, depuis la page Tâches, les fiches ou l'en-tête de la fiche Contact. Une tâche sans contact (même liée à un bien) est faite en un geste, sans activité. Annuler une tâche ne passe pas par la boucle.

**Vue « Contacts sans prochaine action »** : fiches actives dont `prochaine_action_le` est vide, qu'il y ait eu refus confirmé ou jamais aucune tâche. Changer une tâche ne touche la fiche (et sa date « modifiée le ») que si la date de la prochaine action change.

### Écran « Aujourd'hui »

La page d'accueil lit sa journée en deux vagues de requêtes parallèles, toutes bornées (`src/features/aujourdhui/lecture-journee.ts`) ; les règles de rangement sont des fonctions pures testées (`journee.ts`).

| Bloc | Ce qu'il contient | Ordre, limite |
| --- | --- | --- |
| Agenda du jour | Tâches à faire aujourd'hui **qui ont une heure** (rendez-vous, visites, estimations, appel à heure fixe) | Par heure ; 30 |
| À rappeler | Tâches de catégorie « Relance » en retard, ou d'aujourd'hui sans heure, avec la dernière activité du contact | La plus urgente d'abord (échéance, priorité, heure, ancienneté) ; 30 lues, 10 montrées d'emblée |
| Tâches | Toutes les autres tâches en retard, ou d'aujourd'hui sans heure (un rendez-vous d'un jour passé resté ouvert y figure) | Groupées « En retard » puis « Aujourd'hui », la plus urgente d'abord ; 30 |
| Alertes | Projets en cours (vendeur ou acquéreur) sans activité depuis 15 jours ; contacts actifs sans prochaine action | Les plus anciens d'abord (10) ; les fiches les plus récentes d'abord (5) |
| Nouveautés | Projets acquéreurs à l'étape « Demande » (non qualifiés), avec le temps écoulé depuis leur réception | Les plus anciennes d'abord ; 10 |

Chaque tâche à faire d'aujourd'hui ou en retard apparaît dans **un seul** des trois premiers blocs. Chaque bloc affiche le nombre total, même au-delà des lignes lues, avec un lien vers la liste complète. Le filtre Tous, Vendeurs, Acquéreurs du bloc « À rappeler » trie les lignes déjà lues, sans requête de plus : avec un filtre, le compteur compte les relances lues qui y correspondent, et s'affiche « 12+ » si toutes n'ont pas pu être lues (plus de 30). L'ordre, le filtre et les groupes sont des fonctions pures testées (`ordre-journee.ts`).

| Élément | Rôle |
| --- | --- |
| Table `priorites_du_jour` | **Plus utilisée** depuis le retrait des « trois actions du jour » (22/12/2026) : la table reste en base et dans l'export, avec ses lignes. Les trois actions qui comptaient : une ligne par jour (`jour`, à Paris), `action_1` à `action_3` (200 caractères au plus, vides si non choisies), `faite_1` à `faite_3` (seule une action écrite peut être faite). Pas d'archivage ; règles d'accès habituelles |
| Fonction `dernieres_activites(contacts)` | Le dernier échange de chaque contact d'une liste de 200 au plus : sa dernière activité au journal, **notes et activités retirées exclues** (migration `0057`). La liste des contacts et l'écran Aujourd'hui s'en servent pour « dernier échange » et « Jamais contacté » : la colonne `dernier_contact_le`, elle, compte aussi la collecte, l'accord et l'opposition |
| Fonction `projets_sans_activite(aujourdhui, jours, limite)` | Les projets à l'état « actif » dont la dernière activité date d'au moins `jours` jours (15 par défaut), avec leur nombre total (`total`). Dernière activité : la plus récente du journal liée au projet ou à son contact principal, **notes exclues**, ou l'entrée dans l'étape en cours si elle est plus récente (un projet qui avance, ou qui vient d'être créé, n'est pas signalé). 50 lignes au plus |

Les deux fonctions s'exécutent avec les droits du compte connecté : les règles d'accès par ligne s'appliquent.

**Contacts actifs sans prochaine action** (alerte) : fiches non archivées, sans tâche à faire, et dont l'absence de prochaine action n'a pas été confirmée dans la boucle de relance (une absence confirmée est un choix, pas un oubli). Le lien « Voir la liste » ouvre la vue « Sans prochaine action » de la page Contacts, qui, elle, montre aussi les absences confirmées.

**Version 2.** Les alertes sont rangées par genre (`Alerte`, `GroupeAlertes`), chacun avec sa ligne dans `LigneAlerte` : échéances de mandat et vendeurs sans nouvelles (étape 2.2), échéances des ventes (étape 2.4).

### Projets vendeurs et pipeline vendeur

Un projet vendeur est **l'intention de vendre un bien donné** (table `projets_vendeurs`). La personne et son projet sont deux choses distinctes : un même contact peut avoir plusieurs projets, un par bien. Un bien n'a qu'un projet en cours (ou à recontacter) à la fois ; les projets perdus ou gagnés restent à côté.

| Élément | Rôle |
| --- | --- |
| `contact_id`, `bien_id` | Le vendeur (contact principal) et le bien, obligatoires |
| `etape`, `etape_le` | `premier_contact`, `decouverte`, `estimation`, `suivi`, `mandat_signe`, et le jour d'entrée dans l'étape. **`etape_le` est tenu par la base** (déclencheur `projets_vendeurs_maj_etape_le`) : remis au jour à chaque changement d'étape |
| `etat` | `actif` (dans le pipeline), `a_recontacter` (avec `recontacter_le`), `perdu` (avec `motif_perte` et `motif_perte_detail`), `gagne` (exactement quand l'étape est `mandat_signe`) |
| Découverte | `motif_vente_choix` (depuis `0063`) et sa précision `motif_vente`, `echeance_souhaitee` (date avant laquelle vendre), `prix_espere` |
| Estimation | `estimation_basse`, `estimation_haute` (la base refuse une fourchette inversée), `estimation_le`, `avis_remis_le` |
| Concurrence | `agences_consultees` (texte), `mandat_ailleurs`, `mandat_ailleurs_fin` |
| Mandat signé | `mandat_type` (`simple`, `exclusif`, `semi_exclusif`) et `mandat_le`, recopiés du mandat (table `mandats`, ci-dessous) |
| `notes` | Relances, objections, points à retenir |
| Motifs de perte | `mandat_ailleurs`, `vente_particuliers`, `abandon`, `achat_confrere`, `autre` |
| Fonction `sortir_projet_vendeur(...)` | « À recontacter » (état, date et tâche de relance) ou « Perdu » (motif, fin du mandat concurrent et relance éventuelle), en une seule opération. Refuse un projet qui n'est pas actif |

**Critères de sortie** (`src/features/projets/pipeline-vendeur.ts`, testé ; la base vérifie les mêmes par des contraintes) : quitter « Premier contact » demande la source du contact (enregistrée sur sa fiche) ; quitter « Découverte » demande le motif et l'échéance ; quitter « Estimation » demande la fourchette et la date de remise de l'avis de valeur ; arriver à « Mandat signé » demande son type et sa date. Sauter des étapes demande tout ce qui manque ; revenir en arrière ne demande rien. Le « projet » de la découverte, c'est le bien à vendre, toujours connu.

**Sorties**, possibles à toute étape d'un projet actif, sans suppression : « À recontacter » crée une tâche de relance à la date choisie (raccourcis 1, 3, 6 mois, 1 an) ; « Perdu » enregistre le motif et, si le vendeur a signé ailleurs et que la fin de ce mandat est connue, crée une relance **15 jours avant** (jamais avant aujourd'hui ; `JOURS_AVANT_FIN_MANDAT`). Les tâches créées sont liées au contact, au bien et au projet. Un projet sorti se remet dans le pipeline à l'étape où il était (« Remettre dans le pipeline ») ; l'archivage est réservé aux projets saisis par erreur.

**Mandat signé.** Arriver à cette étape ouvre la saisie du mandat (étape 2.1) : la fonction `signer_mandat` gagne le projet et crée le mandat en une seule opération ; le bien passe « En mandat » (s'il était repéré, en veille ou en estimation) et prend le prix du mandat. Un projet qui a un mandat actif ne revient pas à une étape antérieure.

**Tableau.** Les projets actifs (200 au plus) et les mandats signés depuis moins de 30 jours ; dans une colonne, les plus anciens dans l'étape d'abord. Un projet est signalé au-delà de 30 jours dans la même étape. La prochaine action d'une carte est la plus proche tâche à faire liée au projet ; à défaut, celle du contact.

**Liens.** Tâches et activités ont une colonne `projet_vendeur_id`. La clôture d'une tâche récurrente et la boucle de relance la recopient sur l'occurrence suivante, l'activité consignée et la prochaine action. Supprimer définitivement un contact supprime ses projets ; une tâche ou une activité liée au projet mais pas au contact reste, son lien vers le projet est vidé. La fusion transfère les projets à la fiche gardée.

Code : `src/features/projets/` (règles, saisie, lecture, écrans du pipeline) ; fiche du projet `src/pages/FicheProjetVendeur.tsx`, adresse `#/projets/vendeurs/<id>`.

### Projets acquéreurs et pipeline acquéreur

Un projet acquéreur est **une recherche** (table `projets_acquereurs`) : critères, budget, financement, urgence. Un même contact peut avoir plusieurs recherches, et être aussi vendeur : sa fiche montre ses projets de vente et ses projets d'achat.

| Élément | Rôle |
| --- | --- |
| `contact_id`, `co_acquereur_id` | L'acquéreur (contact principal, obligatoire) et un co-acquéreur facultatif, distinct |
| `etape`, `etape_le` | `demande`, `qualification`, `selection`, `visites`, et le jour d'entrée dans l'étape, **tenu par la base** (déclencheur `projets_acquereurs_maj_etape_le`) |
| `etat` | `actif`, `a_recontacter` (avec `recontacter_le`), `perdu` (avec `motif_perte`, `motif_perte_detail`), `gagne` (offre acceptée : `offre_le`, `offre_bien_id`, seulement depuis l'étape « Visites ») |
| Origine de la demande | `origine` (`appel`, `portail`, `courriel`, `site`, `recommandation`, `autre`), `portail` (texte), `bien_origine_id` (bien concerné), `recue_le` (moment de réception) |
| Recherche | `types_biens` (types principaux recherchés : `appartement`, `maison`, `terrain`, `commerce`), `categories_biens` (types secondaires recherchés : `ancien`, `neuf`, `viager` ; vide : indifférent), `secteurs` (communes ou quartiers, 20 au plus), `budget_min`, `budget_max` (la base refuse un budget inversé), `surface_min`, `pieces_min`, `criteres_indispensables`, `criteres_souhaites`, `urgence` (`moins_3_mois`, `trois_six_mois`, `plus_6_mois`, `sans_date`) |
| Financement | `financement` (`comptant`, `pret`), `accord_principe` (n'a de sens que pour un prêt), `apport`, `bien_a_vendre` (doit vendre avant d'acheter) |
| Motifs de perte | `achat_confrere`, `achat_particuliers`, `abandon`, `financement` (refusé), `autre` |
| Table `biens_proposes` | Les biens proposés à un projet : `bien_id`, `propose_le`, `reaction` (vide : sans réponse ; `interesse`, `a_visiter`, `refuse`) `raison_refus_choix` (depuis `0063`, même liste que les points négatifs d'une visite) et sa précision `raison_refus` (seulement pour un refus). Un bien n'est proposé qu'une fois à un même projet ; le retirer l'archive. `prix_propose` : le prix du bien au moment où il a été proposé, noté par la base (étape 2.7) |
| Fonction `planifier_visite(projet, bien, jour, heure, ...)` | Un rendez-vous (tâche de catégorie `visite`, avec une heure, à l'adresse du bien) lié à l'acquéreur, au bien et au projet ; le bien entre dans la sélection, noté « à visiter ». En une seule opération |
| Fonction `sortir_projet_acquereur(...)` | « À recontacter » (état, date et tâche de relance liée à l'acquéreur et au projet) ou « Perdu » (motif). Refuse un projet qui n'est pas actif |

**Critères de sortie** (`src/features/acquereurs/pipeline-acquereur.ts`, testé ; la base vérifie les mêmes) : quitter « Demande » demande l'origine de la demande et **le budget maximum** (on ne qualifie pas une recherche sans budget : c'est ce que demande la rubrique « À tester ») ; quitter « Qualification » demande au moins un type de bien, un secteur et le mode de financement ; quitter « Sélection » demande au moins un bien proposé ; l'offre acceptée demande au moins une visite consignée au journal du projet (critère « comptes rendus »). Les deux derniers portent sur d'autres tables : ils sont vérifiés par le déclencheur `projets_acquereurs_verifier`. Sauter des étapes demande tout ce qui manque ; revenir en arrière ne demande rien. **Un projet gagné est exempt de ces critères** (migration `0054`) : une offre s'accepte sans budget, type de bien, secteur ni financement notés.

**Demande entrante** (`src/features/acquereurs/demande-entrante.ts`, testé) : un seul écran, depuis Pipelines → Acquéreurs (« Demande entrante »), la fiche d'un contact (« Nouveau projet d'achat ») ou celle d'un bien (« Demande sur ce bien »). Un nouveau contact demande un nom et un téléphone ou un courriel ; avant de le créer, les fiches ressemblantes sont proposées. Il est créé avec le rôle Acquéreur, la source « Demande entrante » (détail : canal et bien) et l'origine de la collecte. « Demande à être rappelé » note l'accord pour être appelé, avec la demande pour preuve (règle validée le 17/11/2026). Un contact existant reçoit le rôle Acquéreur s'il ne l'avait pas. Le projet est créé à l'étape « Demande » ; le message reçu va dans ses notes ; un appel de qualification, priorité haute, est prévu le jour même (case cochée d'office). Cette tâche « Qualifier la demande », si elle est encore à faire, est retirée dès qu'une visite est consignée ou que le projet dépasse l'étape « Demande » (migration `0056`, fonction `retirer_tache_qualification`).

**Visites.** Planifier une visite crée un rendez-vous ; le cocher ouvre la boucle de relance, où l'activité est une visite avec son compte rendu structuré, et la prochaine action proposée est de rappeler l'acquéreur **le lendemain** (`JOURS_RAPPEL_APRES_VISITE`), quelle que soit sa température. La même opération met à jour la **réaction au bien visité** dans la sélection du projet (`reactionApresVisite`, testé ; décision du 17/11/2026) : offre envisagée, contre-visite ou réflexion → intéressé ; ne donne pas suite → refusé, avec les points négatifs pour raison ; voir d'autres biens → inchangée ; sans suite renseignée, l'intérêt décide (fort ou moyen → intéressé, aucun → refusé, faible → inchangée). La réaction proposée se change dans l'écran avant l'enregistrement. Une visite peut aussi se consigner directement au journal (type Visite) : la réaction ne change pas alors, elle se met à jour dans la sélection. Le compte rendu apparaît sur la fiche du contact, du bien et du projet.

**Sorties**, à toute étape d'un projet actif, sans suppression : « À recontacter » (raccourcis 1, 3, 6 mois, 1 an ; 3 mois par défaut) crée la relance ; « Perdu » garde le motif. « Remettre dans le pipeline » reprend un projet à recontacter, perdu ou gagné (l'offre est alors effacée) à l'étape où il était ; l'archivage est réservé aux projets saisis par erreur.

**Tableau.** Les projets actifs (200 au plus) et les offres acceptées depuis moins de 30 jours (colonne « Visites ») ; une offre acceptée ne se déplace pas. La carte montre l'acquéreur (et le co-acquéreur), la recherche (ou l'origine tant qu'elle n'est pas précisée), le nombre de biens proposés, l'ancienneté dans l'étape et la prochaine action (tâche liée au projet, à défaut celle du contact). Le tableau et la carte sont des composants communs aux deux pipelines (`TableauPipeline`, `CartePipeline`).

**Liens et RGPD.** Tâches et activités ont une colonne `projet_acquereur_id` (un seul projet par ligne, de vente ou d'achat ; la base le vérifie). La clôture d'une tâche récurrente et la boucle de relance la recopient. Supprimer définitivement un contact supprime ses projets d'achat (et leur sélection) ; s'il était co-acquéreur, le lien seul est vidé ; une tâche ou une activité liée au projet mais pas au contact garde sa ligne, son lien vers le projet et ses textes sont vidés (migration `0066`). La fusion transfère les projets (acquéreur principal ou co-acquéreur ; une fiche ne peut pas être son propre co-acquéreur). L'export d'un contact contient ses projets d'achat, avec les biens proposés et leur réaction, et les comptes rendus de visite.

Code : `src/features/acquereurs/` (règles, demande entrante, sélection, visites, écrans) ; fiche du projet `src/pages/FicheProjetAcquereur.tsx`, adresse `#/projets/acquereurs/<id>`.

### Mandats

Le CRM **suit la vie du mandat sans le rédiger** : la rédaction, la signature et le registre officiel restent hors de l'application (migration `0020_mandats`).

| Élément | Rôle |
| --- | --- |
| Table `mandats` | Bien (obligatoire), projet de vente (facultatif, vidé si le projet est supprimé), `type` (`simple`, `exclusif`, `semi_exclusif`), `numero` au registre (saisi à la main, 50 caractères au plus, unique parmi les mandats non archivés), `date_signature`, `date_debut`, `duree_mois` (1 à 120), `date_fin`, `reconduction`, `prix_vente`, honoraires (`honoraires_montant`, `honoraires_pourcentage`, `honoraires_charge` : `vendeur` ou `acquereur`), `hors_etablissement`, `demande_expresse` et `demande_expresse_le`, `etat` (`actif`, `expire`, `resilie`, `vendu`) et `etat_le`, `notes` |
| Table `mandats_avenants` | `date_avenant`, `nature` (`prix`, `prolongation`, `autre`), `ancien_prix` et `nouveau_prix`, `ancienne_date_fin` et `nouvelle_date_fin`, `motif_prix` (avenant de prix, depuis `0063`), `details`. Les anciennes valeurs sont recopiées par la base ; un avenant enregistré ne se modifie plus (sauf sa date et sa précision) |
| Contraintes | Début au plus tôt à la signature, fin après le début, demande expresse seulement hors établissement et toujours datée, `etat_le` rempli exactement pour un mandat terminé ; **un seul mandat actif par bien** ; un mandat ne change pas de bien ; mandat et projet sur le même bien |
| Fonction `signer_mandat(...)` | Passe le projet à « Mandat signé » (gagné, type et date recopiés) et crée le mandat, en une seule opération. Refuse un projet sorti du pipeline |
| Déclencheur `mandats_suivre` | Mandat actif : le bien passe « En mandat » et prend `prix_vente` (l'historique des prix suit). Vendu : le bien passe « Vendu ». Expiré ou résilié : le bien repasse « En veille ». Le type et la date de signature sont recopiés sur le projet |
| Déclencheur des avenants | Un avenant de prix change le prix du mandat, donc celui du bien et son historique, et recalcule le pourcentage des honoraires (leur montant ne change pas) ; un prix inférieur aux honoraires est refusé (migration `0055`). Une prolongation repousse la fin. Seulement sur un mandat actif |
| Déclencheur `taches_verifier_mandat` | **Loi Hoguet** : une visite (tâche de catégorie `visite`, à faire, liée à un bien) n'est acceptée que si le bien a un mandat actif avec numéro, type et dates, et si la date tombe entre le début et la fin. Le message dit ce qui manque |

**Calculs** (`src/features/mandats/regles-mandat.ts`, testés) :

- **Fin du mandat** : début plus la durée en mois, même quantième (le 31 devient le dernier jour d'un mois plus court). Durée proposée : 3 mois ; raccourcis 3, 6 et 12 mois.
- **Délai de rétractation** d'un mandat signé hors établissement : 14 jours à compter du lendemain de la signature ; un délai qui finirait un samedi, un dimanche ou un jour férié (11 jours fériés, lundi de Pâques et de Pentecôte et Ascension calculés) va jusqu'au premier jour ouvrable suivant. Le dernier jour est compris.
- **Diffusion bloquée** : mandat actif, signé hors établissement, délai en cours, sans demande expresse du vendeur. Le bandeau orange « Diffusion bloquée jusqu'au … inclus » s'affiche sur les fiches du bien, du projet et du mandat ; il ne se lève qu'en cochant « Demande expresse du vendeur », après confirmation (date notée).
- **Jours restants** : « Finit dans 12 jours », « Finit demain », « Échu depuis 3 jours » ; un mandat actif dont la fin est passée est signalé « Échu ».
- **Honoraires** : montant ou pourcentage, l'un calculé à partir de l'autre et du prix.

Ces règles (rétractation, demande expresse, visites) sont **à faire valider par un juriste**, comme celles du consentement.

**Écrans.** Biens → **Mandats** : mandats en cours, la fin la plus proche d'abord, avec date de fin et jours restants (« Diffusion bloquée » ou « Échu » signalés), et mandats terminés. Fiche d'un mandat (`#/mandats/<id>`) : le contrat, le bien, le vendeur et le projet, les avenants ; « Modifier » (sauf le prix, qui ne change que par un avenant), « Avenant de prix… », « Prolonger le mandat… », « Clôturer le mandat… » (vendu, expiré, résilié). Carte « Mandat » sur la fiche du bien (onglet Projets) et du projet de vente (onglet Détails), avec « Saisir le mandat » pour un projet gagné avant l'étape 2.1. Les mandats et leurs avenants figurent dans l'export d'un contact et dans l'export complet.

Code : `src/features/mandats/` ; pages `src/pages/Mandats.tsx` et `src/pages/FicheMandat.tsx`.

### Échéances de mandat et suivi du vendeur

Le CRM **crée des tâches et prépare des textes ; il n'envoie jamais rien** (migration `0021_suivi_vendeur`).

| Élément | Contenu |
| --- | --- |
| Colonne `taches.compte_rendu_mandat_id` | La tâche « Compte rendu au vendeur » d'un mandat (catégorie administratif, liée au vendeur, au bien et au projet) |
| Table `mandats_comptes_rendus` | Mandat, `envoye_le`, `canal` (`sms`, `courriel`, `autre`), `texte` envoyé (5 000 caractères au plus), `depuis` (début de la période couverte), `nb_visites`, `activite_id` (l'envoi consigné au journal) |
| Déclencheur `mandats_suivi_vendeur` | Un mandat qui commence reçoit sa tâche de compte rendu, 15 jours après son début (pas avant aujourd'hui) ; un mandat qui se termine ou est archivé voit la sienne annulée |
| Déclencheur `taches_compte_rendu_suivant` | La tâche de compte rendu close (faite ou annulée), la suivante est créée 15 jours plus tard, tant que le mandat est actif ; une seule à faire par mandat |
| Fonction `envoyer_compte_rendu_vendeur` | Consigne un envoi fait par le mandataire : activité au journal (SMS, courriel ou autre, liée au vendeur, au bien et au projet), ligne dans `mandats_comptes_rendus`, tâche faite et suivante à 15 jours. Tout ou rien |
| Fonction `mandats_a_echeance` | Mandats actifs à 30 jours ou moins de leur fin, avec leur palier : 30 (30 à 16 jours), 15 (15 à 0 jour), 0 (échu). Un avenant signé depuis le début du palier en cours fait taire l'alerte jusqu'au palier suivant ; un mandat échu reste signalé jusqu'à sa prolongation ou sa clôture |
| Fonction `mandats_sans_nouvelles` | Mandats actifs dont le vendeur n'a pas eu de nouvelles depuis 15 jours : dernière activité liée au vendeur ou au projet (notes exclues), dernier compte rendu envoyé, ou à défaut le début du mandat |

**Calculs** (`src/features/mandats/suivi-vendeur.ts`, testés) : paliers et phrases d'échéance, période couverte (depuis le dernier compte rendu, à la minute près, ou le début du mandat), visites de la période, retour de chaque visiteur (intérêt, suite, points positifs et négatifs, sans son nom), évolution proposée (offre envisagée, intérêt fort, prix en cause dans les retours, ni visite ni demande, ou poursuite au même prix), texte du compte rendu, liens `sms:` et `mailto:` qui ouvrent l'application du téléphone avec le texte prêt.

**Écrans.** Bloc Alertes d'Aujourd'hui : « Mandats qui arrivent à échéance » (Renouveler → avenant de prolongation, Renégocier le prix → avenant de prix, Clôturer) et « Vendeurs sans nouvelles depuis 15 jours » (la ligne mène au compte rendu, Appeler à côté). Page **Compte rendu au vendeur** (`#/mandats/<id>/compte-rendu`), ouverte depuis la fiche du mandat, l'alerte ou la tâche : texte préparé et modifiable, « Ouvrir dans Messages » ou « Ouvrir dans la messagerie », « Copier le texte », puis « Consigner l'envoi ». Fiche du mandat : jours restants, nombre de visites depuis le début du mandat, nombre et liste des comptes rendus envoyés (texte dépliable), date du prochain.

Code : `src/features/mandats/suivi-vendeur.ts`, `src/features/mandats/comptes-rendus.ts` ; page `src/pages/CompteRenduVendeur.tsx`.

### Offres et transactions

Une **transaction** est le dossier d'une vente, de l'offre acceptée à l'encaissement des honoraires (migration `0022_transactions`). Le CRM suit les dates et les étapes ; il ne rédige ni le compromis ni l'acte.

| Élément | Contenu |
| --- | --- |
| Table `offres` | Projet d'achat et bien (obligatoires, supprimés avec eux), `montant`, `conditions`, `offre_le`, `validite_le` (facultative, au plus tôt le jour de l'offre), `etat` (`en_cours`, `acceptee`, `refusee`, `contre_proposition`), `contre_montant` et `contre_le` (la contre-proposition du vendeur), `reponse_le` (refus ou acceptation), `details` |
| Table `transactions` | Mandat et bien (obligatoires), projet de vente, projet d'achat, offre acceptée, notaire du vendeur et notaire de l'acquéreur (contacts ; vidés si la fiche est supprimée, la vente reste), `prix_vente`, `honoraires_prevus`, `honoraires_part` (au plus les honoraires), `etape` (`offre_acceptee`, `compromis`, `financement`, `acte`, `honoraires`) et `etape_le`, dates clés (`offre_acceptee_le`, `compromis_prevu_le`, `compromis_le`, `notification_le`, `pret_limite_le`, `accord_pret_le` ou `sans_pret`, `acte_prevu_le`, `acte_le`, `honoraires_encaisses_le`), `etat` (`en_cours`, `vendue`, `annulee`), `annulee_le`, `motif_annulation` (`refus_pret`, `retractation`, `condition_suspensive`, `desistement_acquereur`, `desistement_vendeur`, `autre`) et sa précision, `notes` |
| Contraintes | Chaque étape exige ses dates : compromis signé dès « Compromis », accord de prêt (ou achat sans prêt) dès « Acte », acte signé dès « Honoraires », encaissement pour « vendue », date et motif pour « annulée ». **Une seule vente en cours par bien** ; une offre n'ouvre qu'une transaction |
| Table `offres_tours` | Les tours de négociation de chaque offre : voir « Tours de négociation » plus bas |
| Déclencheur `offres_verifier` | Une offre ne se saisit que sur un projet d'achat dans le pipeline ; un refus ou une acceptation est définitif et suit le dernier tour ; les montants et les dates ne changent que par les tours (migration `0064`) ; « acceptée » ne s'écrit que par `accepter_offre` |
| Fonction `accepter_offre(...)` | Accepte une offre en attente, sur un bien qui a un mandat actif : crée la transaction au montant du dernier tour (honoraires proposés d'après le mandat ; achat comptant = sans prêt, financement non noté = avec prêt), marque l'offre acceptée et le projet d'achat gagné (étape Visites, au moins une visite consignée), et ajoute le bien à la sélection de l'acquéreur s'il n'y est pas (migration `0054`). Tout ou rien |
| Déclencheur `transactions_verifier` | Une transaction ne change ni de bien, ni de mandat, ni d'acquéreur ; terminée, elle ne change plus ; l'acte signé ne se retire pas ; le passage au financement attend la fin du délai de rétractation de l'acquéreur |
| Déclencheur `transactions_suivre` | Ouverture : le bien passe « Sous offre ». Acte signé : le mandat passe « vendu » (le bien « Vendu »). Annulation : le bien revient « En mandat » (« En veille » si le mandat n'est plus actif), le projet d'achat revient dans le pipeline, à l'étape que ses critères permettent (« Demande », « Qualification », « Sélection » ou « Visites »), et l'offre acceptée y est effacée |
| Garde-fous | Un projet d'achat dont la vente est en cours ou signée ne se « remet » pas dans le pipeline ; un mandat dont la vente est en cours ne se clôture pas à la main (l'acte le fera) |

**Choix de modélisation.** Le projet d'achat est gagné dès l'offre acceptée (comme avant l'étape 2.3) et le projet de vente l'est depuis la signature du mandat ; la signature de l'acte termine le mandat (« vendu »), et c'est elle qui rend la vente définitive. Une annulation les remet dans l'état d'avant l'offre.

**Calculs** (`src/features/transactions/regles-transaction.ts`, testés) : prix convenu (offre ou contre-proposition), résumé et expiration d'une offre, honoraires proposés (pourcentage du mandat appliqué au prix, sinon son montant), **délai de rétractation de l'acquéreur** (10 jours à compter du lendemain de la notification du compromis, ou du compromis s'il n'y en a pas ; un délai qui finirait un samedi, un dimanche ou un jour férié va jusqu'au premier jour ouvrable suivant), prochaine échéance selon l'étape, informations demandées à chaque passage, passages impossibles, validation des formulaires (offre, réponse, acceptation, passage, modification, encaissement, annulation). La base, elle, vérifie la rétractation sans les jours fériés (10 jours après la notification) : l'application est la plus stricte des deux. Ces règles sont **à faire valider par un juriste**.

**Écrans.** Pipelines → onglet **Transactions** : cinq colonnes (Offre acceptée, Compromis, Financement, Acte, Honoraires), cartes avec le bien, les parties (« Vendeur → Acquéreur »), le prix, les honoraires et la prochaine échéance ; vues « Vendues » et « Annulées ». Fiche d'une transaction (`#/ventes/<id>`) : frise des étapes, échéance, dossier (dates clés, rétractation, financement), parties et notaires ; « Modifier », « Honoraires encaissés… », « Annuler la vente… » (avant l'acte, avec motif). Rubrique **Offres** sur la fiche d'un projet d'achat (onglet Biens proposés, et « Nouvelle offre… » aux visites) et sur la fiche d'un bien (onglet Projets) : saisir, ajouter un tour, corriger un tour du jour, refuser, accepter. Les offres et les ventes figurent dans l'export d'un contact et dans l'export complet ; la fusion de deux fiches transfère leur rôle de notaire.

Code : `src/features/transactions/` ; page `src/pages/FicheTransaction.tsx`.

#### Tours de négociation (étape J.5, migration `0064_tours_negociation`)

Une offre garde autant de tours que nécessaire. Le premier est l'offre elle-même ; le vendeur et l'acquéreur proposent ensuite chacun leur tour.

| Élément | Contenu |
| --- | --- |
| Table `offres_tours` | Offre (supprimés avec elle), `rang` (calculé par la base, 1 pour l'offre), `auteur` (`acquereur`, `vendeur`), `montant`, `tour_le`, `conditions`, `details`. Pas d'`archived_at` : un tour suit son offre |
| Déclencheur `offres_tours_verifier` | Les auteurs alternent ; les dates se suivent, sans dépasser aujourd'hui ; aucun tour après une acceptation ou un refus ; un tour ne se corrige que le jour de sa saisie (à Paris), sans changer d'auteur ni de rang |
| Déclencheur `offres_tours_suivre` | Tant que l'offre attend une réponse, ses colonnes suivent ses tours (tableau suivant) |
| Déclencheur `offres_noter_tours` | Une nouvelle offre crée son premier tour. Une contre-proposition écrite sur l'offre, comme le fait l'ancienne version du site, crée le sien |

| Colonne de `offres` | Valeur |
| --- | --- |
| `montant` | Dernière proposition de l'acquéreur |
| `contre_montant`, `contre_le` | Dernière demande du vendeur |
| `etat` | `contre_proposition` si le vendeur a parlé en dernier, `en_cours` sinon |
| `offre_le` | Toujours le jour de la première offre : les indicateurs la comptent ce mois-là |
| `conditions` | Les dernières posées par l'acquéreur |
| `details` | Ceux du dernier tour, puis la raison du refus |

- **Reprise de l'existant.** Chaque offre est devenue un premier tour, chaque contre-proposition un deuxième. La migration s'arrête si le compte n'y est pas ; elle ne modifie aucune offre. L'heure de saisie d'une ancienne contre-proposition n'était pas gardée : celle de la dernière modification de l'offre la remplace.
- **Montants (application seulement).** Le vendeur ne demande pas moins que l'offre à laquelle il répond, l'acquéreur n'offre pas plus que la demande.
- **Validité.** `validite_le` vaut pour la première offre : elle ne compte plus dès que l'acquéreur propose un autre montant (`validiteOffre`).
- **Écart au prix affiché.** Calculé avec le prix actuel du bien, pour tous les tours.
- **Code.** `src/features/transactions/tours-offre.ts` (règles, testées), `ListeTours`, `FenetreTour`. Test de la base : `supabase/tests/tours-negociation.sql`, projet de test seulement, annulé à la fin.

### Échéancier et pièces du dossier de vente

Le CRM **suit les délais et les pièces du dossier ; il ne rédige rien** (migration `0023_echeancier_transaction`). Les délais sont **à faire valider par un juriste**.

| Élément | Contenu |
| --- | --- |
| Table `transactions_echeances` | Vente (obligatoire, supprimée avec elle), `nature` (`retractation`, `depot_pret`, `obtention_pret`, `condition_suspensive`, `acte`), `libelle` (200 caractères au plus), `echeance_le`, `faite_le` (vide : à tenir), `note`. Une seule échéance active de chaque nature, sauf les conditions suspensives (saisie libre, autant qu'il faut). Retirer une échéance l'archive |
| Table `transactions_pieces` | Vente, `rang`, `libelle`, `detail` (pourquoi la pièce), `vigilance` (pièce d'identité d'une partie), `recue_le` (vide : attendue), `note`. Retirer une pièce l'archive |
| Colonnes de `transactions` | `vigilance_fonds_le` et `vigilance_fonds_note` : la case « vigilance sur l'origine des fonds effectuée », avec sa date et ce qui a été vérifié |
| Colonne `taches.transaction_echeance_id` | La tâche d'une échéance (catégorie administratif, priorité haute pour la rétractation, le prêt et l'acte), liée à l'acquéreur, au bien et au projet d'achat |
| Génération | À l'ouverture d'une vente, la checklist (depuis l'étape 2.5, d'après le modèle « Pièces du dossier de vente » de Réglages ; jusque-là `modele_pieces_transaction`, selon le type de bien, le type secondaire, la copropriété, la nature d'un commerce et le financement). À la signature du compromis, l'échéancier : rétractation de l'acquéreur, dépôt de la demande de prêt (10 jours après le compromis), obtention du prêt (date limite notée, sinon 45 jours), acte (date prévue, sinon 90 jours) ; les dates calculées vont au premier jour ouvrable (`jour_ouvrable`, `est_jour_non_ouvre` : week-end et onze jours fériés, Pâques calculé). Sans prêt : ni dépôt ni obtention |
| Tâches | Chaque échéance à tenir d'une vente en cours a sa tâche, à sa date. Modifier l'échéance déplace et renomme la tâche ; la tenir fait la tâche ; la retirer l'annule. Faire la tâche note l'échéance tenue, ce jour-là. Une vente annulée, vendue ou archivée annule les tâches restantes |
| Synchronisation avec la vente | La date d'obtention du prêt et celle de l'acte sont les mêmes sur la vente (`pret_limite_le`, `acte_prevu_le`) et dans l'échéancier, dans les deux sens. L'accord de prêt tient l'échéance du prêt, et l'inverse : cocher ou décocher l'échéance « Obtention du prêt » note ou retire l'accord ; décocher une échéance rouvre sa tâche ; effacer la date limite de prêt retire l'échéance et sa tâche, la ressaisir la recrée (migration `0056`) ; l'acte signé tient celle de l'acte ; le passage au financement tient la rétractation (délai purgé) ; « sans prêt » retire les échéances du prêt |
| Fonction `transactions_echeances_proches` | Échéances à tenir des ventes en cours, à 7 jours ou moins ou dépassées, les plus proches d'abord, avec l'acquéreur et le bien (bloc Alertes) |

**Calculs** (`src/features/transactions/echeancier.ts`, testés) : délais proposés (`DELAIS_ECHEANCIER`, les mêmes que la base) et échéancier proposé, jour ouvrable, état d'une échéance (faite, en retard, proche à 7 jours, à venir) et sa phrase, prochaine échéance d'après l'échéancier, chronologie du dossier (dates clés et échéances : fait, en retard, à venir), avancement des pièces, pièces d'identité manquantes, validation des saisies (échéance, pièce, vigilance).

**Écrans.** Fiche d'une transaction : **Chronologie du dossier** (frise verticale, trait « Aujourd'hui »), **Échéancier** (chaque ligne avec son état ; la toucher ouvre l'échéance : libellé, date, « Fait » et sa date, note, « Retirer de l'échéancier » ; « Ajouter une condition suspensive »), **Pièces du dossier** (reçues sur attendues ; en tête, la vigilance sur l'origine des fonds et les pièces d'identité qui manquent ; cocher une pièce la note reçue aujourd'hui ; toucher son nom ouvre la pièce ; « Ajouter une pièce »). La prochaine échéance de la frise vient de l'échéancier. La fenêtre « Passer à Compromis » montre l'échéancier qui sera créé. Bloc Alertes d'Aujourd'hui : « Échéances des ventes », la ligne mène à la vente, Appeler (l'acquéreur) à côté. Les deux tables figurent dans l'export complet.

Code : `src/features/transactions/echeancier.ts`, `dossier.ts`, `EcheancierVente.tsx` (chronologie et échéances réunies, étape G.3), `PiecesVente.tsx`.

### Écran « Aujourd'hui » complet (étape 2.10)

Migration `0033_alertes_du_jour`.

| Élément | Contenu |
| --- | --- |
| Table `alertes_reportees` | Une ligne par alerte et par compte (unique sur `user_id`, `cle`) : `cle` (clé calculée par l'écran, par exemple `vente-<id>`, `echeance_premier-<id>`, `checklist-<id>`, `export` ; lettres, `_`, puis `-` et un identifiant, 80 caractères au plus), `jusqu_au` (jour où l'alerte revient si elle tient toujours), `motif` (`traitee` ou `reportee`). Aucune donnée de client. Pas d'archivage ni de suppression ; règles d'accès habituelles. Laissée **hors de l'export complet** (elle ne vaut que quelques jours) |
| Fonction `mandats_checklist_en_retard` | Mandats actifs dont une étape datée de la mise en vente n'est pas faite à sa date : une ligne par mandat (bien, vendeur, plus ancienne date dépassée, nombre et libellés des étapes), le plus ancien retard d'abord. Index partiel `mandats_checklist_a_faire_idx` |

**Hiérarchie des alertes** (`src/features/aujourdhui/alertes.ts`, testé) : chaque alerte a une échéance (fin d'un délai, date d'une condition, fin du mandat, date d'une étape, 15 jours sans nouvelles, 7 jours sans export, 15 jours sans activité). Son urgence = jours avant l'échéance (négatif : dépassée) + une marge selon l'enjeu : 0 pour un délai légal ou contractuel (échéances des ventes dont la rétractation de l'acquéreur, fin de mandat), 5 pour une mise en vente en retard, 7 pour un vendeur sans nouvelles, l'export ou la fin de la rétractation du vendeur, 10 pour un projet sans activité ; les contacts sans prochaine action viennent après tout (60). Les alertes d'un groupe vont de la plus urgente à la moins urgente, et les groupes suivent leur alerte la plus urgente. Une alerte est **en retard** quand son échéance est dépassée : leur nombre fait la pastille de l'entrée Aujourd'hui. Les mandats en rétractation (signés hors établissement, sans demande expresse, fin du délai dans 7 jours ou moins) sont lus dans `mandats` et leur fin calculée dans l'application (`finRetractation`).

**Volume** : `supabase/tests/dossiers-fictifs-volume.sql` (projet de test seulement, après `contacts-fictifs-volume.sql`) ajoute 200 mandats et 50 ventes fictifs, et des étapes de mise en vente en retard.

### Recette de la version 2 (étape 2.11)

Migration `0034_recette_v2`, sans table ni colonne nouvelle : quatre écarts relevés en déroulant un dossier complet.

| Élément | Contenu |
| --- | --- |
| Fonction `mandats_a_echeance` | Écarte les mandats dont une vente en cours a son compromis signé (l'échéancier de la vente prend le relais). Avec une offre acceptée seulement, l'alerte reste |
| Fonction `mandats_checklist_en_retard` | Écarte les mandats dont une vente est en cours ; l'alerte revient si la vente est annulée |
| Déclencheur `mandats_annuler_suivi_estimation` | À la création d'un mandat actif, annule les tâches à faire de la règle `estimation_realisee` de son projet de vente |
| Déclencheur `transactions_annuler_suivi_visite` | À l'ouverture d'une vente (offre acceptée), annule les tâches à faire de la règle `visite_terminee` de son projet d'achat |

Les deux déclencheurs tournent aux droits du compte connecté et ne touchent que ses tâches. Ces annulations ne sont écrites que dans la base : le moteur d'automatisations de l'application (`src/features/automatisations`) ne crée que des tâches.

**Test du dossier complet** : `supabase/tests/dossier-complet.sql` (projet de test seulement) rejoue en tant que compte connecté un dossier du premier contact vendeur aux honoraires et vérifie à chaque pas les tâches créées, les tâches annulées et les alertes (23 vérifications) ; tout est annulé à la fin.

**Recette des indicateurs (V3)** : `supabase/tests/indicateurs-v3.sql` (projet de test seulement) crée un compte temporaire vide, y saisit un jeu fictif connu (neuf contacts, huit biens à « Fauxville », trois campagnes, une vente) et vérifie chaque fonction du pilotage, des zones, des campagnes et de la carte contre des résultats calculés à la main (25 vérifications, détail du calcul dans `docs/recette-v3.md`) ; tout est annulé à la fin. `supabase/tests/mesures-v3.sql` mesure le temps de ces fonctions (médiane de cinq appels) au nom du compte de test.

### Modèles de checklist et mise en vente

Le CRM **ne rédige ni ne diffuse l'annonce** : il suit la mise en vente et vérifie les mentions obligatoires (migration `0024_checklists_mise_en_vente`). Les mentions et délais sont **à faire valider par un juriste**.

| Élément | Contenu |
| --- | --- |
| Colonne `reglages.mention_agent_commercial` | La mention du statut d'agent commercial à reprendre dans les annonces (500 caractères au plus). Vide : aucune annonce ne peut être dite prête |
| Table `checklists_modeles` | Les lignes des modèles, modifiables dans Réglages : `modele` (`mise_en_vente` ou `pieces_vente`), `rang`, `libelle`, `detail`. Mise en vente : `controle` (`annonce`, `diffusion` ; une seule ligne active de chaque, qui ne se retire pas) et `delai_jours` (échéance proposée après la signature ; vide : ni date ni tâche). Pièces : `condition` (`toujours`, `avec_pret`, `sans_pret`, `diagnostics`, `copropriete`, `neuf`, `viager`, `commerce`, `fonds`, `terrain`) et `vigilance`. Retirer une ligne l'archive |
| Table `mandats_checklist` | La checklist de mise en vente d'un mandat : `rang`, `libelle`, `detail`, `controle`, `echeance_le` (facultative : la ligne a alors sa tâche), `faite_le` (vide : à faire), `note`. Retirer une ligne l'archive |
| Colonne `taches.mandat_checklist_id` | La tâche d'une ligne datée (catégorie administratif), liée au vendeur, au bien et au projet de vente ; elle suit la ligne (date, titre, faite, annulée ; une ligne décochée rouvre sa tâche, migration `0055`). Faire la tâche coche la ligne ; un mandat terminé annule les tâches restantes |
| Modèles conseillés | `modele_checklist_conseille` : mise en vente (diagnostics commandés à 2 jours, diagnostics reçus à 15, photos à 7, annonce rédigée à 10, panneau posé à 7, diffusion lancée à 15) et pièces de vente (la liste de l'étape 2.4). `initialiser_modeles_checklists` les donne à un compte qui n'en a pas ; `retablir_modele_checklist` y revient (les lignes de contrôle sont remises à leurs valeurs) |
| Génération | À la signature d'un mandat (`generer_checklist_mandat`) : les lignes du modèle, datées à partir de la signature (pas avant aujourd'hui), au premier jour ouvrable ; la diffusion pas avant le lendemain de la fin de la rétractation. À l'ouverture d'une vente, les pièces du modèle qui concernent son bien et son financement (`piece_concerne_vente`). **Un modèle modifié ne vaut que pour les checklists créées ensuite** |
| Contrôle « annonce prête » | `manques_annonce` : le prix, les honoraires (montant ou pourcentage ; qui les paie est toujours renseigné), les classes DPE et GES du bien (sauf un terrain), la mention d'agent commercial. Le déclencheur `mandats_checklist_verifier` refuse de cocher la ligne `annonce` tant que la liste n'est pas vide, avec la liste dans le message |
| Contrôle « diffusion » | Le même déclencheur refuse de cocher la ligne `diffusion` à une date comprise dans le délai de rétractation d'un mandat signé hors établissement (`fin_retractation_mandat` : 14 jours, prorogé au jour ouvrable), sauf demande expresse du vendeur |

**Calculs** (`src/features/checklists/regles-checklist.ts`, testés) : ce qui manque à l'annonce (`manquesAnnonce`, mêmes règles et mêmes textes que la base) et sa phrase, premier jour de diffusion possible, raison du blocage d'une ligne, avancement, état et phrase d'une ligne, déplacement d'une ligne de modèle, validation des saisies (ligne de checklist, ligne de modèle).

**Écrans.** Fiche d'un mandat : carte **Mise en vente** (« 3 sur 6 », barre d'avancement ; cocher une ligne la note faite aujourd'hui ; une ligne bloquée dit pourquoi, et la cocher ouvre la liste de ce qui manque avec « Compléter le bien », « Modifier le mandat » et « Réglages » ; toucher son nom ouvre la ligne : nom, date d'échéance qui crée une tâche, fait le, note, retrait ; « Ajouter une ligne »). Carte Mandat des fiches bien et projet de vente : l'avancement et la prochaine étape. Réglages : la mention d'agent commercial dans Préférences, et la carte **Modèles de checklist** (choix du modèle, lignes à toucher pour les modifier, flèches pour les déplacer, « Ajouter une ligne », « Revenir au modèle conseillé »). Les deux tables figurent dans l'export complet.

Code : `src/features/checklists/`.

### Automatisations de tâches

Le CRM **crée des tâches et des rappels ; il n'envoie jamais rien** (migrations `0025_automatisations` et `0026_automatisations_parametres`). Une règle = un déclencheur → des tâches.

| Élément | Rôle |
| --- | --- |
| Colonne `reglages.automatisations` | Les écarts aux réglages conseillés, seuls gardés : `{ "<règle>": { "active": false, "delais": { "<délai>": 3 } } }`. Une règle absente est active, avec ses délais conseillés. La base refuse une règle ou un délai inconnu (`automatisations_lisibles`) |
| Colonne `taches.automatisation` | La règle qui a créé la tâche (affichée sur la ligne par « ⚡ Auto · » et le nom court de la règle, et dans la tâche par « Créée par la règle « … », le … ») |
| Colonne `taches.automatisation_cle` | `règle:clé` de l'événement ; index unique par compte : un événement déclenché deux fois ne crée pas de doublon (`on conflict do nothing`) |
| Déclencheur `taches_automatisation_garder` | La seule porte : une tâche d'une règle désactivée n'est pas créée |
| Fonctions `automatisation_active`, `automatisation_delai`, `creer_tache_automatique` | Lire une règle et un délai du compte ; créer une tâche sans doublon |
| Estimation réalisée (`automatiser_estimation`) | Tâche d'estimation cochée faite, ou activité « estimation » du jour : « Envoyer l'avis de valeur » J+2 et « Rappeler le vendeur » J+7 |
| Visite terminée (`automatiser_visite`) | Tâche de visite cochée faite : « Compte rendu de la visite » le jour même (fait d'office si la visite est consignée avec ses retours), puis « Rappeler l'acquéreur » J+1 |
| Acte signé (`automatiser_acte`) | Pour le vendeur et l'acquéreur : avis client J+7, recommandation J+30, nouvelles à 6 mois, anniversaire à 1 an ; vendeur, acquéreur et co-acquéreur passent en veille et clients |
| Règles regroupées | Relance suivante (`boucler_tache`, nouveau paramètre `p_prochaine_automatisation`), compte rendu vendeur (fréquence), alertes de mandat (`mandats_a_echeance`, deux paliers réglables, colonne `premier`), échéancier de compromis (délais réglables, rétractation fixée par la loi), checklist de mise en vente, contacts sans prochaine action (liste de revue) |
| Déclencheur `reglages_automatisations_rattraper` | Une règle réactivée (compte rendu, checklist, échéancier) recrée les tâches manquantes des mandats et ventes en cours |

Les dates sont comptées depuis le jour de l'événement, jamais avant aujourd'hui. Le même calcul existe dans l'application (`src/features/automatisations/regles.ts`, `moteur.ts`, testés) pour la page Réglages → Automatisations (`#/reglages/automatisations`) et pour prévoir la suite dans la boucle de relance.

### Rapprochement acquéreurs-biens

Le calcul se fait **dans la base**, pour rester rapide avec beaucoup de fiches (migrations `0027_rapprochement`, `0028_rapprochement_rapide` et `0029_rapprochement_marge` ; 2 000 projets acquéreurs en 0,17 s sur le projet de test). Le même calcul, critère pour critère, existe dans l'application (`src/features/rapprochement/score.ts`), où il est testé.

| Critère (poids) | Rempli | Proche | Non rempli : le bien est écarté |
| --- | --- | --- | --- |
| Type et type secondaire (20) | Le type est recherché (et le type secondaire, sauf pour un terrain) | — | Autre type ou autre type secondaire |
| Secteur (20) | Un secteur figure au début d'un mot de la commune, du code postal ou de l'adresse (sans accent ni majuscule) | La commune du bien figure dans le secteur (« Oullins centre ») | Aucun secteur ne correspond |
| Budget (30) | Prix au plus égal au budget maximum | Prix dans la marge au-dessus du budget (5 % conseillés, réglable), ou sous le budget minimum | Au-delà de la marge |
| Surface (10) | Au moins la surface minimum (celle du terrain pour un terrain) | Jusqu'à 10 % de moins | Plus de 10 % de moins |
| Pièces (10) | Au moins le nombre voulu (sans objet pour un terrain) | Une de moins | Deux de moins ou plus |
| Indispensables (10, partagés) | Le critère est cité dans la description du bien | — | Jamais : sinon « à vérifier » |

Un critère que l'acquéreur n'a pas précisé est **indifférent** et ne compte pas ; une information absente du bien est **inconnue** et compte pour moitié, comme un critère proche. Score = points obtenus sur points en jeu, de 0 à 100.

| Élément | Rôle |
| --- | --- |
| Fonction `rapprochement_score(bien, projet, marge)` | Le score, la décision et l'état de chaque critère (JSON) |
| Fonctions `acquereurs_correspondants(bien)` et `biens_correspondants(projet)` | Fiches Bien et Projet d'achat : projets actifs avec un budget, biens en mandat, du meilleur score au moins bon. Un bien déjà dans la sélection (proposé, intéressé, à visiter ou refusé) en est écarté, **sauf si son prix est passé sous `prix_propose`** |
| Fonction `rapprochements_nouveaux(jour)` | Bloc Nouveautés : biens en mandat dont le mandat a été signé, ou le prix baissé, depuis 14 jours (réglable), et leurs acquéreurs correspondants. Rien si la règle est désactivée |
| Fonction `proposer_bien_correspondant(projet, bien, titre, motif)` | Le bien entre dans la sélection (ou y est reproposé après une baisse : réponse remise à zéro) et une tâche de relance est créée pour aujourd'hui, liée à l'acquéreur, au bien et au projet. Refusé sans mandat signé |
| Règle `rapprochement` (Réglages → Automatisations) | Active ou non, marge au-dessus du budget (`marge`, 0 à 30 %), durée dans les Nouveautés (`jours`, 1 à 60). La marge vaut aussi pour les fiches |

Code : `src/features/rapprochement/`.

### Modèles de messages

Le CRM **prépare les messages ; il n'envoie jamais rien** (migration `0030_modeles_messages`). Un message part d'un modèle rempli avec les données de la fiche, se relit et se corrige, puis s'ouvre dans l'application de SMS ou de messagerie du téléphone (liens `sms:` et `mailto:`). Une fois parti, il se consigne d'un geste : c'est une activité `sms` ou `courriel` du journal, avec le texte (et l'objet d'un courriel) ; aucune autre table ne garde les envois.

| Élément | Rôle |
| --- | --- |
| Table `modeles_messages` | `nom` (80 caractères), `canal` (`sms` ou `courriel`), `objet` (courriel seulement ; vide : le nom du modèle), `texte` (4 000 caractères), `usage` (le modèle de départ dont il vient ; vide pour un modèle créé), `prospection`. Retirer un modèle l'archive |
| Variables | Entre accolades, lues sans accent ni majuscule : `{prénom}`, `{nom}`, `{civilité}`, `{adresse du bien}`, `{ville du bien}`, `{type du bien}`, `{surface}`, `{prix}`, `{nombre de visites}`, `{date du rendez-vous}`, `{heure du rendez-vous}`, `{lieu du rendez-vous}`, `{signature}` (nom affiché des Réglages) ; pour le compte rendu au vendeur seulement : `{début de la période}`, `{bilan des visites}`, `{évolution proposée}`. Une variable inconnue est refusée à l'enregistrement ; une variable sans valeur reste entre accolades et bloque l'ouverture du message tant qu'elle n'est pas remplacée |
| Modèles de départ | `modeles_messages_conseilles` : confirmation de visite, rappel de rendez-vous, envoi de l'avis de valeur (courriel), compte rendu au vendeur, proposition d'un bien, demande d'avis client, demande de recommandation et prise de nouvelles (ces deux derniers marqués prospection). `initialiser_modeles_messages` les donne à un compte qui n'a encore aucun modèle (même retiré) ; `retablir_modele_message` remet un modèle de départ à son texte conseillé |
| Consentement | Un modèle de prospection n'est jamais proposé à un contact opposé au démarchage ou qui a refusé d'être appelé (`prospectionPermise`) ; la fenêtre dit combien de modèles sont écartés. Règle à faire valider par un juriste |
| Modèle adapté | Une tâche propose son modèle d'office (`usageConseille`) : d'après la clé de sa règle (avis de valeur, avis client, recommandation, nouvelles et anniversaire), une proposition de bien, une visite avec une heure (confirmation), un rendez-vous ou une estimation avec une heure (rappel), une relance d'un contact en veille (nouvelles) |

**Écrans.** Fiche Contact, onglet Activité : « Écrire un message » (le prochain rendez-vous du contact et son bien remplissent les variables). Fenêtre d'une tâche liée à un contact : « Écrire le message », avec le modèle adapté annoncé. Quand le message fait la tâche (avis de valeur, avis client, recommandation, nouvelles, proposition), « Consigner et faire la tâche » ouvre la boucle de relance préremplie (type et texte) : une seule activité au journal, et la suite se prévoit ; « Consigner seulement » ne touche pas à la tâche (confirmation d'une visite à venir). Page du compte rendu au vendeur : le texte préparé suit le modèle « Compte rendu au vendeur » (texte d'origine s'il a été retiré). Réglages → Modèles de messages (`#/reglages/modeles`) : liste, création, modification avec insertion des variables et aperçu sur un contact fictif, retour au texte conseillé, retrait. La table figure dans l'export complet.

Code : `src/features/messages/` (`modeles.ts` testé, `messages.ts`, `FenetreMessage.tsx`).

### Objectifs

Le calcul le plus utile du cadrage part de l'objectif annuel et remonte le pipeline (étape 3.1, migration `0035_objectifs`).

| Élément | Rôle |
| --- | --- |
| Table `objectifs` | Une ligne par compte et par année (`annee`, contrainte unique `user_id, annee`), sans archivage : `honoraires_vises` et `honoraire_moyen` (euros), trois taux saisis en pour cent à une décimale (`taux_contacts_estimations`, `taux_estimations_mandats`, `taux_mandats_ventes`, entre 0,1 et 100), objectifs d'effort par semaine (`effort_appels`, `effort_portes`, `effort_contacts`, `effort_estimations` ; vide : pas d'objectif, ou, pour les contacts et les estimations, le chiffre du calcul). Enregistrée par `enregistrerUnique(…, ['user_id', 'annee'])` |
| Fonction `objectifs_donnees_reelles()` | Droits du compte connecté ; ne renvoie que des nombres. Période : des douze derniers mois, ou depuis la première fiche contact si elle est plus récente, jusqu'à aujourd'hui. Compte les nouveaux contacts (archivés compris, hors fiches absorbées par une fusion), les estimations (activités « Estimation » du journal), les mandats signés (`date_signature`) et les ventes (offre acceptée dans la période, hors ventes annulées) |

**Le calcul** (`src/features/objectifs/calcul.ts`, testé). Ventes = honoraires visés ÷ honoraire moyen ; mandats = ventes ÷ taux mandats → ventes ; estimations = mandats ÷ taux estimations → mandats ; nouveaux contacts = estimations ÷ taux contacts → estimations. Chaque nombre annuel est arrondi à l'unité supérieure et l'étage suivant part de ce nombre arrondi, comme on le ferait à la main. Par mois : ÷ 12 ; par semaine : ÷ 52 (affiché à une décimale). Exemple : 60 000 € ÷ 6 000 € = 10 ventes ; ÷ 50 % = 20 mandats ; ÷ 40 % = 50 estimations ; ÷ 10 % = 500 nouveaux contacts, soit 9,6 par semaine.

**Taux réels.** Proposés dès que la première fiche contact a trois mois (`MOIS_MINIMUM`). Chaque taux réel vaut aval ÷ amont sur la période, à une décimale, plafonné à 100 % ; il manque si l'amont ou l'aval vaut zéro. L'écran montre les deux taux et l'écart en points ; un geste « Prendre » remplace le taux saisi, rien n'est enregistré sans la barre d'enregistrement. Ce sont des flux d'une même période, pas des cohortes : un mandat signé ce mois-ci peut venir d'une estimation de l'an dernier.

**Écran.** Pilotage → Objectifs (`#/objectifs`, `src/pages/Objectifs.tsx`). L'année en cours et la suivante sont proposées ; une année neuve reprend les taux et l'effort de l'année précédente, ou des taux de départ (10 %, 40 %, 50 %), montants vides. « Vider le projet de test » n'efface pas les objectifs (ce sont des réglages).

### Tableau de bord : effort

Première question du tableau de bord : « est-ce que je travaille assez ? » (étape 3.2, migration `0036_tableau_de_bord_effort`). Rien n'est saisi en plus : tout vient du journal d'activité et des fiches contact.

| Élément | Rôle |
| --- | --- |
| Fonction `effort_hebdomadaire(p_semaines default 12)` | Droits du compte connecté ; ne renvoie que des nombres. Une ligne par semaine (lundi au dimanche, jours de Paris), de la plus ancienne à la semaine en cours, **semaines vides comprises, à zéro** (série de semaines générée par la base, puis jointure). Colonnes : `appels` (appels de prospection), `portes` (activités « Porte-à-porte »), `contacts` (fiches créées dans la semaine, archivées comprises, hors fiches absorbées par une fusion, comme pour les objectifs), `estimations` (activités « Estimation »), minutes par type d'activité (`minutes_prospection`, `minutes_rendez_vous`, `minutes_visites`, `minutes_suivi`, `minutes_administratif`) et `sans_duree` (activités sans durée, notes exceptées). Entre 1 et 104 semaines |
| Index `contacts_creation_idx` | `(user_id, created_at)` : compter vite les nouveaux contacts par semaine |

**Appel de prospection.** Le journal n'a pas de case « prospection » : la base la déduit. Un appel (de même un SMS ou un courriel, pour le temps passé) est de prospection s'il n'est lié à aucun projet et que la personne n'avait, ce jour-là, aucun projet vendeur ni acquéreur créé (non archivé) et n'est pas notaire ; ou s'il n'est rattaché à aucune fiche. Une fois le projet ouvert, l'appeler devient du suivi : le compte d'une semaine passée ne change pas quand un prospect devient client. Tous les résultats comptent (joint, messagerie, pas de réponse) : c'est l'effort qu'on mesure.

**Temps passé**, à partir des durées saisies : prospection (porte-à-porte, appels et messages de prospection), rendez-vous (rendez-vous et estimations), visites, suivi des clients (appels et messages qui ne sont pas de prospection), administratif (documents, notes, autres).

**Objectif de la semaine** (`src/features/tableau-de-bord/effort.ts`, testé) : celui de l'année en cours dans `objectifs`. Appels et portes : le chiffre saisi, ou aucun ; nouveaux contacts et estimations : le chiffre saisi, sinon celui du calcul (arrondi au-dessus), comme sur l'écran Objectifs.

**Écrans.** Pilotage → Tableau de bord (`#/tableau-de-bord`, `src/pages/TableauDeBord.tsx`) : quatre tuiles de la semaine en cours avec leur jauge, un petit graphique en colonnes par indicateur sur douze semaines (ligne d'objectif en tirets, semaines atteintes et moyenne ; le tableau des chiffres en dessous), la répartition du temps sur la semaine ou les douze semaines. En tête de l'écran Aujourd'hui, une ligne compacte « Semaine 3/50 appels 1/30 portes… » (`EffortCompact`) mène au tableau de bord.

### Tableau de bord : transformation et revenu

Deuxième et troisième questions du tableau de bord : « est-ce que je transforme bien, combien vais-je encaisser ? » (étape 3.3, migration `0037_tableau_de_bord_transformation_revenu`). Rien n'est saisi en plus.

| Élément | Rôle |
| --- | --- |
| Fonction `pilotage_dossiers(p_visites_depuis default null)` | Droits du compte connecté ; fiches archivées écartées. Une ligne allégée par dossier (colonne `genre`) : `projet_vendeur` (création, jour de l'estimation ou de l'avis de valeur, état, motif de perte), `mandat` (signature, type, état, honoraires — calculés depuis le pourcentage s'ils ne sont pas saisis —, `vendu` : une vente non annulée existe), `vente` (offre acceptée, état, motif d'annulation, honoraires et part, acte prévu et signé, encaissement, compromis, signature du mandat), `offre` (jour, état, acquéreur), `visites` (activités « Visite » regroupées par bien et par jour, depuis `p_visites_depuis`, 13 mois par défaut). Chaque ligne porte l'adresse du bien et le nom du vendeur (ou de l'acquéreur), pour lister les dossiers sans autre lecture |

**Calcul dans l'application** (`src/features/tableau-de-bord/transformation.ts` et `revenu.ts`, testés) : une seule lecture, puis tout se calcule dans le navigateur ; changer de période ne relit pas la base, et chaque chiffre peut lister ses dossiers.

**Transformation, sur une période** (3, 6, 12 derniers mois ou année en cours ; gardée dans l'adresse, `?periode=12m`). Quatre étapes, chacune suivant une cohorte : les dossiers entrés dans l'étape pendant la période, puis ce qu'ils sont devenus.

| Étape | Entrent | Gagnés | Perdus (motif) |
| --- | --- | --- | --- |
| Projets de vente → estimations | projets créés | estimés (ou mandat signé) | projet perdu avant estimation (motif de perte) |
| Estimations → mandats | projets estimés | mandat signé | projet perdu (motif de perte) |
| Mandats → ventes | mandats signés | vente non annulée, ou mandat « vendu » | mandat expiré ou résilié sans vente |
| Ventes → actes | offres acceptées | acte signé | vente annulée (motif d'annulation) |

Le taux = gagnés ÷ (gagnés + perdus) : les dossiers encore en cours n'ont pas dit leur dernier mot. **En dessous de cinq dossiers tranchés, pas de pourcentage** : l'écran écrit « 2 sur 3 » et « trop peu de dossiers tranchés ». L'étape où les dossiers se perdent est celle du taux le plus bas parmi celles qui en ont un. Aussi : part de mandats exclusifs (sur les mandats signés, cinq au moins), visites par offre (trois offres au moins), délai moyen de vente (de la signature du mandat à l'offre acceptée, trois ventes au moins).

**Revenu** (ne dépend pas de la période). Le montant d'une vente est la part du mandataire quand elle est saisie, sinon les honoraires.

- **Honoraires en attente d'acte** : ventes en cours, par date d'acte prévue ; dont compromis signé.
- **Actes signés à encaisser** : ventes signées sans encaissement noté (tuile visible seulement s'il y en a).
- **Encaissé sur l'année** : encaissements notés dans l'année civile, face à l'objectif d'honoraires de l'année.
- **Portefeuille** : mandats actifs sans vente, honoraires du mandat ramenés à la part moyenne du mandataire (ventes où part et honoraires sont saisis), pondérés par le taux mandats → ventes : le taux réel des mandats signés ces 24 derniers mois s'il a cinq mandats tranchés, sinon celui des objectifs de l'année, sinon aucune pondération (dit à l'écran).
- **Projection à 3 et 6 mois**, mois par mois : actes à encaisser aujourd'hui ; ventes en cours à l'acte prévu (sinon offre acceptée + délai offre → acte ; une date dépassée est ramenée à aujourd'hui) ; mandats du portefeuille pondérés, à (le plus tardif de signature + délai mandat → offre et aujourd'hui) + délai offre → acte. Délais : les moyennes mesurées s'il y a trois ventes au moins, sinon 90 jours.

**Écrans.** Pilotage → Tableau de bord, sous le volet Effort : volet Transformation (choix de période, parcours en quatre étapes avec barre gagnés / perdus / en cours, étape signalée, trois motifs de perte les plus fréquents, trois tuiles) et volet Revenu (tuiles, carte « Trésorerie à venir » avec graphique mensuel signé / potentiel et tableau des chiffres). Chaque chiffre mène à `#/tableau-de-bord/<indicateur>?periode=…` (`src/pages/DossiersIndicateur.tsx`) : le chiffre redit en une phrase, puis les dossiers par groupe (perdus, en cours, gagnés ; ou par motif, par type…), chacun ouvrant sa fiche.

### Tableau de bord : sources et hygiène, revue du vendredi

Quatrième et cinquième volets du tableau de bord, et le rituel du vendredi (étape 3.4, migration `0038_sources_hygiene_revue`).

| Élément | Rôle |
| --- | --- |
| Fonction `sources_prospection(p_debut, p_fin)` | Par origine (`source` du contact, ou `non_renseignee`) : contacts créés dans la période (archivés compris, hors fiches absorbées par une fusion), mandats signés et ventes (offre acceptée, non annulée) rapportés à l'origine **du vendeur** (contact du projet de vente), honoraires des ventes (part du mandataire, sinon honoraires) |
| Fonction `demandes_entrantes_delais(p_debut, p_fin)` | Les demandes reçues dans la période : projets d'achat dont la réception est notée (`recue_le`), sinon fiches d'origine « demande entrante » (reçues à leur création). Première réponse : premier échange au journal avec la personne (notes exclues), au plus tôt le jour de la réception, à l'heure notée (sans heure : le moment de la saisie, au plus tard le soir du jour noté) ; jamais avant la réception. 500 au plus |
| Fonction `recommandations()` | Une ligne par contact recommandé (« Recommandé par » renseigné) : prescripteur, jour de la recommandation (création de la fiche), mandats et ventes issus de ses projets de vente, `remercie` : le prescripteur a eu un échange au journal (notes exclues) depuis |
| Fonction `vendeurs_sans_compte_rendu(p_jours default 15)` | Mandats actifs dont le dernier compte rendu envoyé (ou à défaut le début du mandat) date d'au moins `p_jours` jours |
| Fonction `revue_dossiers()` | Les dossiers en cours des trois pipelines (projets de vente et d'achat actifs, ventes en cours), avec leur dernier échange (notes exclues) et leur prochaine tâche à faire, liés au projet ou à son contact (pour une vente : au bien ou à ses deux projets). 300 par pipeline au plus |
| Table `revues` | Une revue terminée par semaine (`semaine` : le lundi, contrainte unique `user_id, semaine`) : `terminee_le`, `note` (5 000 caractères), `plan_prospection` (2 000), `creneaux` (créneaux de prospection bloqués sur la semaine suivante), `chiffres` (figés à la validation, depuis `0065`). Enregistrée par `enregistrerUnique(…, ['user_id', 'semaine'])` : refaire la revue la même semaine la met à jour. Règles d'accès habituelles |
| Colonne `taches.revue_semaine` | La tâche hebdomadaire « Revue de la semaine » : la cocher ou l'ouvrir mène au parcours de la revue. Une seule à faire à la fois (index unique partiel) ; `cloturer_tache` la recopie sur l'occurrence suivante |

Toutes les fonctions s'exécutent avec les droits du compte connecté (règles d'accès par ligne) et ne renvoient que des nombres ou des lignes allégées ; fiches archivées écartées.

**Sources** (`src/features/tableau-de-bord/sources.ts`, testé). Sur la période choisie pour la Transformation. Chacune des sept sources a sa ligne, même à zéro ; « Origine non renseignée » s'ajoute si elle compte. La source qui rapporte le plus : le plus de ventes, puis de mandats, puis de contacts (jamais l'origine non renseignée). Rendement : « 1 mandat pour N contacts ». Demandes entrantes : délai moyen sur les demandes répondues, nombre traité dans l'heure, demandes sans réponse. Recommandations : meilleurs prescripteurs de la période (ventes, puis mandats, puis recommandations) ; remerciements à faire : prescripteurs sans échange depuis une recommandation de moins d'un an (`JOURS_REMERCIEMENT`). Sphère personnelle : fiches d'origine « sphère personnelle » sans échange depuis 90 jours (`JOURS_SPHERE`), lues par `listerPage` (10 montrées, le total compté). Le nom d'une source ouvre la liste des contacts filtrée sur elle.

**Hygiène** (`hygiene.ts`, testé). Contacts sans prochaine action (même compte que la vue de la page Contacts, absences confirmées comprises), tâches en retard (onglet En retard de la page Tâches), vendeurs sans compte rendu depuis 15 jours (page `#/tableau-de-bord/vendeurs-sans-compte-rendu`, chaque ligne ouvrant la préparation du compte rendu). À zéro, un compteur passe au vert.

**Revue du vendredi** (`src/features/revue/revue.ts`, testé ; page `#/revue`, `src/pages/Revue.tsx`). Cinq étapes, vingt minutes : chiffres (effort de la semaine face aux objectifs, note de la revue précédente), pipelines (dossier par dossier, ceux qui demandent un geste d'abord : rien de prévu, action en retard, sans échange depuis 15 jours ; « Prévoir une action » crée une tâche liée au contact et au projet), retards (gestes de la page Tâches, « Tout reporter à lundi »), hygiène, plan de prospection (texte, puis créneaux de la semaine suivante : chacun devient une tâche de catégorie « Prospection » avec heure et durée, donc un rendez-vous de l'agenda ; jours de la semaine suivante seulement, sans chevauchement). La revue en cours (étape, dossiers vus, plan, note, créneaux non bloqués) est gardée dans le navigateur (`localStorage`), pour la semaine en cours seulement. « Terminer la revue » enregistre la ligne `revues`, coche la tâche « Revue de la semaine » de la semaine (la suivante revient vendredi prochain), ou, s'il n'y en a pas et que la case est cochée, la crée pour vendredi prochain.

### Zones de prospection

Rues et zones dessinées. La table est née à l'étape 3.5 (migration `0039_zones`) avec des secteurs, des quartiers et des rues rangés en arbre ; **depuis la migration `0050_zones_nettoyage` (étape I.7), il n'y a plus que deux types, `rue` et `zone`, et plus d'arbre** (voir « Nettoyage », plus bas). Aucun chargement en masse : une rue naît avec le premier bien saisi à son adresse ; aucune fiche de personne ne naît d'une adresse (précaution RGPD), les contacts viennent au premier échange réel.

| Élément | Rôle |
| --- | --- |
| Table `zones` | `nom` (160 caractères), `type` (`rue` ou `zone`), `commune`, `notes` (5 000), `cle` (voie et commune sans accent ni abréviation, calculée par la base). Une rue n'existe qu'une fois par commune (index unique partiel). Règles d'accès habituelles |
| Déclencheur `zones_verifier` | Calcule `cle`, contrôle le contour d'une zone dessinée, refuse qu'une rue qui a des biens soit retirée (message en français). Plus aucune règle d'arbre |
| Colonnes `biens.zone_id`, `adresse_numero`, `adresse_suffixe` | La rue du bien et son numéro (« 3 bis » : 3 et `bis`), tenus par la base : l'application ne les envoie pas (`ValeursBien` les exclut) |
| Déclencheur `biens_rattacher_rue` | À la création d'un bien, et quand son adresse ou sa ville change : découpe l'adresse (`decouper_adresse`), retrouve la rue (`rue_de_l_adresse`, par `cle_voie` et la commune ; sans ville, la rue du même nom dans n'importe quelle commune) ou la crée, et y rattache le bien. Les biens déjà saisis ont été rattachés par la migration |
| Fonctions `decouper_adresse(p_adresse)`, `cle_voie(p_voie)` | « 12 bis, rue des Lilas » → 12, `bis`, « Rue des Lilas » ; « 3-5 place X » → 3 ; « av. St-Exupéry » et « Avenue Saint Exupery » ont la même clé (types de voie abrégés écrits en entier, st et ste en saint et sainte) |
| Fonction `zones_synthese()` | Pour chaque rue ou zone dessinée active : biens actifs (en tout et par statut), contacts liés comptés une fois (propriétaires, vendeurs d'un projet sur un bien de la zone, personnes d'un échange noté sur un bien), dernière action (échange le plus récent sur un bien ou avec un propriétaire), mandats, ventes (non annulées) |
| Fonction `zone_rue_biens(p_zone)` | Les biens actifs d'une rue, avec numéro et dernier échange (sur le bien ou avec un propriétaire, notes comprises) |

#### Zones dessinées : contour et appartenance calculée (phase I, migration `0048_zones_dessinees`)

Une zone peut avoir un **contour** et la base sait en permanence quels biens sont dedans. La référence (règle des bords, validité, cas fixes) est [zones-dessinees.md](zones-dessinees.md). Aucune extension (PostGIS n'est pas installé et n'est pas utilisé).

| Élément | Rôle |
| --- | --- |
| Table `zones` : `type` = `zone`, `contour`, `contour_a_valider` | `zone` s'ajoute à `rue` (les types `secteur` et `quartier` ont disparu à la migration 0050). `contour` : GeoJSON `Polygon`, un seul anneau fermé de positions `[longitude, latitude]` (3 sommets distincts au moins, 500 au plus), vide pour une rue. `contour_a_valider` (faux par défaut) : proposition de la reprise pas encore validée, la zone n'a alors aucun bien. Une zone dessinée a un contour (ou `contour_a_valider`) |
| Déclencheur `zones_verifier` (complété) | Refuse : une rue qui devient zone, une zone qui change de type, un contour mal formé (message en français : « Posez au moins trois points. », « Le tracé se croise… », « Un point du tracé est hors de la carte. », « Le tracé n'entoure aucune surface. », « Le tracé a trop de points (500 au plus). », « Le tracé n'est pas un contour valide. ») |
| Fonction `contour_valide(p_contour)` | Rend le message d'erreur d'un contour, ou rien s'il est valide. Appelée par le déclencheur et par `zone_apercu` |
| Fonction `point_dans_contour(p_latitude, p_longitude, p_contour)` | Pure, `immutable`, sans extension : le point est-il dans le contour ? **Le contour compte comme dedans** (sommet ou côté). Faux sans position ou sans contour valide. Même calcul, dans le même ordre, que `pointDansContour` de l'étape I.2 |
| Table `zone_biens` | `user_id`, `zone_id`, `bien_id` (clé primaire `zone_id, bien_id` ; clés étrangères composites `user_id` + zone et `user_id` + bien, suppression en cascade ; index `user_id, zone_id` et `user_id, bien_id`). Une ligne par bien actif placé dans le contour d'une zone `zone` active au contour validé. **Lecture seule** pour le compte (seul `select` est accordé), écrite uniquement par les fonctions de la base. Déclarée dans `TABLES` (`src/lib/donnees.ts`), jamais écrite par l'application ; **hors de l'export complet** (table dérivée : la base la recalcule) |
| Fonctions `recalculer_zone(p_zone)`, `recalculer_bien(p_bien)` | Exécutées avec les droits du propriétaire de la base, **appelables par les déclencheurs seulement** (aucun droit pour `anon` ni `authenticated`). La première relit les biens du rectangle qui entoure le contour (index `biens_position_idx`) puis les teste exactement ; la seconde teste un bien contre les zones dessinées actives |
| Déclencheurs `zones_recalculer_creation`, `zones_recalculer_modification` | Création d'une zone `zone` ; changement de `contour`, de `type`, de `contour_a_valider` ; archivage ou rétablissement |
| Déclencheurs `biens_recalculer_zones_creation`, `biens_recalculer_zones_modification` | Création d'un bien placé ; changement de `latitude`, `longitude` ou archivage. Un bien sans position, archivé, ou dans une zone archivée n'a aucune ligne |
| Fonction `zones_synthese()` (complétée) | Mêmes colonnes en sortie. Pour une zone `zone` : biens, statuts, contacts, dernière action, mandats et ventes lus par `zone_biens` (les chiffres de deux zones qui se chevauchent ne s'additionnent pas). Pour une `rue` : ses biens (`biens.zone_id`). Depuis la migration 0050 : plus de sous-zones |
| Fonction `zone_rues(p_zone)` | Les rues dont au moins un bien actif placé est dans la zone : `rue_id`, `nom`, `commune`, `biens_dans_la_zone`, `biens_de_la_rue` |
| Fonction `zone_apercu(p_contour)` | Le décompte d'un contour pas encore enregistré (tracé en direct, étape I.2) : `biens`, `rues`, `contacts`, `mandats` et `chevauchements` (liste `zone_id`, `nom`, `biens_communs`). Même règle des bords et même calcul des contacts que `zones_synthese` |
| `vider_donnees_test()` | Vide aussi `zone_biens` |

**Position approximative (D11, migration `0049_zones_position_approximative`).** Un bien dont `position_source` vaut `commune` n'est dans aucune zone dessinée (comme un bien sans position) : `recalculer_zone`, `recalculer_bien` et `zone_apercu` l'écartent, et les déclencheurs de modification suivent `position_source`. `carte_biens()` ajoute à chaque point un neuvième élément, vrai si la position est approximative.

#### Nettoyage (étape I.7, migration `0050_zones_nettoyage`)

| Élément | Rôle |
| --- | --- |
| Types | `zones_type_connu` n'accepte plus que `rue` et `zone`. Un secteur ou un quartier **encore actif** arrête la migration (« reprenez-les d'abord ») ; ceux qui restaient **archivés** (« Ne pas reprendre ») sont supprimés s'ils ne sont référencés par rien (campagne, annonce de pige, activité, bien) et, sinon, gardés, convertis en zone archivée « à valider » (sans contour), pour ne perdre aucun lien |
| Colonne `parent_id` | Retirée, avec `zones_parent_fk`, `zones_pas_sa_propre_parente`, `zones_zone_sans_parent` et l'index `zones_parent_idx` |
| `zones_verifier` | Réécrit sans règle d'arbre |
| `zones_synthese()` | Réécrite sans récursion : une rue lit ses biens (`biens.zone_id`), une zone dessinée lit `zone_biens` ; mêmes colonnes en sortie |

L'imbrication d'une zone dans une autre n'est plus stockée : elle se déduit des biens (`deduireImbrication`, `zones.ts`). Tests (projet de test, étape I.7) : `supabase/tests/zones-contours.sql` (mis à jour : plus de parent ; les types `secteur` et `quartier` sont refusés), `supabase/tests/mesures-zones-i7.sql` (30 000 biens, 50 zones, temps de recalcul, cohérence de 10 zones ; annulé à la fin).

Tests : `supabase/tests/zones-contours.sql` (cas fixes de zones-dessinees.md, projet de test seulement, annulé à la fin ; attend « OK » partout). Les deux tests de sécurité passent sur toutes les tables, `zone_biens` comprise, sans modification : ils parcourent les tables de la base.

L'ordre des numéros (1, 3, 3 bis, 3 ter, 3 A, 4… ; sans numéro à la fin), l'ordre des zones (zones dessinées avant les rues, puis par nom) et les compteurs en mots sont dans `src/features/zones/zones.ts` (testé). Pages : `#/zones` (liste des zones dessinées), `#/zones/:id` (fiche d'une zone ou d'une rue). La fiche d'un bien montre sa rue en lien.

### Campagnes de prospection

Boitage, porte-à-porte, appels et pige (étape 3.6, migration `0040_campagnes`). Aucune collecte automatique d'annonces : chaque annonce de pige est saisie à la main.

| Élément | Rôle |
| --- | --- |
| Table `campagnes` | `nom` (160), `type` (`boitage`, `porte_a_porte`, `appels`, `pige`), `zone_id` (facultatif), `date_debut`, `date_fin` (pas avant le début), `support` (200), `exemplaires` (1 à 1 000 000), `objectif` (500), `notes` (5 000). Règles d'accès habituelles |
| Colonne `contacts.campagne_id` | La campagne qui a fait venir le contact (facultatif) ; une fusion la recopie sur la fiche gardée si elle n'en a pas (déclencheur `contacts_fusion_campagne`, qui déplace aussi les annonces de pige) |
| Colonnes `activites.campagne_id`, `zone_id`, `porte_numero`, `porte_resultat`, `annonce_id` | Une porte frappée est une activité `porte_a_porte` avec sa rue, son numéro et son résultat (`absent`, `pas_interesse`, `a_revoir`, `contact_cree`) ; le numéro et le résultat sont refusés sur un autre type d'activité. Les portes comptent dans le volet Effort du tableau de bord |
| Table `annonces_pige` | `adresse` ou `zone_id` (l'un des deux), `ville`, `type_bien`, `prix`, `lien` (http ou https), `contact_id` (le vendeur, remis à vide si la fiche est retirée), `premier_appel_le`, `dernier_appel_le`, `appels`, `reponse` (`sans_reponse`, `a_rappeler`, `rendez_vous`, `pas_interesse`, `refus_agence`, `deja_vendu`), `rappel_le`, `notes` |
| Fonction `pige_noter_appel(p_annonce, p_reponse, p_rappel_le, p_compte_rendu)` | Note l'appel au journal (avec la campagne et l'annonce) et met à jour l'annonce. Refuse, en français, une annonce sans fiche vendeur, un vendeur opposé au démarchage, ou un vendeur sans accord « oui » et sans motif noté le jour même (`appels_sans_accord`, étape 1.3). Une réponse qui clôt le dossier efface le rappel |
| Fonction `campagnes_bilan()` | Par campagne : portes (par résultat), appels, annonces, rendez-vous, contacts rattachés (fiches non fusionnées), estimations et mandats signés de ces contacts, date de la dernière action |

Le taux de retour d'un boitage (contacts ÷ exemplaires), l'ordre des numéros, le numéro suivant du même côté, les portes à revoir, les rappels proposés (2 jours sans réponse, 7 jours « à rappeler ») et l'ordre des annonces sont dans `src/features/campagnes/campagnes.ts` (testé). Pages : `#/campagnes`, `#/campagnes/:id` (bilan), `#/campagnes/:id/terrain` (mode terrain), `#/pige`, `#/pige/:id`.

### Carte du secteur

Chaque bien connu sur une carte, coloré selon sa situation (étape 3.7, migration `0041_carte_secteur`).

| Élément | Rôle |
| --- | --- |
| Colonnes `biens.latitude`, `longitude`, `position_source` | La position, enregistrée une fois. `position_source` dit d'où elle vient : `numero` (le numéro est reconnu), `rue` (le milieu de la rue), `commune` (le centre de la commune), `manuelle` (placée à la main). Les trois sont vides ou remplies ensemble ; latitude et longitude dans des bornes plausibles |
| Déclencheur `biens_position_adresse` | Quand l'adresse, le code postal ou la ville d'un bien changent sans nouvelle position, la position est effacée : le bien redevient « à placer » plutôt que de rester au mauvais endroit |
| Fonction `carte_biens()` | En une requête, tous les biens non archivés et placés, sous forme compacte (`[id, latitude, longitude, statut, type, zone, dernier échange, propriétaire en veille]`), et le nombre de biens à placer. Le huitième élément (migration 0042, recette V3) dit si l'un des propriétaires du bien, non archivé, est en température Veille. Le dernier échange est le plus récent du journal sur le bien, avec l'un de ses propriétaires, ou une porte frappée (hors « absent ») au même numéro de la même rue. Règles d'accès de l'appelant (`security invoker`), fermée aux visiteurs non connectés. Mesurée à environ 50 ms pour 5 000 biens |
| Index `biens_a_placer_idx` | Les biens encore sans position, pour le bandeau « N biens ne sont pas encore sur la carte » |

**Service d'adresses.** Positions et suggestions viennent de la Base Adresse Nationale, par le service de recherche de la Géoplateforme de l'IGN (`https://data.geopf.fr/geocodage/search`, qui remplace `api-adresse.data.gouv.fr`) : gratuit, sans clé, sous Licence Ouverte, limité à 50 requêtes par seconde et par adresse IP. L'application reste loin de cette limite : une suggestion 300 ms après la dernière frappe, une pause de 200 ms entre deux biens placés d'affilée (500 au plus par appui). **Seuls l'adresse, le code postal et la ville partent vers le service**, jamais un nom, un téléphone ni une note ; le texte est en plus nettoyé de tout ce qui ressemble à un courriel ou à un numéro de téléphone, et la requête part sans cookie ni page d'origine. Une réponse dont le score est sous 0,5 n'est pas retenue : le bien reste à placer, ou se place à la main.

**Fond de carte.** Tuiles d'OpenStreetMap (`tile.openstreetmap.org`), avec la mention « © OpenStreetMap » exigée par leur règle d'usage, affichées par la bibliothèque libre Leaflet, chargée seulement à l'ouverture d'une carte. Les points sont dessinés sur une seule toile et regroupés en bulles (calcul maison, par grille) : 5 000 points restent fluides.

Catégories, filtres (situation, type, zone (une zone dessinée surligne sa surface, une rue ne garde que ses biens), ancienneté du dernier échange : moins de 3 mois, 3 à 12 mois, plus d'un an, jamais), regroupement et résumé des bulles : `src/features/carte/carte.ts` ; lecture des réponses du service, nettoyage du texte envoyé et choix de la position : `adresses.ts` ; placement des biens : `positions.ts` (tous testés). Page : `#/carte`. Dans la fiche d'un bien, onglet Détails, la carte « Position sur la carte » place le bien d'après l'adresse ou à la main (épingle à glisser).

### Commissions et frais

Étape 4.4, migration `0043_commissions_frais`. **Une aide, pas une comptabilité** : la facturation reste hors du CRM ; on constate ce qui est encaissé et dépensé.

| Élément | Rôle |
| --- | --- |
| Colonnes de `transactions` | `honoraires_encaissement_prevu_le` (vide : le jour de l'acte, prévu ou signé ; jamais avant l'acte prévu, vérifié par l'application) et `honoraires_encaisses` (montant réellement reçu, en euros ; seulement avec `honoraires_encaisses_le`). Un encaissement déjà noté se corrige (date et montant) : le déclencheur `transactions_verifier` ne fige que l'état, l'étape et l'acte |
| Table `depenses` | `depense_le`, `categorie` (`publicite`, `diagnostics` — diagnostics offerts —, `abonnements`, `deplacements`, `formation`, `autres`), `montant` **en centimes** (1 à 100 000 000), `note` (500 caractères), `justificatif` (emplacement de la photo, dans le dossier du compte et de la dépense) et `justificatif_taille`. Retirer une dépense l'archive |
| Espace de stockage `justificatifs` | **Privé**, JPEG de 500 Ko au plus. Emplacement `<compte>/<dépense>/<nom>.jpg` ; envoi seulement pour une dépense qui existe ; lecture et suppression dans le dossier du compte ; pas de modification. La photo est compressée dans l'appareil (`compresserPhoto`, 1 600 px, moins de 300 Ko) ; affichée par adresse signée de 15 minutes. Les fichiers ne sont dans aucune sauvegarde, comme les photos des biens |
| Table `trajets` | `trajet_le`, `motif` (200 caractères), `distance` (km au dixième, 0,1 à 5 000), `tache_id` (le rendez-vous lié, facultatif, vidé si la tâche disparaît ; contrainte `taches_user_id_id_unique` ajoutée pour ce lien) |
| `pilotage_dossiers` | Renvoie aussi, pour une vente, `encaisse` et `encaissement_prevu_le` (fonction recréée : ses colonnes changent) |

**Calculs** (`src/features/finances/`, testés) : `montants.ts` (centimes, kilomètres), `commissions.ts` (par vente : prévu = part, sinon honoraires ; date prévue = encaissement prévu, sinon acte signé, sinon acte prévu ; encaissé = montant reçu, sinon prévu ; écart ; année ; douze mois), `synthese.ts` (par mois : encaissé, frais, encaissé moins frais, kilomètres ; frais par catégorie), `export-tableur.ts` (CSV : « ; », virgule décimale, dates JJ/MM/AAAA, marque UTF-8, une ligne par encaissement, dépense ou trajet, puis le total ; une cellule qui commence par = + - @ est précédée d'une apostrophe, pour qu'aucun tableur ne l'exécute comme une formule).

**Tableau de bord.** « Encaissé sur l'année » compte le montant réellement reçu quand il est saisi (`montantEncaisse`) ; la projection de trésorerie place une vente à son encaissement prévu quand il est donné.

**Écrans.** Mon activité → **Commissions et frais** (`#/finances?vue=…&annee=…`, `src/pages/Finances.tsx`) : mention « une aide, pas une comptabilité », année (précédente, en cours, suivante), « Export tableur », onglets Synthèse, Commissions, Frais, Trajets. Bouton « + » : **Nouvelle dépense** (touche F ; sur cette page, le « + » l'ouvre directement). Fiche d'une vente : ligne « Encaissement » (prévu, ou reçu avec l'écart), champ « Honoraires encaissés prévus le » dans « Modifier », montant dans « Honoraires encaissés », « Corriger l'encaissement » une fois la vente conclue. « Vider le projet de test » retire aussi les fichiers des justificatifs.

### Obligations personnelles

Étape 4.5, migration `0044_obligations_personnelles`. Le cadrage (section Conformité) suit deux obligations comme de simples rappels : la formation continue (14 heures par an) et le renouvellement de l'attestation d'habilitation et de l'assurance RCP. **Chiffres à faire valider** : l'objectif et les échéances restent réglables.

| Élément | Rôle |
| --- | --- |
| Colonne `reglages.formation_heures_objectif` | Heures visées par année civile, au dixième (14 par défaut, 0,1 à 200) |
| Table `formations` | `suivie_le` (pas dans le futur, vérifié par l'application), `intitule` (200 caractères), `organisme` (facultatif), `heures` (au dixième, 0,1 à 200), `justificatif` et `justificatif_taille` (photo de l'attestation, mêmes règles que pour une dépense). Retirer une formation l'archive |
| Espace `justificatifs` | Nouvelle règle d'envoi `justificatifs_envoi_formation` : `<compte>/<formation>/<nom>.jpg`, seulement pour une formation qui existe. Lecture et suppression : les règles de l'étape 4.4, par dossier du compte |
| Table `echeances_pro` | `nature` (`habilitation`, `rcp`, `autre`), `libelle` (200 caractères), `fin_le` (dernier jour de validité ; renouveler, c'est la reporter), `note` (500 caractères). Retirer une échéance l'archive |

**Calculs** (`src/features/obligations/`, testés) : `formations.ts` (lecture des heures, compteur de l'année civile, alerte à partir du 1er novembre si l'objectif n'est pas atteint), `echeances-pro.ts` (paliers : 60 jours, 30 jours, dépassée ; phrases ; intitulé proposé selon la nature).

**Alertes d'Aujourd'hui.** Deux groupes : « Échéances professionnelles » (lecture des échéances qui finissent dans 60 jours ou moins ; la clé de l'alerte suit le palier, `echeance_pro_60-…`, `_30-`, `_depassee-` : une alerte reportée revient au palier suivant ; urgente une fois la date dépassée) et « Formation continue » (`formation-<année>`, à surveiller, échéance le 31 décembre, marge de 7 jours ; omise tant que la base n'a aucune fiche, comme le rappel d'export).

**Écran.** Mon activité → **Formation et échéances** (`#/formation?annee=…`, `src/pages/MonActivite.tsx`) : formation continue (compteur, objectif réglable, formations de l'année), échéances professionnelles, résumé des commissions et des frais qui mène à `#/finances`. L'entrée « Commissions et frais » de Plus est remplacée par « Mon activité ». « Vider le projet de test » retire aussi les photos des attestations.

### Synchronisation de l'agenda

**Sens unique : du CRM vers l'agenda du téléphone** (étape 2.9). Rien de ce qui est fait dans l'agenda ne revient dans ImmoCRM ; l'interface le dit partout où l'agenda apparaît (`SENS_UNIQUE`).

| Élément | Rôle |
| --- | --- |
| `src/features/agenda/ics.ts` | Fabrique les fichiers iCalendar (`.ics`, RFC 5545) : en-tête, fuseau `Europe/Paris` avec ses règles d'heure d'été (l'heure de la base, celle de Paris, est écrite telle quelle : l'agenda la place juste l'été comme l'hiver), un événement par rendez-vous (`UID` = identifiant de la tâche, `SEQUENCE` qui grandit à chaque modification), lignes pliées à 75 octets. Durée absente : 30 minutes (comme l'écran Aujourd'hui). Aucun import : le fichier est **copié à l'identique** dans `supabase/functions/agenda/ics.ts`, et un test échoue si les deux diffèrent |
| « Ajouter à mon agenda » (`BoutonAgenda.tsx`) | Fichier `.ics` d'un rendez-vous (tâche avec une heure), fabriqué dans l'appareil : titre, début et fin, lieu (le lieu saisi, sinon l'adresse du bien, sinon celle du contact), lien vers la fiche du bien, sinon du contact, sinon la page Tâches. Fenêtre d'une tâche à faire avec une heure ; ligne dépliée d'un rendez-vous de l'écran Aujourd'hui |
| Table `agenda_flux` (migrations `0031_agenda`, `0032_agenda_droits_du_compte`) | Une ligne par compte : `jeton` (64 caractères hexadécimaux ; vide : flux coupé), `jeton_cree_le`, `adresse_site` (pour les liens vers les fiches), `derniere_lecture_le` (dernière lecture par un agenda, à 5 minutes près). Le déclencheur `agenda_flux_tirer_jeton` **tire lui-même tout nouveau jeton** (256 bits, `gen_random_bytes`), quelle que soit la valeur envoyée : personne ne peut en choisir un. Laissée **hors de l'export complet** (`TABLES_NON_EXPORTEES`) |
| Fonctions `regenerer_jeton_agenda(adresse_site)`, `couper_flux_agenda()` | Droits du compte connecté. Régénérer rend l'ancien lien inutilisable aussitôt ; couper les rend tous inutilisables |
| Fonction `flux_agenda(jeton)` | Réservée au rôle `service_role` (ni visiteur ni compte connecté) : les rendez-vous du compte dont le jeton est donné, des 30 derniers jours et à venir, ni annulés ni archivés (2 000 au plus), avec **le strict nécessaire** : titre, catégorie, date, heure, durée, lieu, lien. Ni motif, ni téléphone, ni courriel, ni note. Jeton inconnu : `null` |
| Fonction Supabase (Edge Function) `agenda` | `https://<projet>.supabase.co/functions/v1/agenda/<jeton>.ics`, déployée **sans vérification de session** (`verify_jwt` désactivé : un agenda ne sait envoyer aucun identifiant ; le jeton est la protection). Appelle `flux_agenda` avec la clé que Supabase lui fournit (`SUPABASE_SECRET_KEYS`, sinon l'ancienne `SUPABASE_SERVICE_ROLE_KEY`) : aucun secret dans le dépôt. Répond `text/calendar` (200), 404 sans dire pourquoi pour un jeton inconnu, régénéré ou coupé, 405 pour autre chose qu'une lecture. Code : `supabase/functions/agenda/` |

Offre gratuite (vérifiée dans la documentation de Supabase le 10/12/2026) : 500 000 appels de fonction par mois et 100 fonctions par projet ; un agenda qui se relit toutes les heures en fait environ 750 par mois.

Après une modification de `ics.ts` ou de la fonction : recopier `src/features/agenda/ics.ts` dans `supabase/functions/agenda/`, puis redéployer la fonction `agenda` (connecteur Supabase, `deploy_edge_function`, `verify_jwt` à faux) sur le projet de test, et sur le projet réel avec l'accord de l'utilisateur.

### Hygiène des données

Étape 4.6, migration `0045_rappels_hygiene_donnees`. Le rappel du matin par courriel qu'elle ajoutait (avec `0046_pg_net_schema_extensions`) a été retiré par `0047_retrait_rappel_matin` (décision du 13/12/2026 : l'application n'envoie aucun courriel).

| Élément | Rôle |
| --- | --- |
| Colonnes `reglages.inactives_mois`, `reglages.tri_inactives_le` | Durée sans échange retenue pour les fiches inactives (6 à 120 mois, 36 par défaut) ; jour du dernier tri noté |
| Fonction `fiches_inactives(avant, limite)` | Fiches (archivées comprises, ni fusionnées ni anonymisées) dont le dernier échange est antérieur à `avant`, les plus anciennes d'abord, avec leurs ventes (`contact_ventes` : nombre, en cours, date de la dernière) et le total |
| Fonction `anonymiser_contact(id)` | Droits du compte connecté. Refusée si une vente est en cours ou date de moins de 5 ans. Efface identité, coordonnées, adresse, notes, comptes rendus, titres et motifs des tâches (les tâches à faire sont annulées), détails des projets et des offres, motif de la vente, agences consultées et critères écrits des projets (depuis `0060` ; un motif exigé par l'étape devient « Autre » sans précision, depuis `0063`), textes de l'historique, numéros des appels sans accord et, depuis `0066`, textes des tâches et échanges reliés au seul projet, des conditions suspensives et des lignes ajoutées à la main aux listes de mise en vente et de pièces, et fait de même pour les fiches fusionnées. Garde le type, les rôles, la source, la température, les dates et les liens : les statistiques restent justes |
| Fonction `usage_supabase()` | Taille de la base, nombre et poids des fichiers du compte (Réglages → Usage de Supabase, avertissement à 80 % des limites gratuites : 500 Mo de base, 1 Go de fichiers) |

**Écrans.** Réglages → **Usage de Supabase** (remplace « Stockage des photos »). Mon activité → **Fiches inactives** (`#/fiches-inactives`) : durée (1, 2, 3 ou 5 ans), prospects et contacts d'un côté, clients ayant une vente de l'autre ; relancer, anonymiser, supprimer ; « J'ai fait le tri ». Alerte « Tri des fiches inactives » dans Aujourd'hui, à surveiller, tous les 91 jours s'il reste une fiche inactive.

### Consentement et RGPD des contacts

Ces règles traduisent la section Conformité du cadrage. Elles sont **à faire valider par un juriste**.

| Élément | Rôle |
| --- | --- |
| Colonnes `collecte_origine`, `collecte_date` | Comment et quand les données ont été obtenues ; la date vaut le jour de création si rien n'est saisi |
| Colonnes `accord_appel`, `accord_appel_date`, `accord_appel_preuve` | Accord pour être appelé : `oui`, `non` ou `inconnu` (par défaut). La base refuse un `oui` sans date ni preuve |
| Colonne `client_existant` | Un contrat est en cours : motif proposé d'office pour appeler, à confirmer à chaque appel |
| Colonnes `opposition_demarchage`, `opposition_demarchage_date` | La personne s'oppose à toute prospection : l'appel est bloqué même avec un accord |
| Colonne `dernier_contact_le` | Date du dernier échange connu, calculée par un déclencheur ; sert au tri des fiches inactives (étape 4.6) |
| Colonne `anonymise_le` | Jour où la fiche a été anonymisée (étape 4.6) ; elle sort alors des fiches inactives |
| Table `appels_sans_accord` | Un appel passé sans accord enregistré : contact, numéro, motif (`client_existant`, `appel_entrant`, `professionnel`, `autre`) et précision |
| Fonction `supprimer_contact_definitivement(id)` | Droit à l'effacement : vide d'abord les textes des dossiers (depuis `0066`), puis supprime la fiche, les fiches fusionnées dans celle-ci et, en cascade, tout ce qui leur est lié |
| Fonction `effacer_textes_contact(fiches)` | Droits du compte connecté (migration `0066`). Vide les textes libres des dossiers de ces fiches et annule leurs tâches à faire ; dates, types et montants gardés. Appelée par `anonymiser_contact` et `supprimer_contact_definitivement`, qui suspendent l'historique. Toute nouvelle colonne de texte libre liée à un dossier doit y être ajoutée : `supabase/tests/vie-privee.sql` cherche un mot repère dans toutes les tables (projet de test seulement, annulé à la fin) |

**Blocage de l'appel.** La règle est une fonction pure, `droitAppel` (`src/features/contacts/consentement.ts`) : l'appel direct n'est proposé que si l'accord vaut `oui` et qu'il n'y a pas d'opposition. Sinon la fiche affiche un avertissement ; pour passer outre, il faut indiquer un motif, enregistré dans `appels_sans_accord` **avant** que le numéro ne soit proposé. Ce blocage est une aide à la conformité faite par le site, pas une barrière technique : le numéro reste lisible sur la fiche.

**Date du dernier contact.** La plus récente parmi : la date de collecte, la date de l'accord ou du refus, la date d'opposition, les appels sans accord et les activités du journal liées au contact (sauf les notes, et sauf les activités retirées). L'application ne l'envoie jamais. Toute autre table qui enregistrerait un échange avec un contact doit être ajoutée au calcul, dans la fonction `contacts_maj_dernier_contact`, et déclencher le recalcul comme le font `appels_sans_accord` et `activites`.

**Export (droit d'accès).** `src/features/contacts/export-contact.ts` fabrique un fichier texte avec toutes les colonnes de la fiche, les appels sans accord, les biens, les projets de vente, les projets d'achat (avec les biens proposés), les tâches, le journal d'activité (comptes rendus de visite compris), les annonces de pige, les notes de mandat, de mise en vente et de vente (la note de vigilance exceptée, art. L. 561-45 du code monétaire et financier), les trajets liés à ses tâches, l'historique des changements et les anciennes fiches fusionnées. Un test échoue si une colonne de `contacts` n'y figure pas. Toute nouvelle table liée aux contacts doit être ajoutée à `rassemblerDonneesContact` et au fichier.

**Suppression définitive (droit à l'effacement).** Elle est refusée pour une personne qui a pris part à une vente non annulée (migration `0053_suppression_avec_vente`) : la fiche se conserve, puis s'anonymise. Sinon elle supprime ses fiches et vide les textes de ce qui reste avec le bien ou la vente annulée (mandat, avenants, comptes rendus, échéances, pièces, prix, pige ; migration `0066`) ; le lien « recommandé par » des autres contacts est vidé. Deux limites à connaître : les sauvegardes automatiques de Supabase gardent les données supprimées jusqu'à leur expiration, et un nom cité dans les notes d'une autre fiche, dans une note de revue, ou dans un échange ou une tâche reliés au bien seul n'est pas retrouvé.

Chaque domaine range ses propres fonctions dans `src/features/<domaine>` (exemple : `src/features/reglages/reglages.ts`), bâties sur cette couche. Pour les tests, `src/lib/faux-client.ts` simule Supabase sans réseau.

### Historique des changements

Phase J, migrations `0060_historique_contacts` (socle et contacts), `0061_historique_biens_projets` (biens, projets de vente et d'achat, biens proposés) et `0062_historique_mandats_ventes` (mandats, ventes, tâches, alertes, pige, zones, campagnes, objectifs, échéances et réglages). `0063_listes_propositions` ajoute les listes de propositions, le motif d'un prix et la date d'un prix effacé (test : `supabase/tests/listes-propositions.sql`, projet de test seulement, annulé à la fin). Règles, colonnes suivies et mode d'emploi du déclencheur : [historique.md](historique.md).

| Élément | Rôle |
| --- | --- |
| Table `historique` | Une ligne par changement noté : objet (table) et son identifiant, champ, ancienne et nouvelle valeur (JSON), jour de Paris, origine (`fiche`, `echange`, `automatisation`, `fusion`), personne concernée. Lecture seule |
| Déclencheur `a_historique`, fonction `noter_historique()` | Commun à toutes les tables suivies ; seul à ajouter des lignes. Un **événement** laisse une ligne par changement ; une **valeur**, une ligne par jour, retirée si elle revient à son point de départ |
| Déclencheurs `a_historique_fusion`, `a_historique_anonymisation`, `a_historique_suppression` (sur `contacts`) | Rattachent l'historique à la fiche gardée ; vident les textes ; retirent l'identifiant supprimé chez les autres contacts |
| Fonction `changer_temperature_echange(id, temperature)` | Température changée en consignant un échange sans tâche à clore : garde l'origine « échange » |
| `src/features/historique/historique.ts` | Lecture et mise en phrase, pour l'export d'un contact (ses projets, biens proposés, tâches, alertes et appels de pige compris) |
| `src/features/historique/passages.ts` | Passages d'étape, sorties et reprises, durée de chaque étape d'un projet : fonctions pures |
| `src/features/historique/reports.ts` | Reports d'une tâche ou d'une alerte, sans ceux qui ont été annulés ; date d'origine : fonctions pures |
| `src/features/historique/lecture.ts`, `fil-changements.ts` | Lecture pour l'écran : par fiche (200 lignes par page) et pour le Journal (50 par page) ; voir [historique.md](historique.md), « Montrer l'historique dans une fiche » |
| Fonctions `prive.historique_deja_note` et `prive.historique_tri` | Écartent un changement déjà gardé ailleurs (avenant, date recopiée entre la vente et son échéancier) ; comptent les fiches d'un tri |

Ces fonctions de déclencheur s'exécutent avec les droits de leur propriétaire (`security definer`), fixent leur `search_path` et ne sont pas appelables par l'application. Une restauration ne crée aucune ligne : elle suspend les déclencheurs.

### Photos régulières des chiffres

Étape J.6, migration `0065_photos_chiffres`. Une « photo » est un relevé de chiffres à une date, sans aucun nom (rien à voir avec les photos d'un bien). Contenu et règles : [historique.md](historique.md), « J.6 ». Test : `supabase/tests/photos-chiffres.sql`, projet de test seulement, annulé à la fin.

| Élément | Rôle |
| --- | --- |
| Table `photos_chiffres` | `genre` (`revenu`, `hygiene`, `zone`), `periode` (lundi, ou premier du mois pour une zone), `zone_id`, `chiffres` (JSON). Une seule par compte, genre, période et zone. Lecture et ajout seulement ; supprimée avec sa zone ou son compte |
| Déclencheur `photos_chiffres_verifier` | Refuse une photo d'une autre période que celle en cours à Paris, et fixe le moment de la prise. Suspendu pendant une restauration |
| Colonne `revues.chiffres` | Effort, objectifs et hygiène figés à la validation de la revue ; vide pour les revues d'avant |
| `src/features/photos-chiffres/ouvertures.ts` | Quand prendre : cinq secondes après chaque ouverture, une fois par période, jamais hors connexion, sans rien afficher |
| `src/features/photos-chiffres/photos-chiffres.ts` | Quoi prendre : ce qui manque, avec `calculerRevenu`, `lireHygiene` et `lireEtatZones`. Chargé à la demande |
| `chiffresDeRevue` (`src/features/revue/revue.ts`) | Les chiffres à figer avec la revue, ou rien si l'un manque |

### Sauvegardes et export complet

L'offre gratuite de Supabase ne sauvegarde rien. Deux mécanismes s'en chargent (guide pour l'utilisateur : [sauvegarde.md](sauvegarde.md)) :

| Élément | Rôle |
| --- | --- |
| `src/features/sauvegarde/export-complet.ts` | Export complet depuis Réglages : toutes les tables de `TABLES`, archives comprises, lues par lots de 1 000 lignes triées par `id`, dans un fichier JSON (`format`, `version_format`, `application`, `projet`, `exporte_le`, `remarques`, puis `tables.<nom>.nombre` et `.lignes`). Une nouvelle table y entre d'elle-même ; elle doit seulement recevoir un libellé dans `LIBELLES_TABLES` (TypeScript le rappelle) |
| `src/features/sauvegarde/rappel-export.ts` | Rappel dans les Alertes de l'écran Aujourd'hui quand le dernier export a 7 jours ou plus (jours de Paris), ou qu'il n'y en a jamais eu |
| Colonnes `dernier_export_le`, `derniere_sauvegarde_le` (table `reglages`, migration `0017_sauvegardes`) | Moment du dernier export (inscrit par l'application, `noterExport`) et de la dernière sauvegarde automatique (inscrit par le workflow) |
| `.github/workflows/sauvegarde.yml`, `.github/workflows/maintien.yml`, `supabase/sauvegarde/` | Sauvegarde hebdomadaire chiffrée du projet réel (`supabase db dump` des données du schéma `public`, structure, inventaire ; 7-Zip AES-256) et maintien en activité quotidien |
| `.github/workflows/restauration.yml` | Restauration à la main : vide les tables du schéma `public`, recharge les lignes déclencheurs suspendus, puis remplace `user_id` par l'unique compte du projet cible, en une transaction |

Conséquences pour toute nouvelle table : elle doit avoir une colonne `id` (tri de l'export) et `user_id` (rattachement lors d'une restauration), comme le veulent déjà les conventions ci-dessus. Les fichiers du stockage (photos des biens, justificatifs) ne sont dans aucune sauvegarde.

### Apparence

La page Apparence (menu Plus) garde les **thèmes du compte** dans la colonne `apparence` de `reglages` (migration `0018_apparence`) : un objet JSON `{ theme_choisi, themes: [{ id, nom, couleurs: { clair, sombre }, police, taille, arrondi }] }`, borné à 64 Ko par une contrainte. C'est l'exception à la règle « une valeur choisie dans une liste fermée est une colonne de texte » : un thème est un petit ensemble de réglages qu'on lit et qu'on écrit d'un bloc, une ligne par compte. Le contrôle se fait à la lecture (`lireApparenceCompte`, `src/features/apparence/themes.ts`) : une couleur qui n'est pas « #rrggbb », une police, une taille ou un arrondi inconnus sont remplacés par la valeur d'origine ; un thème choisi qui n'existe plus ramène à « Standard ». Lecture et écriture : `lireApparence` et `enregistrerApparence` (`src/features/reglages/reglages.ts`, par `lister` et `enregistrerUnique`).

Le **mode** (auto, clair, sombre) et le **zoom** sont propres à chaque appareil : ils vivent dans la mémoire du navigateur (`immocrm.apparence.appareil`), comme le dernier thème en service (`immocrm.apparence.theme`), gardé pour l'afficher dès le démarrage. Rien de cela n'est une donnée de client. La colonne est dans l'export complet et les sauvegardes avec le reste de `reglages`.

### Types TypeScript

`src/lib/types-base.ts` décrit les tables. Il est **généré** à partir du projet de test, jamais écrit à la main. Après chaque migration, Claude Code :

1. le régénère par le connecteur Supabase et remplace le contenu du fichier, en gardant l'en-tête ;
2. lance `npm run format` ;
3. déclare la nouvelle table dans `TABLES` (`src/lib/donnees.ts`) — TypeScript refuse de construire le site si elle manque.
4. déclare toute nouvelle fonction dans `FONCTIONS` (même fichier), en disant si elle écrit.

## Test ou réel ?

L'application reconnaît le projet de test à son adresse (`src/lib/environnement.ts`). Tout autre projet est traité comme le projet réel, par prudence. **Réglages** l'affiche en grand : **TEST** ou **RÉEL**.

## Données fictives

`src/lib/donnees-fictives.ts` fabrique des personnes inventées, reconnaissables au premier coup d'œil :

| Donnée | Ce qui la rend clairement fausse |
| --- | --- |
| Nom | Noms de famille factices : Fictif, Exemple, Factice, Spécimen… |
| Téléphone | `06 39 98 xx xx`, tranche réservée aux œuvres de fiction : aucun abonné |
| Courriel | Domaine `exemple.invalid`, qui ne peut recevoir aucun message |
| Adresse | `00000 Villefictive`, rue de l'Exemple, avenue du Test… |

L'ajout dans la base passe par une seule fonction, `insererDonneesFictives`, qui **refuse d'agir ailleurs que sur le projet de test**. La carte « Données fictives » de la page Réglages n'apparaît que sur le projet de test. Son bouton ajoute 12 contacts fictifs (personnes et sociétés, tous étiquetés « fictif », avec des situations de consentement variées : accord inconnu, accord prouvé, refus, client existant, opposition), 6 biens, 2 mandats (un exclusif de 3 mois qui finit dans 29 jours, présent dans les alertes d'échéance, avec un avenant de baisse de prix, sur l'appartement en mandat, celui de la visite fictive ; un simple signé le jour même au domicile du vendeur, sur l'appartement neuf, dont la diffusion est bloquée), 6 tâches datées à partir du jour même (une par vue, un rendez-vous avec heure et lieu, une tâche mensuelle, un créneau de prospection hebdomadaire), 4 projets vendeurs (un à chacune des quatre premières étapes, deux du même vendeur, trois avec une relance liée), 3 projets acquéreurs (une demande de portail du jour avec son bien concerné et son appel de qualification ; une recherche en sélection avec un co-acquéreur et deux biens proposés, l'un intéressant, l'autre refusé ; une recherche aux visites, menée par le vendeur des deux premiers projets vendeurs, avec une visite faite et son compte rendu, et une contre-visite planifiée) et 8 activités du journal, du jour même à trois semaines en arrière (appels aux résultats variés, SMS, courriel, une visite et une estimation liées à un contact et à un bien, du porte-à-porte sans fiche, une note sur un bien), puis un lot « Parcours de projets » (`JEU_PARCOURS_PROJETS` : un projet de vente passé par trois étapes, perdu et repris ; un projet d'achat dont un bien passe d'« intéressé » à « refusé » ; leur historique est daté du jour), un lot « Suivi des dossiers » (`JEU_SUIVI_DOSSIERS` : une offre négociée en quatre tours, une vente dont l'acte est repoussé deux fois, une tâche aussi, une annonce de pige avec deux appels sans réponse) et un lot « Journée » pour l'écran Aujourd'hui (une estimation à 14 h 30 sans lieu, dont l'adresse vient du bien ; un rappel à heure fixe ; une relance en retard de 6 jours et une du jour, avec leur motif ; une tâche administrative en retard sans fiche ; un vendeur nouveau, sans prochaine action, dont le projet dort depuis 25 jours) ; chaque appui en ajoute autant. Le lot « Zones d'Oullins » (`JEU_ZONES_OULLINS`) crée 2 secteurs, 3 quartiers et 8 rues rangés dedans, sans contour dessiné : le cas d'un territoire à convertir dans `/zones/reprise` ; il ne s'ajoute qu'une fois. Le jeu complet des zones (biens placés, campagnes, contacts) reste le script `supabase/tests/zones-fictives-oullins.sql`. Chaque étape qui crée une table ajoute son lot à la liste `JEUX_FICTIFS`.

Un second bouton de la même carte, **« Remplir l'écran Aujourd'hui »**, ajoute seulement le cas d'essai « Aujourd'hui chargé » (`JEU_AUJOURDHUI_CHARGE`, à part de `JEUX_FICTIFS`) : 6 contacts étiquetés « fictif » et « aujourd'hui chargé » (deux vendeurs, deux acquéreurs, un vendeur-acquéreur, un prospect sans rôle, tous d'accord pour être appelés), le dernier échange de cinq d'entre eux (rendez-vous il y a 8 jours, appel sur messagerie hier, SMS du jour, visite il y a 20 jours, courriel il y a 3 jours) et 22 tâches : **17 en retard**, dont 8 relances (bloc « À rappeler ») et 9 autres (groupe « En retard » du bloc Tâches), et **5 du jour** (un rendez-vous à 14 h 30 dans l'agenda, 2 relances, 2 tâches). Un test vérifie cette répartition avec la règle de l'écran (`blocDeTache`). Les totaux de la page Tâches et de l'écran comptent aussi les tâches des autres lots déjà présents.

Un troisième bouton, **« Simuler une activité »**, remplit le projet comme si l'application servait tous les jours depuis quatre mois (lot `JEU_ACTIVITE_SIMULEE`, `src/lib/activite-simulee.ts`, étiquettes « fictif » et « activité simulée ») : 48 contacts (vendeurs, acquéreurs, vendeurs-acquéreurs, prescripteurs, études de notaires, prospects), 20 biens et leurs propriétaires, 4 mandats (un vendu, un signé à domicile avec demande expresse) et 2 avenants de baisse de prix, 17 projets vendeurs et 13 projets acquéreurs à toutes les étapes (gagnés, perdus, à recontacter compris), environ 160 échanges au journal (visites avec compte rendu, porte-à-porte, estimations, signatures) et 72 tâches (7 relances en retard, 9 pour aujourd'hui dont 4 à heure fixe, la suite des semaines, 2 tâches récurrentes, des tâches faites et une annulée), avec 2 projets endormis et 6 contacts sans prochaine action. Le plan est calculé par une fonction pure (`planActiviteSimulee`, testée : étapes possibles, aucune date à venir dans le journal, aucun bien avec deux projets actifs), puis enregistré en une quinzaine de requêtes groupées (`creerPlusieurs`). Il vaut mieux l'utiliser sur un projet vidé : les compteurs de l'écran Aujourd'hui sont alors exactement ceux du lot.

### Remise à zéro du projet de test

**« Vider le projet de test… »** (même carte, partie « Repartir de zéro ») efface **toutes** les données du compte connecté, fictives ou non, essai de volume compris : contacts, biens, photos, prix, projets, mandats, avenants et comptes rendus, offres et leurs tours, ventes, biens proposés, journal, tâches, appels sans accord, priorités du jour, historique, photos régulières des chiffres. Les réglages (seuils, couleur, apparence) restent. Deux confirmations, dont la saisie du mot VIDER.

Déroulement (`src/lib/remise-a-zero.ts`) :

1. Les fichiers des photos et leurs vignettes sont retirés du stockage, par lots de 100 (la règle de suppression du stockage exige que le bien existe encore).
2. La fonction de la base `vider_donnees_test()` efface les lignes, table par table dans l'ordre des liens, en une seule opération : tout ou rien. Elle renvoie le nombre de lignes effacées.

**Double garde-fou.** Le bouton n'existe que sur le projet de test, et la fonction elle-même refuse d'agir (« Les données ne peuvent être vidées que sur le projet de test. ») si la base ne porte pas la **marque du projet de test** : une ligne de la table `prive.projet_de_test`, dans un schéma que l'application ne peut ni lire ni écrire. La marque est posée une fois, à la main, par `supabase/tests/marquer-projet-test.sql`, sur le seul projet de test (le script refuse une base qui contient plus de 20 fiches non fictives). **Ne jamais lancer ce script sur le projet réel** : sans la marque, la migration 0019 y est inoffensive.

**Exception aux règles d'accès.** `vider_donnees_test` est la seule fonction appelable par l'application qui s'exécute avec les droits de son propriétaire (`security definer`), pour lire la marque cachée. Elle ne touche que les lignes où `user_id = auth.uid()`, refuse sans session, n'est pas ouverte aux visiteurs non connectés et fixe son `search_path`. Les alertes de sécurité de Supabase la signalent (fonction exécutable par un compte connecté) ainsi que la table de la marque (règles d'accès activées sans aucune règle) : c'est voulu.

Exception : l'essai de volume de l'étape 1.2 (30 000 contacts, pour mesurer les temps de réponse) est un script SQL, `supabase/tests/contacts-fictifs-volume.sql`, lancé par Claude Code sur le seul projet de test. Ses fiches portent l'étiquette « essai de volume » ; leurs téléphones viennent des tranches réservées aux fictions (06 39 98, 01 99 00, 02 61 91). Le script refuse de tourner sur une base qui contient plus de 20 fiches non fictives.

L'essai de volume de la carte (étape 3.7) est un autre script, `supabase/tests/biens-fictifs-volume.sql`, lancé sur le seul projet de test, avec les mêmes garde-fous : 5 000 biens fictifs (200 voies inventées dans 5 villes inventées, code postal 00000, positions tirées autour d'un point du centre de la France) et environ 2 700 échanges fictifs. Leur description commence par « Bien fictif, créé pour l'essai de volume de la carte. » ; l'en-tête du script donne la commande pour les retirer. Les biens des boutons de la carte « Données fictives » reçoivent eux aussi une position inventée (`positionFictive`), pour que la carte ne soit pas vide.

Les essais des zones dessinées (phase I) ont leur propre jeu, `supabase/tests/zones-fictives-oullins.sql`, lancé sur le seul projet de test, avec les mêmes garde-fous (un seul compte, au plus 20 fiches non fictives, refus s'il est déjà chargé) : 17 biens autour d'Oullins (69600) dont un groupe de 6 biens proches, un groupe de 2, 4 isolés, 2 en position approximative « centre de la commune » et 3 sans position ; 5 zones dessinées (Nord et Sud en contiennent trois) et les rues des biens ; 6 campagnes rattachées à une zone, une rue ou aucune zone, avec 2 annonces de pige ; 9 contacts fictifs liés (propriétaires et retours de campagne, avec des consentements variés) et 3 échanges. Les rues et voies sont inventées, seules la commune et les points de la carte sont réels. Les zones dessinées à la main ne sont pas touchées. L'en-tête du script et son bloc « RETRAIT » donnent la commande pour tout retirer.

Cette protection est un garde-fou contre une fausse manœuvre, pas une barrière de sécurité : c'est un contrôle fait par le site. Elle évite de mélanger du faux aux vraies fiches.

## Test de sécurité

**Ce qu'on vérifie :** une requête sans session ne renvoie aucune ligne, et un compte connecté ne voit que ses propres lignes.

**Quand :** après chaque migration, sur le projet de test puis sur le projet réel. La recette de chaque version y ajoute le test d'écriture.

### Dans Supabase (test complet)

1. Ouvrir le projet dans Supabase, puis **SQL Editor**.
2. Coller tout le contenu de `supabase/tests/securite-acces.sql` et cliquer sur **Run**.
3. Lire le tableau : une ligne par table de l'application.

| Colonne | Valeur attendue |
| --- | --- |
| `regles_activees` | `true` |
| `nb_regles` | 3 ou plus (4 pour `contacts` et `biens_photos`, qui ont une règle de suppression ; 2 pour `photos_chiffres`, sans modification ; 1 pour `historique` et `zone_biens`, en lecture seule) |
| `vues_sans_session` | `refus` (ou `0`) |
| `vues_par_un_autre_compte` | `0` |
| `verdict` | `OK` |

Le test se met tour à tour à la place d'un visiteur sans session, puis d'un compte connecté qui n'est pas le vôtre, et compte ce que chacun parvient à lire. Il ne modifie rien et n'affiche le contenu d'aucune fiche. Si une table est vide, le verdict le précise : refaire le test après y avoir enregistré une ligne, sinon « aucune ligne visible » ne prouve rien.

Les espaces de stockage passent la même épreuve : leurs lignes s'appellent « stockage : photos-biens ». Le test y vérifie en plus que l'espace est bien privé.

Tout verdict commençant par `ÉCHEC` est une faille : ne plus rien enregistrer dans la table concernée tant qu'une migration ne l'a pas corrigée.

### Dans Supabase (écriture)

Second volet, ajouté à la recette de la version 1 (étape 1.14) : `supabase/tests/securite-ecriture.sql`, à coller et lancer de la même façon. Pour chaque table et chaque espace de stockage, il tente, sans session puis avec un autre compte, d'ajouter une ligne au nom du vrai propriétaire, de modifier et de supprimer toutes les lignes. Chaque essai est annulé aussitôt : le test ne change rien, même en cas de faille.

| Colonne | Valeur attendue (ajout / modification / suppression) |
| --- | --- |
| `sans_session` | `refus` partout (`0 ligne` possible pour la modification d'un fichier) |
| `autre_compte` | `refus` ou `0 ligne` partout |
| `proprietaire` | Pour `historique` et `photos_chiffres` seulement : `refus` partout, même avec votre compte |
| `verdict` | `OK` |

### Dans l'application (contrôle rapide)

**Réglages → Sécurité → « Vérifier l'accès sans connexion »**. L'application interroge chaque table sans votre session, avec la seule clé publique, exactement comme le ferait un inconnu depuis Internet. Réponse attendue : « Sans connexion, aucune ligne n'est visible ».

Ce contrôle confirme le premier point seulement (le visiteur sans session), et ne porte que sur les tables, pas sur les fichiers ; le test dans Supabase reste la référence.
