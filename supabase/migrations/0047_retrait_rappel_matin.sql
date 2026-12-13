-- 0047_retrait_rappel_matin
-- Retrait du rappel du matin par courriel (décision du 13/12/2026 : l'application n'envoie
-- aucun courriel). Défait la partie 1 de 0045 et la correction 0046 :
--   - la tâche planifiée « rappel-matin » et la fonction qu'elle appelait ;
--   - les fonctions « preparer_rappel_matin » et « noter_rappel_matin » ;
--   - les tables « rappel_matin » et « prive.rappel_matin_jetons » (supprimées avec leurs
--     lignes : uniquement des réglages d'envoi, aucune donnée de client) ;
--   - les extensions pg_net et pg_cron, qui ne servaient qu'à cet envoi.
-- Les fiches inactives, l'anonymisation et l'usage de Supabase (parties 2 et 3 de 0045)
-- restent en place. Aucune autre donnée n'est modifiée ni supprimée.

-- La tâche planifiée, si elle existe encore.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'rappel-matin';
  end if;
end;
$$;

drop function if exists prive.declencher_rappels_matin();
drop function if exists public.preparer_rappel_matin(text);
drop function if exists public.noter_rappel_matin(text, text);

drop table if exists prive.rappel_matin_jetons;
drop table if exists public.rappel_matin;

drop extension if exists pg_net;
drop extension if exists pg_cron;
