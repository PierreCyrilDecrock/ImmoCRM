-- 0046_pg_net_schema_extensions
-- Correction de 0045 (étape 4.6) : l'extension pg_net s'était installée dans le schéma
-- « public » (alerte de sécurité Supabase « Extension in Public »). Elle est réinstallée
-- dans le schéma « extensions », comme les autres. Ses fonctions (net.http_post) restent
-- dans le schéma « net » : la tâche planifiée du rappel du matin ne change pas.
-- Seule la file des appels en attente de pg_net est vidée (au pire, un rappel en cours
-- d'envoi se perd ; le suivant part normalement). Aucune donnée de l'application n'est
-- modifiée ni supprimée.

drop extension if exists pg_net;
create extension pg_net with schema extensions;
