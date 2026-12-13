# Rappel du matin — mise en route

Le rappel du matin (étape 4.6) est un courriel envoyé chaque matin, à l'heure choisie, qui résume l'écran Aujourd'hui : l'heure et le genre des rendez-vous, le nombre de relances et de tâches, le nombre d'alertes urgentes, et un lien vers l'application. **Aucun nom, aucune adresse, aucune note** : une messagerie lue par d'autres n'apprend rien des clients.

## Comment il part

Le site est statique : il ne peut rien envoyer tout seul. L'envoi passe donc par Supabase.

1. Une tâche planifiée de la base (`pg_cron`, tâche `rappel-matin`, toutes les 5 minutes) regarde si l'heure choisie est venue (heure de Paris), ou si un essai a été demandé.
2. Si oui, elle tire un **jeton à usage unique** (valable 10 minutes) et appelle la fonction Supabase `rappel-matin` (`pg_net`).
3. La fonction échange le jeton contre le résumé (`preparer_rappel_matin`, réservée au serveur), envoie le courriel par le service **Resend**, puis note le résultat, visible dans Réglages.

Le courriel part une fois par jour au plus, dans les deux heures qui suivent l'heure choisie (si Supabase a eu un retard, il part quand même, mais jamais l'après-midi).

Offre gratuite : environ 300 appels de la fonction par mois (un par jour, plus les essais) sur les 500 000 permis ; Resend gratuit permet 100 courriels par jour (vérifié le 13/12/2026).

## À faire une fois (par projet Supabase)

1. **Créer un compte Resend** sur resend.com (gratuit), avec **la même adresse courriel que le compte de connexion d'ImmoCRM**. Sans domaine vérifié, Resend n'envoie qu'à l'adresse du titulaire du compte : c'est exactement ce qu'il faut ici.
2. Dans Resend : **API Keys → Create API Key**, droit « Sending access ». Copiez la clé (elle commence par `re_`). **Ne la collez jamais dans une conversation, un fichier du dépôt ou un message.**
3. Dans Supabase, sur le projet (test d'abord, réel ensuite) : **Edge Functions → Secrets → Add new secret**, nom `RESEND_API_KEY`, valeur : la clé. Enregistrez.
4. Facultatif : si vous avez vérifié un domaine dans Resend, ajoutez le secret `RAPPEL_EXPEDITEUR` (par exemple `ImmoCRM <rappel@votre-domaine.fr>`). Sinon l'expéditeur est `onboarding@resend.dev`.
5. Dans ImmoCRM : **Plus → Réglages → Rappel du matin**, activez l'interrupteur, choisissez l'heure, puis **« Envoyer un essai »**. Le courriel arrive dans les 5 minutes (regardez aussi les indésirables) ; « Actualiser » montre le résultat.

## Si rien n'arrive

La carte « Rappel du matin » affiche la dernière erreur :

| Message | Que faire |
| --- | --- |
| « Clé du service d'envoi absente » | Le secret `RESEND_API_KEY` manque sur ce projet Supabase (étape 3). |
| « Le service d'envoi a refusé le courriel (code 401 ou 403) » | Clé fausse ou révoquée, ou adresse de connexion différente de celle du compte Resend (sans domaine vérifié). |
| « La fonction d'envoi n'a pas répondu » | La fonction `rappel-matin` n'est pas déployée sur ce projet. Demandez à Claude Code de la déployer (avec votre accord pour le projet réel). |
| Essai qui reste « en attente » plus de 10 minutes | La tâche planifiée ne tourne pas : la migration `0045` n'est pas appliquée sur ce projet. |

## Pour Claude Code

- Code : `supabase/functions/rappel-matin/index.ts` et `courriel.ts` (copie exacte de `src/features/rappels/courriel-matin.ts`, vérifiée par un test). Déploiement : voir `.claude/skills/supabase/SKILL.md`, `verify_jwt` à faux.
- Ne jamais demander, afficher ni enregistrer la clé Resend : l'utilisateur la range lui-même dans les secrets de Supabase.
