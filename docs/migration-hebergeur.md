# ImmoCRM — Passer chez un hébergeur web

À lire le jour où vous voulez une adresse à vous (par exemple `crm.votre-domaine.fr`). **Rien n'est obligatoire** : GitHub Pages convient tant que l'adresse actuelle vous suffit.

Les données ne bougent pas : elles restent dans Supabase. Seuls les fichiers du site changent de place.

## Avant de commencer

- Un nom de domaine et un hébergeur qui sert des **fichiers statiques en HTTPS**. Aucun serveur ni base de données n'est nécessaire.
- Un export récent (Réglages → Exporter toutes mes données).
- Un moment calme : l'ancienne adresse continue de marcher pendant tout le changement.

Les préférences gardées sur chaque appareil (favoris, taille du menu, brouillons non enregistrés) ne suivent pas la nouvelle adresse. Terminez vos brouillons avant.

## 1. Choisir le chemin

Le site est construit pour un chemin précis. À la racine d'un domaine, le chemin est `/` ; dans un sous-dossier, par exemple `/crm/`.

Sur GitHub : le dépôt → **Settings → Secrets and variables → Actions → Variables** → créer `BASE_PATH` avec la valeur `/` (ou `/crm/`).

Attention : cette variable vaut aussi pour la publication sur GitHub Pages, qui cessera alors de s'afficher correctement. Faites les étapes 1 à 3 dans la même heure. Si vous voulez garder les deux adresses un moment, demandez à Claude Code une construction séparée.

## 2. Construire les fichiers

Le plus simple : demander à Claude Code « construis le site pour mon hébergeur et donne-moi le dossier `dist` ».

À la main, sur un ordinateur avec Node 22 :

```bash
npm ci
BASE_PATH=/ VITE_SUPABASE_URL=... VITE_SUPABASE_CLE_PUBLIQUE=... npm run build
```

L'adresse et la **clé publique** sont celles du projet réel (Supabase → Project Settings → API). Jamais la clé `service_role`.

## 3. Envoyer les fichiers

Copiez **le contenu** du dossier `dist/` (pas le dossier lui-même) à la racine prévue chez l'hébergeur, par son gestionnaire de fichiers ou en SFTP. Aucune règle de redirection n'est à configurer : les adresses de l'application sont en `#/…`.

Activez le **certificat HTTPS** (le plus souvent un bouton « Let's Encrypt » chez l'hébergeur). Sans HTTPS, ne vous connectez pas.

Pour publier automatiquement à chaque fusion, demandez à Claude Code d'adapter le workflow « Déploiement » ; les identifiants de l'hébergeur iront dans les secrets GitHub, jamais dans le dépôt.

## 4. Prévenir Supabase

Projet réel → **Authentication → URL Configuration** :

- **Site URL** : la nouvelle adresse complète, avec la barre finale (`https://crm.votre-domaine.fr/`) ;
- **Redirect URLs** : ajouter la même adresse, et garder l'ancienne le temps de vérifier.

Sans cela, le lien « Mot de passe oublié » renvoie à l'ancienne adresse ([documentation](https://supabase.com/docs/guides/auth/redirect-urls)).

## 5. Vérifier sur la nouvelle adresse

1. Se connecter ; Réglages affiche **RÉEL**.
2. Se déconnecter, « Mot de passe oublié », suivre le lien du courriel.
3. Ouvrir une fiche, une photo, la carte.
4. Sur le téléphone : supprimer l'ancienne icône et **ajouter à l'écran d'accueil** depuis la nouvelle adresse.
5. **Agenda** : Réglages → Agenda du téléphone → **Régénérer le lien**, puis s'abonner de nouveau et supprimer l'ancien abonnement. L'ancien flux porte des liens vers l'ancienne adresse.

Quand tout va bien, retirez l'ancienne adresse des Redirect URLs et coupez GitHub Pages (Settings → Pages).

La sauvegarde hebdomadaire ne change pas : elle reste sur GitHub.

## Quand passer à l'offre payante de Supabase

Offre gratuite, d'après la [documentation de facturation](https://supabase.com/docs/guides/platform/billing-on-supabase) consultée le 23 décembre 2026 : deux projets, 500 Mo de base par projet, 1 Go de fichiers, 5 Go d'échanges, mise en pause d'un projet peu actif, aucune sauvegarde automatique.

Passez à l'offre **Pro** (25 $ par mois, hors calcul des projets) si l'un de ces cas se présente :

- Réglages signale **80 %** de la base ou des fichiers ;
- vous voulez une sauvegarde **chaque jour** ([Pro garde 7 jours](https://supabase.com/docs/guides/platform/backups)). Elle ne contient pas les photos ni les justificatifs ;
- une mise en pause vous a gêné ;
- vous voulez la protection contre les mots de passe divulgués.

Dans une organisation payante, **chaque projet** est facturé en calcul (environ 10 $ par mois pour le plus petit, un crédit de 10 $ en couvre un). Le plus économique est de ne passer en payant que le projet réel, en laissant le projet de test dans une organisation gratuite. Vérifiez les prix sur [supabase.com/pricing](https://supabase.com/pricing) avant de vous engager.

## Revenir en arrière

Supprimez la variable `BASE_PATH`, relancez **Actions → Déploiement**, remettez l'ancienne adresse dans Supabase. GitHub Pages reprend.
